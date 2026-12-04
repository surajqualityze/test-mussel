// What feature commands return to screens (API-ARCHITECTURE §2). Screens never handle raw errors:
// the feature data layer validates with the contract's Zod schema, calls the service, and turns
// anything thrown into an ActionResult with a catalogue message.

import type { z } from "zod";
import { MH_ERRORS, ServiceError, errorMessage, parseMhError, type ErrorOrigin, type MhErrorCode } from "@/lib/errors";

export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: MhErrorCode;
      message: string;
      fieldErrors?: Record<string, string>;
      details?: Record<string, unknown>;
      /** Who raised it: "mock" errors are UI emulation, not enforcement (src/lib/errors.ts). */
      origin: ErrorOrigin;
    };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });

/** Zod issues → `{ "field.path": "first message" }`, ready for react-hook-form's setError. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    out[key] ??= issue.message;
  }
  return out;
}

/** A VALIDATION ServiceError from a failed safeParse. */
export const validationError = (error: z.ZodError, origin: ErrorOrigin) =>
  new ServiceError("VALIDATION", origin, { fieldErrors: fieldErrorsFrom(error), cause: error });

/**
 * Turns anything a service threw into a failed ActionResult. Unknown errors become UNAVAILABLE
 * (generic message; the original is kept as the cause for logging, never shown).
 */
export function toFailure(error: unknown, origin: ErrorOrigin): Extract<ActionResult<never>, { ok: false }> {
  if (error instanceof ServiceError) {
    return {
      ok: false,
      code: error.code,
      message: errorMessage(error.code),
      ...(error.fieldErrors && { fieldErrors: error.fieldErrors }),
      ...(error.details && { details: error.details }),
      origin: error.origin,
    };
  }
  const code = parseMhError(error) ?? "UNAVAILABLE";
  return { ok: false, code, message: MH_ERRORS[code].message, origin };
}

/** Runs a service call and wraps its outcome. */
export async function toActionResult<T>(run: () => Promise<T>, origin: ErrorOrigin): Promise<ActionResult<T>> {
  try {
    return ok(await run());
  } catch (error) {
    return toFailure(error, origin);
  }
}
