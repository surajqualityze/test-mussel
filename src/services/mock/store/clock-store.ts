// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The demo clock setting, saved under `mussel-hub:demo:v1:clock` (FRONTEND-DATA-STRATEGY §6):
// real time, or "now" pinned to a fixed instant. Every tab of this browser shares it: a change
// here notifies this tab at once, and other tabs through the `storage` event on the clock key
// (C-57, F2e). Reset and import leave it as it is (E2, E3).

import { clockSettingSchema, createClock, REAL_CLOCK, type ClockSetting, type DemoClock } from "../clock";
import { demoKey, type KeyValueStorage } from "./storage";

export const CLOCK_KEY = demoKey("clock");

/** The saved clock setting; real time when nothing (or something unreadable) is saved. */
export function readClockSetting(storage: KeyValueStorage): ClockSetting {
  try {
    const parsed = clockSettingSchema.safeParse(JSON.parse(storage.get(CLOCK_KEY) ?? "null"));
    return parsed.success ? (parsed.data as ClockSetting) : REAL_CLOCK;
  } catch {
    return REAL_CLOCK;
  }
}

export function createClockStore(storage: KeyValueStorage, realNow: () => number = Date.now) {
  const listeners = new Set<() => void>();
  let setting = readClockSetting(storage);
  const notify = () => {
    for (const l of [...listeners]) l();
  };

  return {
    /** Stable between changes (same object), as `useSyncExternalStore` requires. */
    getSetting(): ClockSetting {
      return setting;
    },
    /** The demo clock now: the pinned instant, or real time. */
    clock(): DemoClock {
      return createClock(setting, realNow);
    },
    /** Pins "now" to an instant (any valid ISO time), or returns to real time with `null`. */
    set(fixedNow: string | null): ClockSetting {
      const next = clockSettingSchema.parse({ fixedNow: fixedNow === null ? null : new Date(fixedNow).toISOString() }) as ClockSetting;
      if (fixedNow === null) storage.remove(CLOCK_KEY);
      else storage.set(CLOCK_KEY, JSON.stringify(next));
      setting = next;
      notify();
      return setting;
    },
    /** Another tab changed the clock: pick it up, notifying only if it differs. */
    reload(): void {
      const next = readClockSetting(storage);
      if (next.fixedNow === setting.fixedNow) return;
      setting = next;
      notify();
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type ClockStore = ReturnType<typeof createClockStore>;
