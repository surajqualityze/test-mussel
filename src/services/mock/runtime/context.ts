// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// What every demo service shares (C-53): the F2b store, the demo clock, the demo session, the
// role matrix and the command steps. A command runs, in order:
//   1. simulated latency and failures (forced error code, offline → UNAVAILABLE);
//   2. session (UNAUTHENTICATED, idle expiry on the demo clock) and gym (NOT_FOUND);
//   3. permission through the matrix (FORBIDDEN);
//   4. Zod parse with the F2a schema (VALIDATION with field errors);
//   5. one `store.write()` holding the idempotency check, the F2c rules and the table changes.
//      A rule that throws leaves storage untouched, because the store saves only after the
//      change function returns.
// Every error is a ServiceError with origin "mock": UI emulation, never enforcement.

import type { z } from "zod";
import type { MhErrorCode } from "@/lib/errors";
import { can as roleCan } from "@/lib/permissions/matrix";
import type { PermissionKey } from "@/lib/permissions/keys";
import { validationError } from "@/lib/result";
import type { Session } from "@/types/domain/identity";
import type { AppRole } from "@/types/enums";
import type { GymId, IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import { createClock, type DemoClock } from "../clock";
import { fail } from "../rules/fail";
import { runIdempotent } from "../rules/idempotency";
import type { DemoStore } from "../store/demo-store";
import type { DemoData, MemberRecord, UserRecord } from "../store/records";
import type { KeyValueStorage } from "../store/storage";
import { readClockSetting } from "../store/clock-store";
import { readSessionState, writeSessionState, type SessionChannel, type SessionState, type StoredSession } from "./session-store";

/** AU-4 idle limits, emulated on the demo clock (C-53 D3). */
export const STAFF_IDLE_MS = 12 * 60 * 60 * 1000;
export const MEMBER_IDLE_MS = 30 * 24 * 60 * 60 * 1000;
/** Activity is saved at most once a minute, so reads don't rewrite the session constantly. */
const TOUCH_EVERY_MS = 60 * 1000;

export interface Latency {
  minMs: number;
  maxMs: number;
}
/** FRONTEND-DATA-STRATEGY §6: 150–400 ms jitter by default. */
export const DEFAULT_LATENCY: Latency = { minMs: 150, maxMs: 400 };

/** The dev tools' latency choices (C-57 E6): none, normal (the default) and slow. */
export const LATENCY_PRESETS = {
  none: { minMs: 0, maxMs: 0 },
  normal: DEFAULT_LATENCY,
  slow: { minMs: 2000, maxMs: 3000 },
} as const satisfies Record<string, Latency>;
export type LatencyPreset = keyof typeof LATENCY_PRESETS;

/** Simulated failures for loading and error states (F2e's dev tools set these). */
export interface Faults {
  /** Every call fails with this code until cleared. */
  error: MhErrorCode | null;
  /** Every call fails with UNAVAILABLE. */
  offline: boolean;
}

export interface MockRuntimeOptions {
  store: DemoStore;
  /** Where the session, outbox and clock setting live (`localStorage` in the browser). */
  storage: KeyValueStorage;
  /** Defaults to the demo clock saved in `storage` (real time unless pinned). */
  clock?: () => DemoClock;
  latency?: Latency;
  random?: () => number;
  newId?: () => string;
  randomBytes?: (n: number) => Uint8Array;
  /** Session changes from other tabs. */
  sessionChannel?: SessionChannel;
}

/** The signed-in caller of one command, at one instant. */
export interface Actor {
  session: Session;
  user: UserRecord;
  roles: AppRole[];
  /** The user's member row at this gym, any status. */
  member: MemberRecord | null;
  now: IsoInstant;
  today: IsoDate;
  can(permission: PermissionKey): boolean;
}

export function createRuntime(options: MockRuntimeOptions) {
  const { store, storage } = options;
  let latency: Latency = options.latency ?? DEFAULT_LATENCY;
  const random = options.random ?? Math.random;
  const newId = options.newId ?? (() => crypto.randomUUID());
  const randomBytes = options.randomBytes ?? ((n: number) => crypto.getRandomValues(new Uint8Array(n)));
  const clock = options.clock ?? (() => createClock(readClockSetting(storage)));
  const faults: Faults = { error: null, offline: false };
  const sessionListeners = new Set<() => void>();
  /** Simulated failures and latency belong to this tab only (E6); the dev tools show them. */
  const settingsListeners = new Set<() => void>();
  const settingsChanged = () => {
    for (const l of [...settingsListeners]) l();
  };

  const data = (): DemoData => store.getSnapshot().data;

  async function enter(): Promise<void> {
    const ms = latency.maxMs <= 0 ? 0 : latency.minMs + Math.floor(random() * (latency.maxMs - latency.minMs + 1));
    if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
    if (faults.offline) fail("UNAVAILABLE", { simulated: "offline" });
    if (faults.error) fail(faults.error, { simulated: true });
  }

  const idleLimit = (roles: readonly AppRole[]) => (roles.length > 0 ? STAFF_IDLE_MS : MEMBER_IDLE_MS);

  function rolesOf(d: DemoData, userId: string, gymId: string): AppRole[] {
    return d.staff.filter((s) => s.userId === userId && s.gymId === gymId && s.isActive).map((s) => s.role);
  }

  /** The contract Session for a stored session (D7: inactive members keep `memberStatus`). */
  function sessionFor(d: DemoData, stored: StoredSession): { session: Session; user: UserRecord; roles: AppRole[]; member: MemberRecord | null } | null {
    const user = d.users.find((u) => u.id === stored.userId);
    if (!user || stored.gymId !== d.gym.id) return null;
    if (user.credential && (user.credential.revokedAt || stored.credentialVersion !== user.credential.salt ||
        (user.credential.expiresAt && clock().now() >= user.credential.expiresAt))) return null;
    const roles = rolesOf(d, user.id, stored.gymId);
    const member = d.members.find((m) => m.userId === user.id && m.gymId === stored.gymId && m.anonymizedAt === null) ?? null;
    if (roles.length === 0 && !member) return null;
    const expiresAt = new Date(Date.parse(stored.lastActiveAt) + idleLimit(roles)).toISOString() as IsoInstant;
    return {
      user,
      roles,
      member,
      session: {
        userId: user.id,
        email: user.email,
        fullName: user.fullName,
        gymId: stored.gymId,
        staffRoles: roles,
        memberId: member && member.status === "active" ? (member.id as MemberId) : null,
        ...(user.onboarding && { onboarding: user.onboarding }),
        memberStatus: member?.status ?? null,
        expiresAt,
      },
    };
  }

  function notifySession(post = true) {
    for (const l of [...sessionListeners]) l();
    if (post) options.sessionChannel?.post();
  }
  options.sessionChannel?.onMessage(() => notifySession(false));

  const sessionState = (): SessionState => readSessionState(storage);
  function saveSession(state: SessionState, changed: boolean) {
    writeSessionState(storage, state);
    if (changed) notifySession();
  }

  /**
   * The current session, or null when signed out, unknown or idle past its limit (AU-4, on the
   * demo clock). An expired session is cleared and every tab hears "signed out".
   */
  function currentSession(now: IsoInstant) {
    const state = sessionState();
    if (!state.session) return null;
    const found = sessionFor(data(), state.session);
    if (!found || Date.parse(now) >= Date.parse(found.session.expiresAt)) {
      saveSession({ ...state, session: null }, true);
      return null;
    }
    return { state, ...found };
  }

  /** Step 2: who is calling. UNAUTHENTICATED when signed out; NOT_FOUND for another gym's id. */
  function actor(gymId: GymId, settingPassword = false): Actor {
    const c = clock();
    const now = c.now();
    const current = currentSession(now);
    if (!current) fail("UNAUTHENTICATED");
    if (!settingPassword && current.user.credential?.expiresAt) fail("FORBIDDEN");
    if (gymId !== current.session.gymId || gymId !== data().gym.id) fail("NOT_FOUND");
    if (Date.parse(now) - Date.parse(current.state.session!.lastActiveAt) >= TOUCH_EVERY_MS) {
      writeSessionState(storage, { ...current.state, session: { ...current.state.session!, lastActiveAt: now } });
    }
    const roles = current.roles;
    return {
      session: current.session,
      user: current.user,
      roles,
      member: current.member,
      now,
      today: c.today(),
      can: (permission) => roleCan(roles, permission),
    };
  }

  /** Step 3. */
  function need(a: Actor, ...anyOf: PermissionKey[]): void {
    if (!anyOf.some((p) => a.can(p))) fail("FORBIDDEN", { permission: anyOf.join(" | ") });
  }

  /** Step 4: the F2a schema, as every boundary parses it. */
  function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
    const result = schema.safeParse(input);
    if (!result.success) throw validationError(result.error, "mock");
    return result.data;
  }

  /** Step 5. Returns what `change` returns; nothing is saved if it throws. */
  function write<T>(change: (draft: DemoData) => T): T {
    return store.write(change);
  }

  /**
   * Same key + same request → the first result again, nothing new written; same key + another
   * request → IDEMPOTENCY_KEY_REUSED (C-52). Call inside `write`.
   */
  function idempotent<T>(draft: DemoData, input: { key: string; command: string; request: unknown; now: IsoInstant }, run: () => T): T {
    const outcome = runIdempotent(draft.idempotency, input, run);
    if (!outcome.replayed) draft.idempotency.push(outcome.record);
    return structuredClone(outcome.result);
  }

  /** The draft's gym must be the one asked about (no cross-tenant ids). */
  function sameGym(draft: DemoData, gymId: GymId) {
    if (draft.gym.id !== gymId) fail("NOT_FOUND");
  }

  return {
    store,
    storage,
    clock,
    newId,
    randomBytes,
    faults,
    data,
    enter,
    actor,
    need,
    parse,
    write,
    idempotent,
    sameGym,
    sessionFor,
    sessionState,
    saveSession,
    currentSession,
    onSessionChange(listener: () => void) {
      sessionListeners.add(listener);
      return () => void sessionListeners.delete(listener);
    },
    /** Sets simulated failures for this tab; a partial object sets only the fields given. */
    setFaults(next: Partial<Faults>) {
      Object.assign(faults, next);
      settingsChanged();
    },
    /** This tab's simulated latency for every command. */
    latency: (): Latency => latency,
    setLatency(next: Latency) {
      if (!(Number.isInteger(next.minMs) && Number.isInteger(next.maxMs) && next.minMs >= 0 && next.maxMs >= next.minMs)) {
        throw new RangeError("Latency needs whole milliseconds with 0 ≤ minMs ≤ maxMs.");
      }
      latency = { ...next };
      settingsChanged();
    },
    /** Faults or latency changed in this tab. */
    onSettingsChange(listener: () => void) {
      settingsListeners.add(listener);
      return () => void settingsListeners.delete(listener);
    },
  };
}

export type Runtime = ReturnType<typeof createRuntime>;

/** For results that must not share objects with the store (callers may mutate what they get). */
export const copy = <T>(value: T): T => structuredClone(value);

