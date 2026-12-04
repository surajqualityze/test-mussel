// Shared building blocks for every service contract: Zod schemas for IDs, dates, money, phones,
// emails and reasons, and the paging/subscription types.
//
// One schema per command is reused at every validation boundary (FRONTEND-DATA-STRATEGY §3):
// the form (react-hook-form + zodResolver), the feature data layer, the demo service (second
// check) and the Phase 1B server action. That only works if parsing is IDEMPOTENT: parsing a
// parsed value gives the same value. So schemas normalise (trim, +91 phones, lower-case email)
// but never change units: money is integer paise everywhere; forms convert typed rupees with
// `parseRupees` (src/lib/money.ts) before validation.
//
// Rules that depend on "today" (no future payment dates, start ≤ today + 90…) are added by the
// `…SchemaFor(today)` factories in each contract; the base schemas are static.

import { z } from "zod";
import { addDays, isIsoDate } from "@/lib/iso-date";
import type { IsoDate } from "@/types/primitives";

// IDs -------------------------------------------------------------------------------------------

export const uuidOf = <B extends string>() => z.uuid({ error: "Invalid reference." }).brand<B>();

export const gymIdSchema = uuidOf<"GymId">();
export const userIdSchema = uuidOf<"UserId">();
export const memberIdSchema = uuidOf<"MemberId">();
export const planIdSchema = uuidOf<"PlanId">();
export const planDiscountIdSchema = uuidOf<"PlanDiscountId">();
export const membershipIdSchema = uuidOf<"MembershipId">();
export const membershipAdjustmentIdSchema = uuidOf<"MembershipAdjustmentId">();
export const paymentIdSchema = uuidOf<"PaymentId">();
export const attendanceSessionIdSchema = uuidOf<"AttendanceSessionId">();
export const scannerDeviceIdSchema = uuidOf<"ScannerDeviceId">();
export const leadIdSchema = uuidOf<"LeadId">();
export const expenseIdSchema = uuidOf<"ExpenseId">();
export const expenseCategoryIdSchema = uuidOf<"ExpenseCategoryId">();
export const exerciseIdSchema = uuidOf<"ExerciseId">();
export const workoutTemplateIdSchema = uuidOf<"WorkoutTemplateId">();
export const workoutPlanDayIdSchema = uuidOf<"WorkoutPlanDayId">();
export const workoutSessionIdSchema = uuidOf<"WorkoutSessionId">();
export const bodyMetricTypeIdSchema = uuidOf<"BodyMetricTypeId">();
export const announcementIdSchema = uuidOf<"AnnouncementId">();
export const notificationIdSchema = uuidOf<"NotificationId">();
/** Generated per form submission (`crypto.randomUUID()`), resent unchanged on retry. */
export const idempotencyKeySchema = uuidOf<"IdempotencyKey">();
export const clientIdSchema = uuidOf<"ClientId">();

export const gymSlugSchema = z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, { error: "Invalid gym." });

// Dates and times --------------------------------------------------------------------------------

export const isoDateSchema = z.string().refine(isIsoDate, { error: "Enter a valid date." }).brand<"IsoDate">();
export const isoInstantSchema = z.iso.datetime({ offset: true, error: "Enter a valid date and time." }).brand<"IsoInstant">();
/** `HH:MM`, 24-hour, in 15-minute steps (GYM-SETTINGS §3). */
export const localTimeSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/, { error: "Choose a time in 15-minute steps." })
  .brand<"LocalTime">();

/** ISO dates compare correctly as strings. */
export const onOrBefore = (a: IsoDate, b: IsoDate) => a <= b;
export const daysFrom = addDays;

// Money -----------------------------------------------------------------------------------------

/** Integer paise above 0 and at most `maxRupees` (OFFLINE-PAYMENTS §8: ≤ ₹10,00,000). */
export const paiseSchema = (maxRupees: number) =>
  z
    .number({ error: "Enter an amount." })
    .int({ error: "Amounts are whole paise." })
    .positive({ error: "Amount must be more than ₹0." })
    .max(maxRupees * 100, { error: `Amount can't be more than ₹${maxRupees.toLocaleString("en-IN")}.` })
    .brand<"Paise">();

/** Paise that may be 0 (list prices, discounts). */
export const paiseOrZeroSchema = (maxRupees: number) =>
  z.number().int().min(0).max(maxRupees * 100).brand<"Paise">();

// People ----------------------------------------------------------------------------------------

const PHONE_SEPARATORS = /[\s\-().]/g;
const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;

/**
 * Member phones (MEMBER-MANAGEMENT §8): Indian mobiles normalised to `+91XXXXXXXXXX`
 * (accepts 10 digits, a leading 0, 91… or +91…); other countries as `+` and 8–15 digits.
 */
export function normalisePhone(raw: string): string | null {
  const s = raw.replace(PHONE_SEPARATORS, "");
  if (/^[6-9]\d{9}$/.test(s)) return `+91${s}`;
  if (/^0[6-9]\d{9}$/.test(s)) return `+91${s.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(s)) return `+${s}`;
  if (s.startsWith("+91")) return INDIAN_MOBILE.test(s) ? s : null;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}

export const phoneSchema = z
  .string({ error: "Enter a mobile number." })
  .transform((raw, ctx) => {
    const phone = normalisePhone(raw);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter a valid mobile number." });
      return z.NEVER;
    }
    return phone;
  })
  .brand<"PhoneE164">();

/** Website leads (LEADS-AND-ENQUIRIES §8): Indian mobiles only, optional +91, stored as +91…. */
export const indianMobileSchema = z
  .string({ error: "Enter a mobile number." })
  .transform((raw, ctx) => {
    const s = raw.replace(PHONE_SEPARATORS, "").replace(/^\+91/, "");
    if (!/^[6-9]\d{9}$/.test(s)) {
      ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number." });
      return z.NEVER;
    }
    return `+91${s}`;
  })
  .brand<"PhoneE164">();

export const optionalPhoneSchema = z
  .union([z.literal(""), z.null(), z.undefined(), phoneSchema])
  .optional()
  .transform((v) => (v ? v : null));

/** RFC-valid, ≤ 254 characters (AUTHENTICATION §8), compared case-insensitively. */
export const emailSchema = z
  .string({ error: "Enter an email address." })
  .trim()
  .toLowerCase()
  .max(254, { error: "Email is too long." })
  .pipe(z.email({ error: "Enter a valid email address." }));

export const optionalEmailSchema = z
  .union([z.literal(""), z.null(), z.undefined(), emailSchema])
  .optional()
  .transform((v) => (v ? v : null));

// Text ------------------------------------------------------------------------------------------

/** Trimmed text with length limits. */
export const textSchema = (min: number, max: number, label = "This") =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, { error: min <= 1 ? `${label} is required.` : `${label} needs at least ${min} characters.` })
    .max(max, { error: `${label} can be at most ${max} characters.` });

/** Optional trimmed text; empty becomes null. */
export const optionalTextSchema = (max: number, label = "This") =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} can be at most ${max} characters.` })
    .nullish()
    .transform((v) => (v ? v : null));

/** Reasons recorded in the audit trail. 5–300 unless the spec says otherwise. */
export const reasonSchema = (min = 5, max = 300) => textSchema(min, max, "Reason");

export const httpsUrlSchema = z
  .url({ protocol: /^https$/, error: "Enter a full https:// link." })
  .max(500);
export const optionalHttpsUrlSchema = z
  .union([z.literal(""), z.null(), z.undefined(), httpsUrlSchema])
  .optional()
  .transform((v) => (v ? v : null));

// Paging and subscriptions ----------------------------------------------------------------------

export const pageRequestSchema = z.object({
  cursor: z.string().nullish().transform((v) => v ?? null),
  limit: z.number().int().min(1).max(100).default(25),
});
export type PageRequest = z.input<typeof pageRequestSchema>;

export interface Page<T> {
  items: T[];
  /** Opaque; null when there are no more items. */
  nextCursor: string | null;
}

export const dateRangeSchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine((r) => r.from <= r.to, { error: "The end date must be on or after the start date.", path: ["to"] });
export type DateRange = z.output<typeof dateRangeSchema>;

export type Unsubscribe = () => void;
