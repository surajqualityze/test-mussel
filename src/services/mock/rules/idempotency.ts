// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Idempotent commands (OFFLINE-PAYMENTS §10, C-52): a key sent again with the same request
// replays the first result and creates nothing; the same key with a different request is
// refused with IDEMPOTENCY_KEY_REUSED. Pure: returns the record to store, never mutates.

import type { IsoInstant } from "@/types/primitives";
import type { IdempotencyRecord } from "../store/records";
import { fail } from "./fail";

/** JSON with object keys sorted, so `{a, b}` and `{b, a}` are the same request. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1))) : v,
  );
}

export type IdempotentOutcome<T> = { replayed: true; result: T } | { replayed: false; result: T; record: IdempotencyRecord };

export function runIdempotent<T>(
  records: readonly IdempotencyRecord[],
  input: { key: string; command: string; request: unknown; now: IsoInstant },
  run: () => T,
): IdempotentOutcome<T> {
  const request = canonicalJson(input.request);
  const seen = records.find((r) => r.key === input.key);
  if (seen) {
    if (seen.command !== input.command || seen.request !== request) fail("IDEMPOTENCY_KEY_REUSED", { command: seen.command });
    return { replayed: true, result: seen.result as T };
  }
  const result = run();
  return { replayed: false, result, record: { key: input.key, command: input.command, request, result, createdAt: input.now } };
}
