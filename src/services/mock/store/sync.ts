// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Cross-tab updates (FRONTEND-DATA-STRATEGY §4): `storage` events plus
// `BroadcastChannel("mussel-hub-demo")`, so a scanner tab and a member-app tab see each other's
// changes. This is what `subscribeLive` uses in Phase 1A; Supabase Realtime replaces it in 1B.

import type { TabChannel } from "./demo-store";
import { demoKey } from "./storage";

export const CHANNEL_NAME = "mussel-hub-demo";

/** Posts to other tabs. A no-op where BroadcastChannel is missing (storage events still work). */
export function broadcastChannel(): TabChannel & { onMessage(handler: () => void): void } {
  const bc = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL_NAME);
  return {
    post: (revision) => bc?.postMessage({ type: "demo-data-changed", revision }),
    close: () => bc?.close(),
    onMessage(handler) {
      if (bc) bc.onmessage = (event: MessageEvent) => event.data?.type === "demo-data-changed" && handler();
    },
  };
}

/** Reloads the store whenever another tab changes demo data. Returns a disconnect function. */
export function connectTabs(store: { reloadIfNewer(): void }, channel: ReturnType<typeof broadcastChannel>): () => void {
  const key = demoKey("data");
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) store.reloadIfNewer();
  };
  window.addEventListener("storage", onStorage);
  channel.onMessage(() => store.reloadIfNewer());
  return () => {
    window.removeEventListener("storage", onStorage);
    channel.close();
  };
}
