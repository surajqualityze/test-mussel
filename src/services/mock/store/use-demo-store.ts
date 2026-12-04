"use client";

// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Hydration-safe access to demo data (FRONTEND-DATA-STRATEGY §5). The server render and the
// first client render both see `{ status: "loading" }`, so the HTML always matches; React then
// switches to the stored data after hydration. Screens show their skeleton while loading.

import { useSyncExternalStore } from "react";
import type { DemoSnapshot, DemoStore } from "./demo-store";

export type DemoState = { status: "loading" } | DemoSnapshot;

export const LOADING: DemoState = Object.freeze({ status: "loading" });
const getServerSnapshot = () => LOADING;

/** For tests and stories, a store can be passed in; screens use the default browser store. */
export function useDemoState(getStore: () => DemoStore): DemoState {
  return useSyncExternalStore<DemoState>(
    (onChange) => getStore().subscribe(onChange),
    () => getStore().getSnapshot(),
    getServerSnapshot,
  );
}
