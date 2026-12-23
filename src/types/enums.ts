// Enumerations from DATABASE-SCHEMA §2 (Postgres enums in Phase 1B), plus the derived statuses
// and controlled lists the schema defines as text checks. Each is a readonly tuple so Zod
// (`z.enum(x)`) and TypeScript (`(typeof x)[number]`) share one source.
// tests/unit/contracts/enums.test.ts compares these with a copy of the spec.

export const appRoles = ["owner", "receptionist", "trainer"] as const;
export type AppRole = (typeof appRoles)[number];

/** The sign-in screen used: each role signs in on its own screen (C-84). */
export const portals = ["member", "trainer", "admin"] as const;
export type Portal = (typeof portals)[number];

export const memberStatuses = ["active", "inactive"] as const;
export type MemberStatus = (typeof memberStatuses)[number];

export const inviteStatuses = ["not_invited", "invited", "accepted"] as const;
export type InviteStatus = (typeof inviteStatuses)[number];

export const durationUnits = ["month", "day"] as const;
export type DurationUnit = (typeof durationUnits)[number];

export const discountKinds = ["percent", "amount"] as const;
export type DiscountKind = (typeof discountKinds)[number];

export const adjustmentKinds = ["freeze", "freeze_end_early", "extension", "shift", "cancel", "plan_change"] as const;
export type AdjustmentKind = (typeof adjustmentKinds)[number];

export const paymentKinds = ["payment", "refund", "reversal", "waiver"] as const;
export type PaymentKind = (typeof paymentKinds)[number];

export const paymentMethods = ["cash", "upi", "bank_transfer", "other"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const scanMethods = ["qr", "manual_search"] as const;
export type ScanMethod = (typeof scanMethods)[number];

export const scanResults = [
  "checked_in",
  "already_inside",
  "checked_out",
  "duplicate_ignored",
  "invalid_qr",
  "qr_revoked",
  "member_inactive",
  "no_membership",
  "membership_upcoming",
  "membership_expired",
  "membership_frozen",
  "outside_hours",
  "gym_closed",
  "forbidden",
] as const;
export type ScanResult = (typeof scanResults)[number];

export const checkinSources = ["qr", "manual_search", "correction"] as const;
export type CheckinSource = (typeof checkinSources)[number];

export const checkoutSources = ["scanner_staff", "manual_staff", "system_auto", "correction"] as const;
export type CheckoutSource = (typeof checkoutSources)[number];

export const sessionStatuses = ["open", "completed", "auto_closed", "voided"] as const;
export type SessionStatus = (typeof sessionStatuses)[number];

export const attendanceAdjustmentKinds = ["add_session", "edit_times", "close", "void"] as const;
export type AttendanceAdjustmentKind = (typeof attendanceAdjustmentKinds)[number];

export const difficulties = ["beginner", "intermediate", "advanced"] as const;
export type Difficulty = (typeof difficulties)[number];

export const workoutStatuses = ["in_progress", "completed", "abandoned"] as const;
export type WorkoutStatus = (typeof workoutStatuses)[number];

export const prKinds = ["heaviest_weight", "best_e1rm"] as const;
export type PrKind = (typeof prKinds)[number];

export const leadSources = ["website", "walk_in", "phone", "whatsapp", "referral", "social", "other"] as const;
export type LeadSource = (typeof leadSources)[number];

export const leadTypes = ["enquiry", "free_trial"] as const;
export type LeadType = (typeof leadTypes)[number];

export const leadStatuses = ["new", "contacted", "trial_scheduled", "trial_done", "converted", "lost"] as const;
export type LeadStatus = (typeof leadStatuses)[number];

export const audiences = ["all_members", "staff", "everyone"] as const;
export type Audience = (typeof audiences)[number];

export const outboxStatuses = ["queued", "sending", "sent", "failed"] as const;
export type OutboxStatus = (typeof outboxStatuses)[number];

// Derived values (computed by SQL functions/views, not stored).

/** `membership_status()` (DATABASE-SCHEMA §5), listed in its evaluation order. */
export const membershipStatuses = ["cancelled", "upcoming", "frozen", "active", "grace", "expired"] as const;
export type MembershipStatus = (typeof membershipStatuses)[number];
/** Statuses that admit a member (BR-8). */
export const admittingStatuses = ["active", "grace"] as const satisfies readonly MembershipStatus[];

/** `membership_balances.payment_status` (DATABASE-SCHEMA §6). */
export const paymentStatuses = ["paid", "partial", "unpaid", "overpaid"] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

// Controlled lists stored as text with a check constraint.

export const genders = ["female", "male", "non_binary", "prefer_not_to_say"] as const;
export type Gender = (typeof genders)[number];

export const equipmentTypes = [
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable",
  "machine",
  "smith_machine",
  "bodyweight",
  "band",
  "bench",
  "pull_up_bar",
  "ez_bar",
  "trap_bar",
  "medicine_ball",
  "other",
] as const;
export type Equipment = (typeof equipmentTypes)[number];

export const exerciseMechanics = ["compound", "isolation"] as const;
export type ExerciseMechanics = (typeof exerciseMechanics)[number];

export const trackingTypes = ["weight_reps", "reps_only", "time", "distance_time"] as const;
export type TrackingType = (typeof trackingTypes)[number];

export const bodyMetricUnits = ["kg", "cm", "%"] as const;
export type BodyMetricUnit = (typeof bodyMetricUnits)[number];

export const leadActivityKinds = ["note", "call", "status_change", "email"] as const;
export type LeadActivityKind = (typeof leadActivityKinds)[number];

/** Website lead form "preferred time" (LEADS-AND-ENQUIRIES §3). */
export const preferredTimes = ["Morning", "Afternoon", "Evening"] as const;
export type PreferredTime = (typeof preferredTimes)[number];

export const reportGrains = ["day", "week", "month"] as const;
export type ReportGrain = (typeof reportGrains)[number];
