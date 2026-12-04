// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The browser demo data store (FRONTEND-DATA-STRATEGY §4). One saved envelope under
// `mussel-hub:demo:v1:data`. Each write reads the envelope, applies the change, writes it all
// back with the next revision and notifies subscribers here and in other tabs.
// Loading is lazy: nothing touches storage until the first read after mount.

import { DEMO_KIND, readEnvelope, SCHEMA_VERSION, SEED_VERSION, type Envelope } from "./envelope";
import type { DemoData } from "./records";
import { demoKey, type KeyValueStorage } from "./storage";

/** Why the data was (re)built on this load, so the UI can explain it (F2e notice). */
export type SeedNotice = "seeded" | "reset-new-version" | "reset-unreadable" | "reset-by-user" | "imported" | null;

export interface DemoSnapshot {
  status: "ready";
  data: DemoData;
  revision: number;
  /** False when this tab keeps demo data in memory only. */
  persistent: boolean;
  notice: SeedNotice;
}

export interface TabChannel {
  post(revision: number): void;
  close(): void;
}

export interface DemoStoreOptions {
  storage: KeyValueStorage;
  /** Builds fresh demo data (deterministic seed relative to demo today). */
  seed: () => DemoData;
  now: () => string;
  /** Tells other tabs a write happened; they reload from storage. */
  channel?: TabChannel;
}

export type ImportResult = { ok: true } | { ok: false; reason: "corrupt" | "version" | "missing" };

export function createDemoStore({ storage, seed, now, channel }: DemoStoreOptions) {
  const key = demoKey("data");
  const listeners = new Set<() => void>();
  let snapshot: DemoSnapshot | null = null;

  const save = (envelope: Envelope) => storage.set(key, JSON.stringify(envelope));
  const freshEnvelope = (revision: number): Envelope => ({
    kind: DEMO_KIND,
    schemaVersion: SCHEMA_VERSION,
    seedVersion: SEED_VERSION,
    createdAt: now(),
    revision,
    data: seed(),
  });
  const publish = (envelope: Envelope, notice: SeedNotice) => {
    snapshot = { status: "ready", data: envelope.data, revision: envelope.revision, persistent: storage.persistent, notice };
    for (const l of [...listeners]) l();
  };

  function load(): DemoSnapshot {
    const check = readEnvelope(storage.get(key));
    if (check.ok) {
      snapshot = { status: "ready", data: check.envelope.data, revision: check.envelope.revision, persistent: storage.persistent, notice: null };
    } else {
      const envelope = freshEnvelope(0);
      save(envelope);
      const notice: SeedNotice = check.reason === "missing" ? "seeded" : check.reason === "version" ? "reset-new-version" : "reset-unreadable";
      snapshot = { status: "ready", data: envelope.data, revision: 0, persistent: storage.persistent, notice };
    }
    return snapshot;
  }

  return {
    /** Stable between changes (same object), as `useSyncExternalStore` requires. */
    getSnapshot(): DemoSnapshot {
      return snapshot ?? load();
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /**
     * Applies a change to a copy of the latest saved data and saves it. Re-reads storage first,
     * so a write in another tab is never overwritten. Returns what `change` returns.
     */
    write<T>(change: (draft: DemoData) => T): T {
      const check = readEnvelope(storage.get(key));
      const base = check.ok ? check.envelope : freshEnvelope(snapshot?.revision ?? 0);
      const draft = structuredClone(base.data);
      const result = change(draft);
      const envelope: Envelope = { ...base, revision: Math.max(base.revision, snapshot?.revision ?? 0) + 1, data: draft };
      save(envelope);
      publish(envelope, null);
      channel?.post(envelope.revision);
      return result;
    },

    /** Another tab wrote, reset or imported: pick up its data. */
    reloadIfNewer(): void {
      const check = readEnvelope(storage.get(key));
      if (!check.ok) return;
      if (snapshot && check.envelope.revision === snapshot.revision) return;
      publish(check.envelope, null);
    },

    /** "Reset demo data": a fresh seed, visible in every tab. */
    reset(): void {
      const envelope = freshEnvelope((snapshot?.revision ?? 0) + 1);
      save(envelope);
      publish(envelope, "reset-by-user");
      channel?.post(envelope.revision);
    },

    /** "Export demo data": the saved envelope as JSON, for handing a scenario to a reviewer. */
    exportJson(): string {
      const check = readEnvelope(storage.get(key));
      return check.ok ? JSON.stringify(check.envelope, null, 2) : JSON.stringify(freshEnvelope(0));
    },

    /** "Import demo data": accepts only an envelope of this schema and seed version. */
    importJson(text: string): ImportResult {
      const check = readEnvelope(text);
      if (!check.ok) return { ok: false, reason: check.reason };
      const envelope: Envelope = { ...check.envelope, revision: (snapshot?.revision ?? 0) + 1 };
      save(envelope);
      publish(envelope, "imported");
      channel?.post(envelope.revision);
      return { ok: true };
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
