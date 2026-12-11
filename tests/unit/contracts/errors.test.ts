import { describe, expect, it } from "vitest";
import { z } from "zod";
import { MH_ERRORS, ServiceError, errorMessage, mhErrorCodes, parseMhError } from "@/lib/errors";
import { fieldErrorsFrom, toActionResult, toFailure, validationError } from "@/lib/result";

// Copy of the codes in API-ARCHITECTURE §1 and the feature docs' error sections, plus the generic
// and sign-in codes approved for F2a and the idempotency code approved for F2c. A code added to either side without the other fails here.
const SPEC_CODES = [
  "DUPLICATE_EMAIL", "INVALID_PHONE", "FORBIDDEN_FIELD", "HAS_OPEN_SESSION", "NOT_A_MEMBER", "MEMBER_INACTIVE", "REASON_REQUIRED",
  "MEMBERSHIP_OVERLAP", "PLAN_INACTIVE", "PRICE_NOT_SET", "DISCOUNT_FORBIDDEN", "START_DATE_BACKDATED",
  "FREEZE_LIMIT_EXCEEDED", "FREEZE_OUTSIDE_TERM", "FREEZE_OVERLAP", "FREEZE_BACKDATED",
  "AMOUNT_EXCEEDS_OUTSTANDING", "PAID_ON_FUTURE", "PAID_ON_BACKDATED", "REFERENCE_REQUIRED", "REFUND_EXCEEDS_NET_PAID",
  "ALREADY_REVERSED", "NOT_REVERSIBLE", "WAIVER_EXCEEDS_OUTSTANDING",
  "SESSION_NOT_OPEN", "INVALID_QR", "QR_REVOKED", "FORBIDDEN", "VALIDATION",
];
const APPROVED_ADDITIONS = [
  "NOT_FOUND", "UNAUTHENTICATED", "RATE_LIMITED", "UNAVAILABLE", "INVALID_CREDENTIALS", "INVITE_EXPIRED", "IDEMPOTENCY_KEY_REUSED" /* C-52 */,
  "WORKOUT_IN_PROGRESS", "WORKOUT_NOT_FOUND", "WORKOUT_NOT_IN_PROGRESS" /* C-65 D4 */,
];

describe("error catalogue (APPLICATION-ARCHITECTURE §6)", () => {
  it("holds exactly the spec codes plus the approved additions", () => {
    expect([...mhErrorCodes].sort()).toEqual([...SPEC_CODES, ...APPROVED_ADDITIONS].sort());
  });

  it("gives every code a message, a module and where Phase 1B enforces it", () => {
    for (const code of mhErrorCodes) {
      const e = MH_ERRORS[code];
      expect(e.message.length, code).toBeGreaterThan(10);
      expect(e.message, code).not.toMatch(/MH:|[A-Z]{3,}_[A-Z]/); // no raw codes shown to people
      expect(["database", "auth", "server"]).toContain(e.enforcedBy);
    }
  });

  it("marks the RPC codes as database-enforced and the sign-in codes as auth", () => {
    for (const code of SPEC_CODES.filter((c) => c !== "VALIDATION")) expect(MH_ERRORS[code as keyof typeof MH_ERRORS].enforcedBy, code).toBe("database");
    expect(MH_ERRORS.INVALID_CREDENTIALS.enforcedBy).toBe("auth");
    expect(MH_ERRORS.VALIDATION.enforcedBy).toBe("server");
  });

  it("marks the workout codes (C-65) as database-enforced, in the workouts module", () => {
    for (const code of ["WORKOUT_IN_PROGRESS", "WORKOUT_NOT_FOUND", "WORKOUT_NOT_IN_PROGRESS"] as const) {
      expect(MH_ERRORS[code].enforcedBy, code).toBe("database");
      expect(MH_ERRORS[code].module, code).toBe("workouts");
    }
  });

  it("keeps the wording the feature docs specify", () => {
    expect(errorMessage("MEMBERSHIP_OVERLAP")).toBe("This member already has a membership covering those dates. Renew instead.");
    expect(errorMessage("INVALID_CREDENTIALS")).toBe("Email or password is incorrect.");
    expect(errorMessage("INVITE_EXPIRED")).toBe("This invite has expired. Ask reception to resend it.");
  });
});

describe("parseMhError", () => {
  it.each([
    ["MH:FREEZE_LIMIT_EXCEEDED", "FREEZE_LIMIT_EXCEEDED"],
    [new Error("MH:PRICE_NOT_SET"), "PRICE_NOT_SET"],
    [{ message: "P0001: MH:MEMBERSHIP_OVERLAP", code: "P0001" }, "MEMBERSHIP_OVERLAP"],
    [new ServiceError("FORBIDDEN", "mock"), "FORBIDDEN"],
  ])("reads %o", (raw, code) => expect(parseMhError(raw)).toBe(code));

  it.each([["MH:NOT_A_REAL_CODE"], ["duplicate key value violates unique constraint"], [null], [42], [{}]])(
    "returns null for %o",
    (raw) => expect(parseMhError(raw)).toBeNull(),
  );
});

describe("ServiceError and ActionResult", () => {
  it("records who raised an error: mock errors are never authoritative", () => {
    const mock = new ServiceError("FORBIDDEN", "mock");
    expect(mock.message).toBe("MH:FORBIDDEN");
    expect(mock.isAuthoritative).toBe(false);
    expect(new ServiceError("FORBIDDEN", "backend").isAuthoritative).toBe(true);
  });

  it("turns a ServiceError into a failed result with the catalogue message and details", () => {
    const r = toFailure(new ServiceError("AMOUNT_EXCEEDS_OUTSTANDING", "mock", { details: { outstanding: 50_000 } }), "mock");
    expect(r).toEqual({
      ok: false,
      code: "AMOUNT_EXCEEDS_OUTSTANDING",
      message: MH_ERRORS.AMOUNT_EXCEEDS_OUTSTANDING.message,
      details: { outstanding: 50_000 },
      origin: "mock",
    });
  });

  it("hides unknown errors behind UNAVAILABLE", async () => {
    const r = await toActionResult(() => Promise.reject(new Error("socket hang up")), "backend");
    expect(r).toMatchObject({ ok: false, code: "UNAVAILABLE", origin: "backend" });
    expect(JSON.stringify(r)).not.toContain("socket");
  });

  it("wraps success", async () => {
    expect(await toActionResult(async () => 7, "mock")).toEqual({ ok: true, data: 7 });
  });

  it("maps Zod issues to per-field messages", () => {
    const parsed = z.object({ a: z.string().min(2, { error: "Too short" }), b: z.object({ c: z.number() }) }).safeParse({ a: "x", b: { c: "1" } });
    if (parsed.success) throw new Error("expected failure");
    expect(fieldErrorsFrom(parsed.error)).toEqual({ a: "Too short", "b.c": expect.any(String) });
    const err = validationError(parsed.error, "mock");
    expect(err.code).toBe("VALIDATION");
    expect(toFailure(err, "mock")).toMatchObject({ code: "VALIDATION", fieldErrors: { a: "Too short" } });
  });
});
