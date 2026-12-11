// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The browser demo data store (FRONTEND-DATA-STRATEGY §4). One saved envelope under
// `musclehub:demo:v1:data`. Each write reads the envelope, applies the change, writes it all
// back with the next revision and notifies subscribers here and in other tabs.
// Loading is lazy: nothing touches storage until the first read after mount.

import { DEMO_KIND, readEnvelope, SCHEMA_VERSION, SEED_VERSION, type Envelope } from "./envelope";
import type { DemoData } from "./records";
import { ServiceError } from "@/lib/errors";
import { demoKey, type KeyValueStorage } from "./storage";
import { validateDemoImport, type DemoProblem, type ImportRejection } from "./validate-import";

/**
 * Why the data was (re)built, so the UI can explain it (F2e notice). `replaced-in-other-tab`:
 * another tab reset or imported the demo data (or storage was cleared), so this tab's view of it
 * started again from what is saved now.
 */
export type SeedNotice = "seeded" | "reset-new-version" | "reset-unreadable" | "reset-by-user" | "imported" | "replaced-in-other-tab" | null;

export interface DemoSnapshot {
  status: "ready";
  data: DemoData;
  revision: number;
  /** When this copy of the demo data was created (seed, reset or import); writes keep it. */
  createdAt: string;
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

/**
 * An import either replaced the demo data or changed nothing (C-57 E3). `persistent: false` means
 * it was accepted for this tab only, because the browser wouldn't save it (storage full or blocked).
 */
export type ImportResult = { ok: true; persistent: boolean } | { ok: false; reason: ImportRejection; problems: DemoProblem[]; total: number };

export function createDemoStore({ storage, seed, now, channel }: DemoStoreOptions) {
  const key = demoKey("data");
  const listeners = new Set<() => void>();
  let snapshot: DemoSnapshot | null = null;
  /** What was saved before this tab replaced it as unreadable or outdated, so it can be downloaded (E4). */
  let unreadable: string | null = null;
  /**
   * One more than the newest revision saved or seen in this tab, so a reset, import, reseed or
   * write never moves the revision backwards, in this tab or across tabs (C-57). -1 + 1 = 0 when
   * nothing exists yet.
   */
  const nextRevision = (saved: Envelope | null = readSaved()) => Math.max(saved?.revision ?? -1, snapshot?.revision ?? -1) + 1;
  function readSaved(): Envelope | null {
    const check = readEnvelope(storage.get(key));
    return check.ok ? check.envelope : null;
  }

  const save = (envelope: Envelope) => storage.set(key, JSON.stringify(envelope));
  /**
   * The revision in saved text this version can't use (another version, broken records), if it
   * has one. A reseed goes past it, so the revision never goes backwards for tabs that saw it.
   */
  const revisionIn = (text: string | null): number => {
    try {
      const revision = (JSON.parse(text ?? "") as { revision?: unknown } | null)?.revision;
      return Number.isSafeInteger(revision) && (revision as number) >= 0 ? (revision as number) : -1;
    } catch {
      return -1;
    }
  };
  /**
   * A new copy's `createdAt`: demo now, but always at least 1 ms after the copy it replaces.
   * Other tabs tell a reset or reseed from a write by a changed `createdAt`; on a pinned demo clock
   * "now" doesn't move, so without this a reset would look like an ordinary write there.
   */
  const freshCreatedAt = (): string => {
    const replaced = [readSaved()?.createdAt, snapshot?.createdAt].map((t) => Date.parse(t ?? "")).filter(Number.isFinite);
    return new Date(Math.max(Date.parse(now()), ...replaced.map((t) => t + 1))).toISOString();
  };
  const freshEnvelope = (revision: number): Envelope => ({
    kind: DEMO_KIND,
    schemaVersion: SCHEMA_VERSION,
    seedVersion: SEED_VERSION,
    createdAt: freshCreatedAt(),
    revision,
    data: seed(),
  });
  const publish = (envelope: Envelope, notice: SeedNotice) => {
    snapshot = { status: "ready", data: envelope.data, revision: envelope.revision, createdAt: envelope.createdAt, persistent: storage.persistent, notice };
    for (const l of [...listeners]) l();
  };

  /**
   * Reads what is saved, checking every record (E4). Missing, outdated or unreadable data is
   * replaced by a fresh seed with a notice saying why; unreadable text is kept in memory for this
   * tab, never silently thrown away, so the notice can offer it as a download.
   */
  function load(): DemoSnapshot {
    const text = storage.get(key);
    const check = readEnvelope(text, "records");
    if (check.ok) {
      const e = check.envelope;
      snapshot = { status: "ready", data: e.data, revision: e.revision, createdAt: e.createdAt, persistent: storage.persistent, notice: null };
      return snapshot;
    }
    if (check.reason !== "missing") unreadable = text;
    const envelope = freshEnvelope(Math.max(nextRevision(null), revisionIn(text) + 1));
    save(envelope);
    const notice: SeedNotice = check.reason === "missing" ? (snapshot ? "replaced-in-other-tab" : "seeded") : check.reason === "version" ? "reset-new-version" : "reset-unreadable";
    if (snapshot) {
      publish(envelope, notice);
    } else {
      // The first read happens while React renders (getSnapshot): set it without notifying.
      snapshot = { status: "ready", data: envelope.data, revision: envelope.revision, createdAt: envelope.createdAt, persistent: storage.persistent, notice };
    }
    channel?.post(envelope.revision);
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
     *
     * If the saved data has gone since this tab loaded it (cleared, or made unreadable, in another
     * tab), nothing is written:
     * the demo reloads with a notice and the command fails with UNAVAILABLE, because it was
     * prepared against data that no longer exists. It never quietly writes onto a fresh seed.
     *
     * Two tabs writing at the same moment can still lose one update: `localStorage` has no locking
     * across tabs (accepted for Phase 1A, C-57 E8). What is saved is always one whole, valid copy.
     */
    write<T>(change: (draft: DemoData) => T): T {
      if (!snapshot) load(); // First use in this tab: load (or seed) as a read would.
      const base = readSaved();
      if (!base) {
        load();
        throw new ServiceError("UNAVAILABLE", "mock", { details: { reason: "demo-data-replaced" } });
      }
      const draft = structuredClone(base.data);
      const result = change(draft);
      const envelope: Envelope = { ...base, revision: nextRevision(base), data: draft };
      save(envelope);
      publish(envelope, null);
      channel?.post(envelope.revision);
      return result;
    },

    /**
     * Another tab wrote, reset or imported: pick up its data. A new `createdAt` means the data was
     * replaced as a whole, which the notice tells this tab's user. If the saved data is gone
     * (`localStorage.clear()` elsewhere), this tab reseeds with a notice.
     */
    reloadIfNewer(): void {
      if (!snapshot) return; // Nothing shown yet: the first read loads.
      const check = readEnvelope(storage.get(key));
      if (!check.ok) {
        if (check.reason === "missing") load();
        return;
      }
      if (check.envelope.revision === snapshot.revision && check.envelope.createdAt === snapshot.createdAt) return;
      publish(check.envelope, check.envelope.createdAt === snapshot.createdAt ? null : "replaced-in-other-tab");
    },

    /**
     * "Reset demo data" at store level: a fresh seed, visible in every tab. The dev tools' reset
     * also clears the outbox and the demo sign-in (E2); see runtime/devtools.ts.
     */
    reset(): void {
      const envelope = freshEnvelope(nextRevision());
      save(envelope);
      publish(envelope, "reset-by-user");
      channel?.post(envelope.revision);
    },

    /** "Export demo data": the saved envelope as JSON, for handing a scenario to a reviewer. */
    exportJson(): string {
      const check = readEnvelope(storage.get(key));
      return JSON.stringify(check.ok ? check.envelope : freshEnvelope(nextRevision(null)), null, 2);
    },

    /**
     * "Import demo data" (C-57 E3): the file is checked in full first (validate-import.ts). A file
     * that fails changes nothing, here or in other tabs. One that passes is saved in one write.
     */
    importJson(text: string): ImportResult {
      const check = validateDemoImport(text);
      if (!check.ok) return check;
      const wasPersistent = storage.persistent;
      const envelope: Envelope = { ...check.envelope, revision: nextRevision() };
      save(envelope);
      publish(envelope, "imported");
      channel?.post(envelope.revision);
      // If the browser refused the save, the storage wrapper moved this tab to memory; what was
      // saved before is untouched (localStorage writes are all-or-nothing).
      return { ok: true, persistent: wasPersistent && storage.persistent };
    },

    /** The saved text this tab replaced as unreadable or outdated on load, if any (E4). */
    unreadableData(): string | null {
      return unreadable;
    },
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
