// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The one demo store for this browser tab: localStorage (or memory), seeded relative to demo
// today, connected to other tabs. Created on first use, which must be after mount. On the server
// it throws (C-51), so a mistaken read during rendering fails loudly instead of mismatching.

import { clockSettingSchema, createClock, REAL_CLOCK, type ClockSetting } from "../clock";
import { generateDemoData } from "../seed/generate";
import { createDemoStore, type DemoStore } from "./demo-store";
import { assertBrowser, browserStorage, demoKey, type KeyValueStorage } from "./storage";
import { broadcastChannel, connectTabs } from "./sync";

let store: DemoStore | null = null;
let tabStorage: KeyValueStorage | null = null;

/** This tab's storage, shared by the data store, the demo session, the clock and the outbox. */
export function getBrowserDemoStorage(): KeyValueStorage {
  assertBrowser("The demo data store");
  return (tabStorage ??= browserStorage());
}

export function readClockSetting(storage: KeyValueStorage): ClockSetting {
  try {
    const parsed = clockSettingSchema.safeParse(JSON.parse(storage.get(demoKey("clock")) ?? "null"));
    return parsed.success ? (parsed.data as ClockSetting) : REAL_CLOCK;
  } catch {
    return REAL_CLOCK;
  }
}

export function getBrowserDemoStore(): DemoStore {
  assertBrowser("The demo data store");
  if (store) return store;
  const storage = getBrowserDemoStorage();
  const clock = () => createClock(readClockSetting(storage));
  const channel = broadcastChannel();
  store = createDemoStore({ storage, channel, now: () => clock().now(), seed: () => generateDemoData(clock().today()) });
  connectTabs(store, channel);
  return store;
}
