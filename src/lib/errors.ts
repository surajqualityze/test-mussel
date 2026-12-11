// The error catalogue (APPLICATION-ARCHITECTURE §6, FRONTEND-DATA-STRATEGY §3): one table mapping
// every `MH:<CODE>` to a user message, used identically in Phase 1A (mock) and Phase 1B (Supabase).
//
// Two separate facts are recorded so nobody mistakes a demo check for a real control:
// - `enforcedBy` (per code) says where the rule is ENFORCED once the backend exists (Phase 1B):
//     "database" – an RPC raises it inside Postgres (the authoritative check);
//     "auth"     – Supabase Auth raises it;
//     "server"   – the Next.js server layer raises it (validation, rate limits, outages).
// - `origin` (per error instance) says who actually RAISED this error:
//     "mock"     – the Phase 1A browser emulation. UX only: it protects nothing, and its rules
//                  are not production security or authoritative financial records;
//     "backend"  – the real backend (Phase 1B onward).
// Scan rejections are not errors: they are `ScanOutcome.result` values.

export type ErrorModule = "general" | "auth" | "members" | "memberships" | "payments" | "attendance" | "workouts";
export type EnforcedBy = "database" | "auth" | "server";
export type ErrorOrigin = "mock" | "backend";

interface CatalogueEntry {
  module: ErrorModule;
  enforcedBy: EnforcedBy;
  message: string;
}

export const MH_ERRORS = {
  // General
  VALIDATION: { module: "general", enforcedBy: "server", message: "Some details need fixing. Check the highlighted fields." },
  FORBIDDEN: { module: "general", enforcedBy: "database", message: "Your account doesn't have permission to do this." },
  NOT_FOUND: { module: "general", enforcedBy: "database", message: "We couldn't find that. It may have been removed." },
  UNAUTHENTICATED: { module: "general", enforcedBy: "auth", message: "Please sign in to continue." },
  RATE_LIMITED: { module: "general", enforcedBy: "server", message: "Too many attempts. Please wait a minute and try again." },
  UNAVAILABLE: { module: "general", enforcedBy: "server", message: "Couldn't reach the server. Check your connection and try again." },
  REASON_REQUIRED: { module: "general", enforcedBy: "database", message: "Add a reason for this change." },
  IDEMPOTENCY_KEY_REUSED: {
    module: "general",
    enforcedBy: "database",
    message: "This request was already sent with different details. Refresh and try again.",
  },

  // Sign-in (AUTHENTICATION §3: never reveal whether an email exists)
  INVALID_CREDENTIALS: { module: "auth", enforcedBy: "auth", message: "Email or password is incorrect." },
  INVITE_EXPIRED: { module: "auth", enforcedBy: "auth", message: "This invite has expired. Ask reception to resend it." },

  // Members and QR
  DUPLICATE_EMAIL: { module: "members", enforcedBy: "database", message: "Another member already uses this email." },
  INVALID_PHONE: { module: "members", enforcedBy: "database", message: "Enter a valid mobile number." },
  FORBIDDEN_FIELD: { module: "members", enforcedBy: "database", message: "You can't change this field." },
  HAS_OPEN_SESSION: { module: "members", enforcedBy: "database", message: "This member is checked in. Check them out first." },
  NOT_A_MEMBER: { module: "members", enforcedBy: "database", message: "This account isn't a member of this gym." },
  MEMBER_INACTIVE: { module: "members", enforcedBy: "database", message: "This member is inactive. Reactivate them first." },

  // Memberships (MEMBERSHIPS §9)
  MEMBERSHIP_OVERLAP: {
    module: "memberships",
    enforcedBy: "database",
    message: "This member already has a membership covering those dates. Renew instead.",
  },
  PLAN_INACTIVE: { module: "memberships", enforcedBy: "database", message: "This plan is no longer sold." },
  PRICE_NOT_SET: { module: "memberships", enforcedBy: "database", message: "Set a price for this plan before selling it." },
  DISCOUNT_FORBIDDEN: { module: "memberships", enforcedBy: "database", message: "Only the owner can give a custom discount." },
  START_DATE_BACKDATED: {
    module: "memberships",
    enforcedBy: "database",
    message: "Only the owner can start a membership more than 7 days ago.",
  },
  FREEZE_LIMIT_EXCEEDED: { module: "memberships", enforcedBy: "database", message: "This freeze is longer than the plan allows." },
  FREEZE_OUTSIDE_TERM: { module: "memberships", enforcedBy: "database", message: "A freeze must fall within the membership's dates." },
  FREEZE_OVERLAP: { module: "memberships", enforcedBy: "database", message: "This freeze overlaps another freeze." },
  FREEZE_BACKDATED: { module: "memberships", enforcedBy: "database", message: "A freeze can't start in the past." },

  // Payments (OFFLINE-PAYMENTS §9)
  AMOUNT_EXCEEDS_OUTSTANDING: {
    module: "payments",
    enforcedBy: "database",
    message: "This is more than the outstanding amount. Owner approval is needed to accept more.",
  },
  PAID_ON_FUTURE: { module: "payments", enforcedBy: "database", message: "The payment date can't be in the future." },
  PAID_ON_BACKDATED: {
    module: "payments",
    enforcedBy: "database",
    message: "Only the owner can record a payment dated more than 7 days ago.",
  },
  REFERENCE_REQUIRED: { module: "payments", enforcedBy: "database", message: "Add the UPI or bank reference." },
  REFUND_EXCEEDS_NET_PAID: { module: "payments", enforcedBy: "database", message: "A refund can't be more than what was paid." },
  ALREADY_REVERSED: { module: "payments", enforcedBy: "database", message: "This payment has already been reversed." },
  NOT_REVERSIBLE: { module: "payments", enforcedBy: "database", message: "This entry can't be reversed." },
  WAIVER_EXCEEDS_OUTSTANDING: { module: "payments", enforcedBy: "database", message: "A waiver can't be more than the outstanding amount." },

  // Attendance
  SESSION_NOT_OPEN: { module: "attendance", enforcedBy: "database", message: "This visit is already closed." },
  INVALID_QR: { module: "attendance", enforcedBy: "database", message: "This isn't a valid MuscleHub member QR." },
  QR_REVOKED: { module: "attendance", enforcedBy: "database", message: "This QR was replaced. Ask the member to open the latest QR." },

  // Workouts (WORKOUT-TRACKING §5, §9; added with F4.2.2a, C-65)
  WORKOUT_IN_PROGRESS: { module: "workouts", enforcedBy: "database", message: "You already have a workout in progress. Resume, finish or abandon it first." },
  WORKOUT_NOT_FOUND: { module: "workouts", enforcedBy: "database", message: "We couldn't find that workout. It may have been removed." },
  WORKOUT_NOT_IN_PROGRESS: { module: "workouts", enforcedBy: "database", message: "This workout has already ended." },
} as const satisfies Record<string, CatalogueEntry>;

export type MhErrorCode = keyof typeof MH_ERRORS;

export const mhErrorCodes = Object.keys(MH_ERRORS) as MhErrorCode[];

export const isMhErrorCode = (value: string): value is MhErrorCode => Object.hasOwn(MH_ERRORS, value);

export const errorMessage = (code: MhErrorCode): string => MH_ERRORS[code].message;

/**
 * A failed service call. Field errors carry per-field messages (VALIDATION); `details` carries
 * values a screen may show (e.g. `{ outstanding: 50000 }` paise, `{ freezeDaysLeft: 3 }`).
 */
export class ServiceError extends Error {
  override readonly name = "ServiceError";
  constructor(
    readonly code: MhErrorCode,
    readonly origin: ErrorOrigin,
    readonly options: { fieldErrors?: Record<string, string>; details?: Record<string, unknown>; cause?: unknown } = {},
  ) {
    super(`MH:${code}`, { cause: options.cause });
  }
  get fieldErrors() {
    return this.options.fieldErrors;
  }
  get details() {
    return this.options.details;
  }
  /** True only for errors the real backend raised; mock errors are UX emulation (see top). */
  get isAuthoritative(): boolean {
    return this.origin === "backend";
  }
}

const MH_PATTERN = /\bMH:([A-Z][A-Z0-9_]*)\b/;

/**
 * Reads an `MH:<CODE>` from a ServiceError, an Error/PostgREST error message, or a string.
 * Returns null when there's no known code, so callers fall back to a generic message instead of
 * showing raw database text.
 */
export function parseMhError(raw: unknown): MhErrorCode | null {
  if (raw instanceof ServiceError) return raw.code;
  const text =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "message" in raw && typeof raw.message === "string"
        ? raw.message
        : null;
  const code = text?.match(MH_PATTERN)?.[1];
  return code && isMhErrorCode(code) ? code : null;
}
