"use client";

import { useEffect, useSyncExternalStore } from "react";
import { RefreshCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDemoData } from "../data";

/**
 * Which rebuild the notice is about, and whether it was acknowledged. Kept apart from the demo's
 * own keys, so it survives a reload: the store reports the rebuild only on the load that did it.
 * Keyed by the rebuilt copy's `createdAt`, which is new for every reseed, reset or import.
 */
export const REBUILD_NOTICE_KEY = "musclehub:demo-rebuild-notice";

interface NoticeRecord {
  createdAt: string;
  acknowledged: boolean;
}

// The saved record as a tiny external store: this tab's writes and other tabs' storage events.
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === REBUILD_NOTICE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Where the record lives when storage is blocked: this tab only. */
let memory: string | null = null;

function rawRecord(): string | null {
  try {
    return window.localStorage.getItem(REBUILD_NOTICE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

function parse(raw: string | null): NoticeRecord | null {
  try {
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object" && typeof (value as NoticeRecord).createdAt === "string" && typeof (value as NoticeRecord).acknowledged === "boolean") return value as NoticeRecord;
  } catch {
    // Unreadable text: as if nothing was saved.
  }
  return null;
}

function write(record: NoticeRecord) {
  memory = JSON.stringify(record);
  try {
    window.localStorage.setItem(REBUILD_NOTICE_KEY, memory);
  } catch {
    // Not saved: this tab still remembers it.
  }
  for (const l of [...listeners]) l();
}

/**
 * The one-time notice after the demo data was rebuilt for a new version (C-65, F4.2.2b): shown to
 * members and staff in the app shells, as a status message with a Dismiss button. Once dismissed
 * it doesn't show again for that rebuild, in this tab, other tabs or after a reload. Loaded after
 * mount with the demo runtime it reads, so it isn't in a page's first JavaScript (C-63).
 */
export default function RebuildNotice({ surface }: { surface: "app" | "admin" }) {
  const data = useDemoData();
  const record = parse(useSyncExternalStore(subscribe, rawRecord, () => null));
  const createdAt = data.status === "ready" ? data.createdAt : null;
  const rebuiltNow = data.status === "ready" && data.notice === "reset-new-version";

  // This load did the rebuild: remember it until acknowledged (the store reports it only once).
  useEffect(() => {
    if (createdAt && rebuiltNow && parse(rawRecord())?.createdAt !== createdAt) write({ createdAt, acknowledged: false });
  }, [createdAt, rebuiltNow]);

  if (!createdAt || !record || record.createdAt !== createdAt || record.acknowledged) return null;

  const dismiss = () => write({ createdAt, acknowledged: true });
  const app = surface === "app";

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 border border-info-border bg-info-bg text-fg motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300",
        app ? "rounded-[1.25rem] p-4" : "rounded-lg px-4 py-3",
      )}
    >
      <RefreshCcw aria-hidden className={cn("shrink-0 text-info", app ? "mt-0.5 size-5" : "mt-0.5 size-4")} />
      <div className={cn("min-w-0 flex-1 space-y-0.5", app ? "text-app-body-sm" : "text-adm-body-sm")}>
        <p className="font-semibold">Demo data was refreshed</p>
        <p className="text-fg-muted">
          This version of the demo needed new sample data, so earlier demo changes in this browser (check-ins, edits, sign-ups) were cleared.
        </p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className={cn(
          "-me-1 -mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 text-fg-muted transition-colors hover:bg-surface-raised hover:text-fg focus-visible:outline-2 focus-visible:outline-ring",
          app ? "min-h-11 text-app-body-sm" : "min-h-9 text-adm-body-sm",
        )}
      >
        <X aria-hidden className="size-4" />
        Dismiss
      </button>
    </div>
  );
}
