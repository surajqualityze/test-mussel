// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Dev-tools commands (C-57, F2e). They sit outside the service contracts and exist only for the
// `/admin/_dev` pages: reset, export and import, the demo clock, simulated failures and latency,
// the outbox, diagnostics and the "Inside now" helper. Everything here is a browser demo and
// protects nothing.
//
// Scope (C-57):
// - Reset (E2) reseeds the data, clears the outbox and signs out every tab; the clock stays.
// - Import (E3) replaces the data only after the full check, then clears the outbox and signs out.
// - Faults and latency (E6) apply to this tab only.
// - Clock changes reach every tab (through the clock store).

import type { DemoServices } from "../index";
import type { AttendanceSession, InsideNow, ScanOutcome } from "@/types/domain/attendance";
import type { OutboxEntry } from "@/types/domain/communications";
import type { AttendanceSessionId, IdempotencyKey, IsoDate, IsoInstant } from "@/types/primitives";
import { gymInstant, type ClockSetting } from "../clock";
import { daysBetween, gymDate } from "../rules/calendar";
import { expiredInvite, trainerInvite } from "../rules/invites";
import { INVITE_DAYS, RESET_LINK_MS } from "../services/auth";
import { runAutoCheckout } from "../rules/auto-checkout";
import { dayHours, isDuplicate } from "../rules/attendance";
import { memberValidity } from "../rules/membership-status";
import { SCHEMA_VERSION, SEED_VERSION } from "../store/envelope";
import type { ClockStore } from "../store/clock-store";
import type { ImportResult, SeedNotice } from "../store/demo-store";
import { demoKey } from "../store/storage";
import { validateDemoData, type DataCheck } from "../store/validate-import";
import { LATENCY_PRESETS, type Faults, type Latency, type LatencyPreset, type Runtime } from "./context";
import { adjustmentsOf, membershipsOf } from "./mappers";
import { readOutbox } from "./outbox";

/** Roughly what browsers allow per site for localStorage (5 MB of UTF-16 text, about 5.2 M characters). */
export const STORAGE_QUOTA_CHARS = 5 * 1024 * 1024;

const STORAGE_KEYS = ["data", "session", "clock", "outbox"] as const;

export interface Diagnostics {
  now: IsoInstant;
  today: IsoDate;
  clock: ClockSetting;
  schemaVersion: number;
  seedVersion: number;
  revision: number;
  createdAt: string;
  /** False when this tab keeps demo data in memory only. */
  persistent: boolean;
  notice: SeedNotice;
  /** Characters saved under each demo key (localStorage counts UTF-16 characters, not bytes). */
  storedChars: Record<(typeof STORAGE_KEYS)[number], number>;
  quotaChars: number;
  broadcastChannel: boolean;
  faults: Faults;
  latency: Latency;
}

/**
 * An outbox link's state as the auth service would judge it now (E11). `valid` links work once
 * F4 builds the screens they open; until then they are shown with a copy button only.
 */
export type OutboxLinkStatus = "valid" | "used" | "replaced" | "expired";
export interface OutboxRow {
  entry: OutboxEntry;
  /** The path the email would link to (`/auth/accept-invite?token=…`, `/auth/reset?token=…`). */
  link: string | null;
  status: OutboxLinkStatus;
}

/** "After closing": five minutes after today's closing time, when the gym opens today at all. */
export const AFTER_CLOSING_MS = 5 * 60 * 1000;

export function createDevtools(rt: Runtime, services: DemoServices, clockStore: ClockStore) {
  const gymId = () => rt.data().gym.id;

  /** Signs out every tab and forgets failed sign-ins: part of reset and import (E2, E3). */
  function signOutEverywhere() {
    rt.saveSession({ session: null, failures: {} }, true);
  }
  const clearOutbox = () => rt.storage.remove(demoKey("outbox"));

  function setClock(fixedNow: string | null): ClockSetting {
    return clockStore.set(fixedNow);
  }

  return {
    // Data -----------------------------------------------------------------------------------

    /** E2: fresh seed, empty outbox, signed out in every tab. The demo clock is kept. */
    resetDemo(): void {
      rt.store.reset();
      clearOutbox();
      signOutEverywhere();
    },

    exportDemo(): string {
      return rt.store.exportJson();
    },

    /** E3: checked in full first; only an accepted file clears the outbox and signs out. */
    importDemo(text: string): ImportResult {
      const result = rt.store.importJson(text);
      if (result.ok) {
        clearOutbox();
        signOutEverywhere();
      }
      return result;
    },

    /** "Check data now": the import checks run on the data this tab has (E4). */
    checkData(): DataCheck {
      return validateDemoData(rt.store.getSnapshot().data);
    },

    /** Saved text this tab replaced as unreadable on load, for download (E4). */
    unreadableData(): string | null {
      return rt.store.unreadableData();
    },

    // Clock ----------------------------------------------------------------------------------

    clockSetting: (): ClockSetting => clockStore.getSetting(),
    /** Pins the demo clock to an instant, or `null` for real time. Every tab follows. */
    setClock,
    /** Moves the demo clock on (or back) from the current demo time, pinning it. */
    stepClock(ms: number): ClockSetting {
      return setClock(new Date(Date.parse(rt.clock().now()) + ms).toISOString());
    },
    /**
     * Pins the clock five minutes after today's closing time, to try automatic checkout.
     * Null on a day the gym is closed (open sessions then close at 23:59:59).
     */
    clockAfterClosing(): ClockSetting | null {
      const d = rt.data();
      const today = rt.clock().today();
      const hours = dayHours(today, d.hours, d.overrides);
      if (hours.isClosed) return null;
      return setClock(new Date(Date.parse(gymInstant(today, hours.closesAt)) + AFTER_CLOSING_MS).toISOString());
    },
    /**
     * "Run auto-checkout now": what the 5-minute background job does in Phase 1B (BR-10), run on
     * demand at the demo time. Writes only when a session is due; returns how many it closed.
     */
    runAutoCheckout(): number {
      const now = rt.clock().now();
      const probe = runAutoCheckout(rt.data().sessions, now, (date) => dayHours(date, rt.data().hours, rt.data().overrides));
      if (probe.closed.length === 0) return 0;
      return rt.write((d) => {
        const run = runAutoCheckout(d.sessions, now, (date) => dayHours(date, d.hours, d.overrides));
        d.sessions = run.sessions;
        return run.closed.length;
      });
    },

    // Simulated failures and latency (this tab only) --------------------------------------------

    faults: (): Faults => ({ ...rt.faults }),
    setFaults: (next: Partial<Faults>) => rt.setFaults(next),
    latency: (): Latency => rt.latency(),
    setLatency: (preset: LatencyPreset) => rt.setLatency(LATENCY_PRESETS[preset]),
    onSettingsChange: (listener: () => void) => rt.onSettingsChange(listener),

    // Outbox ---------------------------------------------------------------------------------

    outbox: (): OutboxEntry[] => readOutbox(rt.storage),
    /** Newest first, each with its link and status, judged by the same rules as the auth service. */
    outboxRows(): OutboxRow[] {
      const entries = readOutbox(rt.storage);
      const d = rt.data();
      const c = rt.clock();
      const now = Date.parse(c.now());
      const today = c.today();
      const status = (e: OutboxEntry): OutboxLinkStatus => {
        if (e.template === "password_reset") {
          if (e.payload.usedAt) return "used";
          if (e.payload.supersededAt) return "replaced";
          return now >= Date.parse(e.createdAt) + RESET_LINK_MS ? "expired" : "valid";
        }
        if (e.template === "trainer_invite") {
          const { status } = trainerInvite(d.coaching, entries, String(e.payload.token), c.now());
          return status === "invalid" || status === "revoked" ? "expired" : status;
        }
        if (e.template === "staff_invite") {
          if (d.users.some((u) => u.email === e.toEmail)) return "used";
          if (entries.filter((x) => x.template === "staff_invite" && x.toEmail === e.toEmail).at(-1)?.id !== e.id) return "replaced";
          return expiredInvite(e.createdAt, c.now()) ? "expired" : "valid";
        }
        // Same order of checks as auth.acceptInvite.
        const member = d.members.find((m) => m.id === e.payload.memberId);
        const latest = entries.filter((x) => x.template === "member_invite" && x.payload.memberId === e.payload.memberId).at(-1);
        if (!member || member.anonymizedAt !== null || member.status !== "active") return "expired";
        if (member.inviteStatus === "accepted") return latest?.id === e.id ? "used" : "replaced";
        if (latest?.id !== e.id) return "replaced";
        return daysBetween(gymDate(e.createdAt), today) > INVITE_DAYS ? "expired" : "valid";
      };
      return entries
        .map((entry) => ({ entry, link: typeof entry.payload.link === "string" ? entry.payload.link : null, status: status(entry) }))
        .reverse();
    },
    clearOutbox,

    // "Inside now" helper (E9): drives the real attendance service as the signed-in staff -----

    insideNow(): Promise<InsideNow[]> {
      return services.attendance.currentlyInside(gymId());
    },

    /**
     * Checks in the first member, by member code, who would be admitted now: active, not inside,
     * with an active membership today and no scan inside the duplicate window. Goes through
     * `attendance.checkIn` (manual search), so the signed-in user needs staff rights. Null when
     * nobody qualifies.
     */
    async checkInNextMember(): Promise<ScanOutcome | null> {
      const d = rt.data();
      const now = rt.clock().now();
      const today = rt.clock().today();
      const inside = new Set(d.sessions.filter((s) => s.status === "open").map((s) => s.memberId as string));
      const lastScan = new Map<string, IsoInstant>();
      for (const e of d.scanEvents) {
        if (!e.memberId || e.result === "duplicate_ignored") continue;
        const seen = lastScan.get(e.memberId);
        if (!seen || Date.parse(e.scannedAt) > Date.parse(seen)) lastScan.set(e.memberId, e.scannedAt);
      }
      const next = d.members
        .filter((m) => m.status === "active" && m.anonymizedAt === null && !inside.has(m.id))
        .filter((m) => !isDuplicate(lastScan.get(m.id) ?? null, now, d.settings.duplicateScanSeconds))
        .filter((m) => {
          const own = membershipsOf(d, m.id);
          return memberValidity(own, adjustmentsOf(d, own), today, d.settings.graceDays).status === "active";
        })
        .sort((a, b) => (a.memberCode < b.memberCode ? -1 : 1))[0];
      if (!next) return null;
      return services.attendance.checkIn(gymId(), { memberId: next.id, overrideReason: null, deviceId: null, requestId: rt.newId() as IdempotencyKey });
    },

    checkOut(sessionId: AttendanceSessionId): Promise<AttendanceSession> {
      return services.attendance.checkOut(gymId(), { sessionId, source: "manual_staff" });
    },

    // Diagnostics ----------------------------------------------------------------------------

    diagnostics(): Diagnostics {
      const snap = rt.store.getSnapshot();
      const c = rt.clock();
      const storedChars = Object.fromEntries(
        STORAGE_KEYS.map((k) => {
          const value = rt.storage.get(demoKey(k));
          return [k, value === null ? 0 : demoKey(k).length + value.length];
        }),
      ) as Diagnostics["storedChars"];
      return {
        now: c.now(),
        today: c.today(),
        clock: clockStore.getSetting(),
        schemaVersion: SCHEMA_VERSION,
        seedVersion: SEED_VERSION,
        revision: snap.revision,
        createdAt: snap.createdAt,
        persistent: rt.storage.persistent,
        notice: snap.notice,
        storedChars,
        quotaChars: STORAGE_QUOTA_CHARS,
        broadcastChannel: typeof BroadcastChannel !== "undefined",
        faults: { ...rt.faults },
        latency: rt.latency(),
      };
    },
  };
}

export type Devtools = ReturnType<typeof createDevtools>;
