// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Loads the demo runtime on demand (C-63). The runtime (services, store, seed, rules, zod) is
// about 70 KB gzipped, so the app shells don't put it in their first JavaScript: feature data
// layers ask for it here, after mount, and `import()` fetches it once. Everyone gets the same
// instance: the services and stores are still the singletons in ./index and ./store/browser-store,
// so there is one store and one runtime per tab however many callers race to load it.
// Phase 1B: this seam is where the Supabase client gets created instead.

import type { MockServices } from "./index";
import type { ClockStore } from "./store/clock-store";
import type { DemoStore } from "./store/demo-store";

export interface BrowserMockRuntime {
  mock: MockServices;
  store: DemoStore;
  clockStore: ClockStore;
}

let loaded: BrowserMockRuntime | null = null;
let loading: Promise<BrowserMockRuntime> | null = null;
const loadListeners = new Set<() => void>();

/** The demo runtime for this tab, loading it the first time. Browser only, after mount (C-51). */
export function loadMockRuntime(): Promise<BrowserMockRuntime> {
  if (loaded) return Promise.resolve(loaded);
  loading ??= Promise.all([import("./index"), import("./store/browser-store")])
    .then(([index, browser]) => {
      const mock = index.getBrowserMockServices();
      loaded = { mock, store: browser.getBrowserDemoStore(), clockStore: browser.getBrowserClockStore() };
      for (const listener of [...loadListeners]) listener();
      return loaded;
    })
    .catch((error: unknown) => {
      // A failed download (or a failure starting the runtime) can be tried again.
      loading = null;
      throw error;
    });
  return loading;
}

/**
 * Calls `listener` once the runtime has loaded, whoever asked for it. A screen showing a failed
 * load uses it to recover when another caller's retry succeeds (a sign-in, say).
 */
export function whenMockRuntimeLoads(listener: () => void): () => void {
  if (loaded) {
    listener();
    return () => {};
  }
  loadListeners.add(listener);
  return () => void loadListeners.delete(listener);
}

/** The runtime if it has loaded, else null. For `useSyncExternalStore` snapshots. */
export function loadedMockRuntime(): BrowserMockRuntime | null {
  return loaded;
}

/**
 * Subscribes once the runtime has loaded, and calls `onChange` then so snapshots re-read it.
 * If the download fails, `onError` is called once; nothing retries on its own (no loops): the
 * caller offers "Try again", which subscribes again and so calls `loadMockRuntime()` afresh.
 * Returns an unsubscribe that works whether or not loading has finished.
 */
export function subscribeToMockRuntime(
  subscribe: (runtime: BrowserMockRuntime) => () => void,
  onChange: () => void,
  onError: (error: unknown) => void = () => {},
): () => void {
  if (loaded) return subscribe(loaded);
  let off: (() => void) | null = null;
  let cancelled = false;
  loadMockRuntime().then(
    (runtime) => {
      if (cancelled) return;
      off = subscribe(runtime);
      onChange();
    },
    (error: unknown) => {
      if (!cancelled) onError(error);
    },
  );
  return () => {
    cancelled = true;
    off?.();
  };
}
