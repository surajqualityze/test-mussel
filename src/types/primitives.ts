// Primitive domain types (FRONTEND-DATA-STRATEGY §3, DATABASE-SCHEMA §0).
// Pure types: no runtime code, no React, no storage, no service implementation.
//
// IDs, dates and money are branded so a MemberId can't be passed where a PaymentId is expected,
// and a rupee float can't be passed where integer paise are expected. The brand is Zod's, so the
// shared schemas in src/services/contracts/common.ts produce exactly these types when they parse.

import type { $brand } from "zod";

export type Brand<T, B extends string> = T & $brand<B>;

// Identifiers: uuid strings, except the two bigint identity tables (DATABASE-SCHEMA §0).
export type GymId = Brand<string, "GymId">;
export type UserId = Brand<string, "UserId">;
export type MemberId = Brand<string, "MemberId">;
export type QrCredentialId = Brand<string, "QrCredentialId">;
export type PlanId = Brand<string, "PlanId">;
export type PlanDiscountId = Brand<string, "PlanDiscountId">;
export type MembershipId = Brand<string, "MembershipId">;
export type MembershipAdjustmentId = Brand<string, "MembershipAdjustmentId">;
export type PaymentId = Brand<string, "PaymentId">;
export type AttendanceSessionId = Brand<string, "AttendanceSessionId">;
export type AttendanceAdjustmentId = Brand<string, "AttendanceAdjustmentId">;
export type ScanEventId = Brand<number, "ScanEventId">;
export type ScannerDeviceId = Brand<string, "ScannerDeviceId">;
export type WorkoutCategoryId = Brand<string, "WorkoutCategoryId">;
export type ExerciseId = Brand<string, "ExerciseId">;
export type WorkoutTemplateId = Brand<string, "WorkoutTemplateId">;
export type TemplateExerciseId = Brand<string, "TemplateExerciseId">;
export type WorkoutPlanId = Brand<string, "WorkoutPlanId">;
export type WorkoutPlanDayId = Brand<string, "WorkoutPlanDayId">;
export type WorkoutSessionId = Brand<string, "WorkoutSessionId">;
export type ExerciseLogId = Brand<string, "ExerciseLogId">;
export type SetLogId = Brand<string, "SetLogId">;
export type PersonalRecordId = Brand<string, "PersonalRecordId">;
export type BodyMetricTypeId = Brand<string, "BodyMetricTypeId">;
export type BodyMetricId = Brand<string, "BodyMetricId">;
export type MemberAchievementId = Brand<string, "MemberAchievementId">;
export type LeadId = Brand<string, "LeadId">;
export type LeadActivityId = Brand<string, "LeadActivityId">;
export type ExpenseCategoryId = Brand<string, "ExpenseCategoryId">;
export type ExpenseId = Brand<string, "ExpenseId">;
export type AnnouncementId = Brand<string, "AnnouncementId">;
export type NotificationId = Brand<string, "NotificationId">;
export type OutboxEntryId = Brand<string, "OutboxEntryId">;
export type AuditEntryId = Brand<number, "AuditEntryId">;

/** Client-generated uuid per form submission; makes retries of money/attendance commands safe. */
export type IdempotencyKey = Brand<string, "IdempotencyKey">;
/** Client-generated uuid per offline-logged workout row (`client_id`). */
export type ClientId = Brand<string, "ClientId">;

/** Money: integer paise (₹1 = 100), INR, never a float [FRONTEND-DATA-STRATEGY §3]. */
export type Paise = Brand<number, "Paise">;

/** Business date in gym-local terms (Asia/Kolkata), `YYYY-MM-DD`. */
export type IsoDate = Brand<string, "IsoDate">;
/** Point in time, ISO 8601 with offset (stored as UTC). */
export type IsoInstant = Brand<string, "IsoInstant">;
/** Local wall-clock time `HH:MM` (15-minute steps in the settings UI). */
export type LocalTime = Brand<string, "LocalTime">;

/** `MH-00042`: prefix + zero-padded sequence (C-13). */
export type MemberCode = Brand<string, "MemberCode">;
/** `RCP/2026-27/00042`: prefix / financial year / sequence (PY-7, A-15). */
export type ReceiptNumber = Brand<string, "ReceiptNumber">;
/**
 * Member QR secret: `mh1_` + 43 base64url chars (256 bits). A bearer credential: it appears only
 * in `MyQr`/`StaffQr` (get_my_qr, staff_get_member_qr) and as scanner input, never in lists,
 * summaries, scan outcomes, audit payloads or realtime events (DATABASE-SCHEMA §4).
 */
export type QrToken = Brand<string, "QrToken">;
/** E.164 phone number, e.g. `+919000000001`. */
export type PhoneE164 = Brand<string, "PhoneE164">;

/** Omit that distributes over a union (plain `Omit` collapses discriminated unions). */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
