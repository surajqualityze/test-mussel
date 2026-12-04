"use client";

// The demo feature's data layer (FRONTEND-DATA-STRATEGY §3, C-57 F2e): the only route from the
// dev-tools pages and the "Demo data" badge to the mock runtime. Hooks are hydration-safe: the
// server render and the first client render see "loading", and storage is read only after mount
// (§5). Commands return an ActionResult, so screens never handle raw errors.
//
// Everything here drives a browser demo. It protects nothing and is never on the public website.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ServiceError } from "@/lib/errors";
import { ok, toActionResult, toFailure, type ActionResult } from "@/lib/result";
import { DEMO_PASSWORD } from "@/services/fixtures/demo-password";
import { personas, type DemoPersona, type PersonaKey } from "@/services/fixtures/people";
import { getBrowserMockServices, ignoredMockUrlOptions } from "@/services/mock";
import { LATENCY_PRESETS, type Faults, type Latency, type LatencyPreset } from "@/services/mock/runtime/context";
import type { Diagnostics, OutboxRow } from "@/services/mock/runtime/devtools";
import { getBrowserClockStore, getBrowserDemoStore } from "@/services/mock/store/browser-store";
import { GYM_TIME_ZONE, gymInstant, type ClockSetting } from "@/services/mock/clock";
import type { ImportResult } from "@/services/mock/store/demo-store";
import { demoKey } from "@/services/mock/store/storage";
import { LOADING, type DemoState } from "@/services/mock/store/use-demo-store";
import type { DataCheck } from "@/services/mock/store/validate-import";
import type { AttendanceSessionId, IsoDate } from "@/types/primitives";
import type { InsideNow, ScanOutcome } from "@/types/domain/attendance";
import type { Session } from "@/types/domain/identity";

export type { DemoPersona, PersonaKey } from "@/services/fixtures/people";
export type { Diagnostics, OutboxLinkStatus, OutboxRow } from "@/services/mock/runtime/devtools";
export type { ImportResult } from "@/services/mock/store/demo-store";
export type { DataCheck, DemoProblem } from "@/services/mock/store/validate-import";
export type { LatencyPreset } from "@/services/mock/runtime/context";
export { MAX_IMPORT_BYTES, MAX_REPORTED_PROBLEMS } from "@/services/mock/store/validate-import";
export { mhErrorCodes } from "@/lib/errors";

/** The personas the switcher offers (AUTHENTICATION §3). */
export const demoPersonas: readonly DemoPersona[] = personas;

const mock = () => getBrowserMockServices();
const devtools = () => mock().devtools;

/** Runs a synchronous dev-tools command and wraps anything it throws. */
function attempt<T>(run: () => T): ActionResult<T> {
  try {
    return ok(run());
  } catch (error) {
    // A ZodError (an invalid clock value) has no catalogue code: report it as a validation failure.
    if (!(error instanceof ServiceError) && error instanceof Error && error.name === "ZodError") {
      return { ok: false, code: "VALIDATION", message: "That isn't a valid date and time.", origin: "mock" };
    }
    return toFailure(error, "mock");
  }
}

// Hooks ------------------------------------------------------------------------------------------

const noopSubscribe = () => () => {};

/** Demo data, or `{ status: "loading" }` on the server and before hydration. */
export function useDemoData(): DemoState {
  return useSyncExternalStore<DemoState>(
    (onChange) => getBrowserDemoStore().subscribe(onChange),
    () => getBrowserDemoStore().getSnapshot(),
    () => LOADING,
  );
}

/** The shared demo clock setting; null until hydrated. */
export function useDemoClock(): ClockSetting | null {
  return useSyncExternalStore<ClockSetting | null>(
    (onChange) => getBrowserClockStore().subscribe(onChange),
    () => getBrowserClockStore().getSetting(),
    () => null,
  );
}

export interface Simulation {
  faults: Faults;
  latency: Latency;
  /** The preset the latency matches, if any. */
  latencyPreset: LatencyPreset | null;
  /** Address-bar options this tab started with that weren't understood. */
  ignored: readonly string[];
  /** True when anything makes this tab behave unlike the normal demo. */
  active: boolean;
}

let simulationSnapshot: Simulation | null = null;
const simulation = (): Simulation => {
  if (simulationSnapshot) return simulationSnapshot;
  const d = devtools();
  const faults = d.faults();
  const latency = d.latency();
  const latencyPreset = (Object.keys(LATENCY_PRESETS) as LatencyPreset[]).find((k) => LATENCY_PRESETS[k].minMs === latency.minMs && LATENCY_PRESETS[k].maxMs === latency.maxMs) ?? null;
  const active = faults.error !== null || faults.offline || latencyPreset !== "normal";
  return (simulationSnapshot = { faults, latency, latencyPreset, ignored: ignoredMockUrlOptions(), active });
};

/** This tab's simulated failures and latency (E6); null until hydrated. */
export function useSimulation(): Simulation | null {
  return useSyncExternalStore<Simulation | null>(
    (onChange) =>
      devtools().onSettingsChange(() => {
        simulationSnapshot = null;
        onChange();
      }),
    simulation,
    () => null,
  );
}

export type SessionState = { status: "loading" } | { status: "ready"; session: Session | null };

/** Who is signed in to the demo, kept current across tabs, sign-in changes and the clock. */
export function useDemoSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  useEffect(() => {
    let live = true;
    const refresh = () =>
      void mock()
        .services.auth.getSession()
        .then((session) => live && setState({ status: "ready", session }));
    refresh();
    const offAuth = mock().services.auth.subscribe(refresh);
    const offClock = getBrowserClockStore().subscribe(refresh);
    const offData = getBrowserDemoStore().subscribe(refresh);
    return () => {
      live = false;
      offAuth();
      offClock();
      offData();
    };
  }, []);
  return state;
}

const outboxListeners = {
  set: new Set<() => void>(),
  add(listener: () => void) {
    this.set.add(listener);
    return () => void this.set.delete(listener);
  },
  notify() {
    for (const l of [...this.set]) l();
  },
};

/** Calls `onChange` when demo data, the clock, this tab's settings or the outbox change, here or (for `keys`) in another tab. */
function subscribeDemoChanges(keys: readonly string[], onChange: () => void): () => void {
  const watched = new Set(keys);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || watched.has(event.key)) onChange();
  };
  window.addEventListener("storage", onStorage);
  const offs = [getBrowserDemoStore().subscribe(onChange), getBrowserClockStore().subscribe(onChange), devtools().onSettingsChange(onChange), outboxListeners.add(onChange)];
  return () => {
    window.removeEventListener("storage", onStorage);
    for (const off of offs) off();
  };
}

/**
 * A value computed from the demo on demand, cached until something it may depend on changes, so
 * `useSyncExternalStore` gets the same object between changes.
 */
function derived<T>(compute: () => T, keys: readonly string[]) {
  let cache: { value: T } | null = null;
  return {
    subscribe(onChange: () => void) {
      cache = null; // anything may have changed while nobody was listening
      return subscribeDemoChanges(keys, () => {
        cache = null;
        onChange();
      });
    },
    get(): T {
      return (cache ??= { value: compute() }).value;
    },
  };
}

const outboxRows = derived(() => devtools().outboxRows(), [demoKey("outbox"), demoKey("data"), demoKey("clock")]);
const diagnostics = derived(() => devtools().diagnostics(), [demoKey("data"), demoKey("session"), demoKey("clock"), demoKey("outbox")]);

/** The demo outbox, newest first; null until hydrated. */
export function useOutbox(): OutboxRow[] | null {
  return useSyncExternalStore(outboxRows.subscribe, outboxRows.get, () => null);
}

/** Diagnostics, refreshed on every demo change; null until hydrated. */
export function useDiagnostics(): Diagnostics | null {
  return useSyncExternalStore(diagnostics.subscribe, diagnostics.get, () => null);
}

export type InsideNowState = { status: "loading" } | { status: "ready"; rows: InsideNow[] } | { status: "error"; failure: Extract<ActionResult<never>, { ok: false }> };

/** Who is inside now, through the real attendance service (needs a staff sign-in). */
export function useInsideNow(): { state: InsideNowState; refresh: () => void } {
  const session = useDemoSession();
  const [tick, setTick] = useState(0);
  useEffect(() => subscribeDemoChanges([demoKey("data")], () => setTick((n) => n + 1)), []);
  const [state, setState] = useState<InsideNowState>({ status: "loading" });
  const [manual, setManual] = useState(0);
  const sessionKey = session.status === "ready" ? (session.session?.userId ?? "none") : "loading";
  useEffect(() => {
    if (sessionKey === "loading") return;
    let live = true;
    void toActionResult(() => devtools().insideNow(), "mock").then((result) => {
      if (!live) return;
      setState(result.ok ? { status: "ready", rows: result.data } : { status: "error", failure: result });
    });
    return () => {
      live = false;
    };
  }, [tick, manual, sessionKey]);
  const refresh = useCallback(() => setManual((n) => n + 1), []);
  return { state, refresh };
}

/** True after hydration; for controls that must not render on the server. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

// Commands ---------------------------------------------------------------------------------------

/** Signs in as a persona with the documented demo password (C-53 D1), like the real login screen. */
export function signInAs(key: PersonaKey): Promise<ActionResult<Session>> {
  const persona = personas.find((p) => p.key === key)!;
  return toActionResult(async () => {
    await mock().services.auth.signOut();
    return mock().services.auth.signIn({ email: persona.email, password: DEMO_PASSWORD });
  }, "mock");
}

export const signOut = (): Promise<ActionResult<void>> => toActionResult(() => mock().services.auth.signOut(), "mock");

/** E2: reseed, empty outbox, every tab signed out; the clock is kept. */
export const resetDemo = (): ActionResult<void> =>
  attempt(() => {
    devtools().resetDemo();
    outboxListeners.notify();
  });

export const exportDemo = (): string => devtools().exportDemo();

/** E3: the file is checked in full before anything is saved. */
export function importDemo(text: string): ImportResult {
  const result = devtools().importDemo(text);
  if (result.ok) outboxListeners.notify();
  return result;
}

export const checkDemoData = (): DataCheck => devtools().checkData();
export const unreadableDemoData = (): string | null => devtools().unreadableData();

export const setDemoClock = (fixedNow: string | null): ActionResult<ClockSetting> => attempt(() => devtools().setClock(fixedNow));
export const stepDemoClock = (ms: number): ActionResult<ClockSetting> => attempt(() => devtools().stepClock(ms));
/** Null data when the gym is closed today. */
export const demoClockAfterClosing = (): ActionResult<ClockSetting | null> => attempt(() => devtools().clockAfterClosing());
export const runAutoCheckoutNow = (): ActionResult<number> => attempt(() => devtools().runAutoCheckout());

export const setSimulatedFaults = (next: Partial<Faults>): void => devtools().setFaults(next);
export const setSimulatedLatency = (preset: LatencyPreset): void => devtools().setLatency(preset);

export function clearDemoOutbox(): void {
  devtools().clearOutbox();
  outboxListeners.notify();
}

export const checkInNextMember = (): Promise<ActionResult<ScanOutcome | null>> => toActionResult(() => devtools().checkInNextMember(), "mock");
export const checkOutSession = (sessionId: AttendanceSessionId): Promise<ActionResult<unknown>> => toActionResult(() => devtools().checkOut(sessionId), "mock");

// Gym-local time for display and input (business times are Asia/Kolkata, FRONTEND-DATA-STRATEGY §4).

const gymTimeFormat = new Intl.DateTimeFormat("en-IN", { timeZone: GYM_TIME_ZONE, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

/** "Fri, 4 Dec, 2026, 10:30" (en-IN) in the gym's time zone. */
export const formatGymTime = (instant: string): string => gymTimeFormat.format(new Date(instant));

/** A `datetime-local` value ("2026-12-04T22:05") read as gym-local time, as an ISO instant. */
export function gymLocalToInstant(value: string): string | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(value);
  return match ? gymInstant(match[1] as IsoDate, match[2]) : null;
}

/** An instant as a `datetime-local` value in gym-local time. */
export function instantToGymLocal(instant: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: GYM_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`;
}
