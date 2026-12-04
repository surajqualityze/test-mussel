// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Where demo data is kept (FRONTEND-DATA-STRATEGY §4). `localStorage` when it works; otherwise an
// in-memory copy for this tab only ("Demo data won't be saved in this browser").
// Browser only: using it on the server throws (C-51). Importing it is fine, because client
// components are also rendered on the server; nothing reads storage until after mount.

export const DEMO_PREFIX = "mussel-hub:demo:v1:";
export const demoKey = (name: "data" | "session" | "clock" | "outbox") => `${DEMO_PREFIX}${name}`;

export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  /** False once we've fallen back to memory (private mode, quota, storage disabled). */
  readonly persistent: boolean;
}

export function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const map = new Map(Object.entries(initial));
  return {
    get: (k) => map.get(k) ?? null,
    set: (k, v) => void map.set(k, v),
    remove: (k) => void map.delete(k),
    persistent: false,
  };
}

export function assertBrowser(what: string): void {
  if (typeof window === "undefined") {
    throw new Error(
      `Mussel Hub: ${what} runs in the browser only. Demo data lives in localStorage and must be read after mount, ` +
        "never during server rendering (FRONTEND-DATA-STRATEGY §5).",
    );
  }
}

/**
 * Wraps a Storage-like object. If any call throws (blocked, quota exceeded), it copies what it can
 * into memory and carries on there for the rest of the tab.
 */
export function resilientStorage(backend: Pick<Storage, "getItem" | "setItem" | "removeItem">): KeyValueStorage {
  let fallback: KeyValueStorage | null = null;
  const toMemory = (snapshot: Record<string, string>) => (fallback ??= memoryStorage(snapshot));
  const probe = `${DEMO_PREFIX}probe`;
  try {
    backend.setItem(probe, "1");
    backend.removeItem(probe);
  } catch {
    toMemory({});
  }
  const remembered: Record<string, string> = {};
  return {
    get(k) {
      if (fallback) return fallback.get(k);
      try {
        const v = backend.getItem(k);
        if (v !== null) remembered[k] = v;
        return v;
      } catch {
        return toMemory(remembered).get(k);
      }
    },
    set(k, v) {
      if (fallback) return fallback.set(k, v);
      try {
        backend.setItem(k, v);
        remembered[k] = v;
      } catch {
        toMemory(remembered).set(k, v);
      }
    },
    remove(k) {
      delete remembered[k];
      if (fallback) return fallback.remove(k);
      try {
        backend.removeItem(k);
      } catch {
        toMemory(remembered).remove(k);
      }
    },
    get persistent() {
      return fallback === null;
    },
  };
}

/** The browser's storage for demo data. Throws on the server. */
export function browserStorage(): KeyValueStorage {
  assertBrowser("The demo data store");
  try {
    return resilientStorage(window.localStorage);
  } catch {
    // Accessing window.localStorage itself can throw when storage is disabled.
    return memoryStorage();
  }
}
