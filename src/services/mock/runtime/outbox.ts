// MOCK RUNTIME: UI emulation only. No email or WhatsApp is ever sent in Phase 1A.
//
// The demo outbox, saved under `musclehub:demo:v1:outbox` (FRONTEND-DATA-STRATEGY §6): invite
// and password-reset messages are recorded here, so their links can be followed from the dev-only
// outbox page (F2e). Entries hold fictional personal data and demo tokens; they are never sent.

import type { OutboxEntry } from "@/types/domain/communications";
import type { GymId, IsoInstant, OutboxEntryId } from "@/types/primitives";
import { demoKey, type KeyValueStorage } from "../store/storage";

const KEY = demoKey("outbox");

export type OutboxTemplate = "member_invite" | "staff_invite" | "trainer_invite" | "password_reset";

export function readOutbox(storage: KeyValueStorage): OutboxEntry[] {
  try {
    const list = JSON.parse(storage.get(KEY) ?? "[]") as unknown;
    return Array.isArray(list) ? (list as OutboxEntry[]) : [];
  } catch {
    return [];
  }
}

export function writeOutbox(storage: KeyValueStorage, entries: readonly OutboxEntry[]): void {
  storage.set(KEY, JSON.stringify(entries));
}

export function addToOutbox(
  storage: KeyValueStorage,
  entry: { id: string; gymId: GymId; toEmail: string; template: OutboxTemplate; payload: Record<string, unknown>; now: IsoInstant },
): OutboxEntry {
  const row: OutboxEntry = {
    id: entry.id as OutboxEntryId,
    gymId: entry.gymId,
    toEmail: entry.toEmail,
    template: entry.template,
    payload: entry.payload,
    // Recorded, never sent: the demo has no email provider.
    status: "queued",
    attempts: 0,
    lastError: null,
    dedupeKey: `${entry.template}:${entry.id}`,
    createdAt: entry.now,
    sentAt: null,
  };
  writeOutbox(storage, [...readOutbox(storage), row]);
  return row;
}

/** A random link token in the QR format's alphabet (demo only; real tokens come from Supabase Auth). */
export function linkToken(randomBytes: (n: number) => Uint8Array): string {
  return Array.from(randomBytes(24), (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[b & 63]).join("");
}
