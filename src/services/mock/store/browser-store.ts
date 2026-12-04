// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The one demo store for this browser tab: localStorage (or memory), seeded relative to demo
// today, connected to other tabs. Created on first use, which must be after mount. On the server
// it throws (C-51), so a mistaken read during rendering fails loudly instead of mismatching.

import { generateDemoData } from "../seed/generate";
import { CLOCK_KEY, createClockStore, type ClockStore } from "./clock-store";
import { createDemoStore, type DemoStore } from "./demo-store";
import { assertBrowser, browserStorage, type KeyValueStorage } from "./storage";
import { broadcastChannel, connectTabs } from "./sync";

export { readClockSetting } from "./clock-store";

let store: DemoStore | null = null;
let tabStorage: KeyValueStorage | null = null;
let clockStore: ClockStore | null = null;

/** This tab's storage, shared by the data store, the demo session, the clock and the outbox. */
export function getBrowserDemoStorage(): KeyValueStorage {
  assertBrowser("The demo data store");
  return (tabStorage ??= browserStorage());
}

/** This tab's demo clock setting, following changes made in other tabs. */
export function getBrowserClockStore(): ClockStore {
  assertBrowser("The demo clock");
  if (clockStore) return clockStore;
  const created = createClockStore(getBrowserDemoStorage());
  window.addEventListener("storage", (event) => {
    if (event.key === CLOCK_KEY || event.key === null) created.reload();
  });
  return (clockStore = created);
}

export function getBrowserDemoStore(): DemoStore {
  assertBrowser("The demo data store");
  if (store) return store;
  const storage = getBrowserDemoStorage();
  const clock = getBrowserClockStore();
  const channel = broadcastChannel();
  store = createDemoStore({ storage, channel, now: () => clock.clock().now(), seed: () => generateDemoData(clock.clock().today()) });
  connectTabs(store, channel);
  return store;
}
