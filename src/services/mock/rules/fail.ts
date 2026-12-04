// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Every rule failure is a ServiceError with origin "mock": `isAuthoritative` is false, so no
// screen or log can mistake a demo check for real enforcement (src/lib/errors.ts).

import { ServiceError, type MhErrorCode } from "@/lib/errors";

export function fail(code: MhErrorCode, details?: Record<string, unknown>, fieldErrors?: Record<string, string>): never {
  throw new ServiceError(code, "mock", { details, fieldErrors });
}

/** A reason must be given (and not just spaces) for audited changes. */
export function requireReason(reason: string | null | undefined): string {
  const text = reason?.trim() ?? "";
  if (!text) fail("REASON_REQUIRED");
  return text;
}
