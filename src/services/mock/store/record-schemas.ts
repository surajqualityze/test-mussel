import { noticeGroups } from "@/services/contracts/admin-activity";
import { coachingSchema } from "@/services/contracts/coaching";
import { trainingRecord } from "@/services/contracts/training";
import { trainerRecord } from "@/services/contracts/trainer";
import { membershipRequestSchema } from "@/services/contracts/member-account";
// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B),
// where these are column types and check constraints.
//
// Strict schemas for every record the browser demo stores (C-57, F2e). They check what is saved,
// never repair it: no trimming, no normalising, no defaults, and no unknown keys. Used when saved
// data is loaded (E4) and before an import is accepted (E3). Their output types must equal the
// record types in `records.ts`; tests/unit/demo/record-schemas.test.ts enforces that.

import { z } from "zod";
import { isIsoDate } from "@/lib/iso-date";
import {
  adjustmentKinds,
  appRoles,
  attendanceAdjustmentKinds,
  difficulties,
  equipmentTypes,
  exerciseMechanics,
  checkinSources,
  checkoutSources,
  durationUnits,
  genders,
  inviteStatuses,
  leadActivityKinds,
  leadSources,
  leadStatuses,
  leadTypes,
  memberStatuses,
  paymentMethods,
  preferredTimes,
  scanMethods,
  scanResults,
  sessionStatuses,
  trackingTypes,
  workoutStatuses,
} from "@/types/enums";

// Primitives -------------------------------------------------------------------------------------

/** Any 8-4-4-4-12 hex id. The demo's own fixed ids are not all RFC 4122 version 4. */
const id = <B extends string>() => z.guid({ error: "must be an id" }).brand<B>();
const isoDate = z.string().refine(isIsoDate, { error: "must be a date (YYYY-MM-DD)" }).brand<"IsoDate">();
const isoInstant = z.iso.datetime({ offset: true, error: "must be a date and time (ISO 8601)" }).brand<"IsoInstant">();
const localTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, { error: "must be a time (HH:MM)" }).brand<"LocalTime">();
/** Stored phones are already normalised to E.164 (`+` and 8–15 digits); nothing is reformatted. */
const phone = z.string().regex(/^\+[1-9]\d{7,14}$/, { error: "must be a phone number in +country form" }).brand<"PhoneE164">();
/** Whole paise, never fractions; up to ₹10 crore (10^10 paise), far above any gym amount. */
const paise = z.number().int({ error: "must be whole paise" }).min(0, { error: "can't be negative" }).max(10_000_000_000, { error: "is far too large" }).brand<"Paise">();
const count = (max: number) => z.number().int({ error: "must be a whole number" }).min(0, { error: "can't be negative" }).max(max);
/** Free text as stored. The 2 MB file limit bounds the total; this stops one absurd field. */
const text = z.string().max(5_000, { error: "is too long" });
const nonEmpty = text.min(1, { error: "can't be empty" });
const email = z.email({ error: "must be an email address" }).max(254);

// Gym ------------------------------------------------------------------------------------------------

const gymAddress = z.strictObject({
  line1: text.nullable(),
  line2: text.nullable(),
  locality: text.nullable(),
  city: text.nullable(),
  state: text.nullable(),
  postalCode: z.string().regex(/^\d{6}$/, { error: "must be a 6-digit PIN code" }).nullable(),
  country: z.string().regex(/^[A-Z]{2}$/, { error: "must be a 2-letter country code" }),
});

export const gymSchema = z.strictObject({
  id: id<"GymId">(),
  slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/, { error: "must be a gym slug" }),
  name: nonEmpty,
  legalName: text.nullable(),
  timezone: nonEmpty,
  currency: z.string().regex(/^[A-Z]{3}$/, { error: "must be a 3-letter currency code" }),
  address: gymAddress,
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  phone: phone.nullable(),
  whatsapp: phone.nullable(),
  email: email.nullable(),
  googleBusinessUrl: z.url().nullable(),
  instagramUrl: z.url().nullable(),
  youtubeUrl: z.url().nullable(),
});

/** Ranges from GYM-SETTINGS §3 and the decisions cited in `GymSettings`. */
export const settingsSchema = z.strictObject({
  gymId: id<"GymId">(),
  graceDays: count(60),
  expiringSoonDays: count(60).min(1),
  renewalWindowDays: count(180).min(1),
  checkinEarlyMinutes: count(120),
  duplicateScanSeconds: count(600).min(10),
  receiptPrefix: nonEmpty.max(10),
  memberCodePrefix: nonEmpty.max(10),
  floorAreaSqm: z.number().min(0).nullable(),
  zonesCount: count(1_000).nullable(),
  showPublicMemberCount: z.boolean(),
  receiptFooter: text.nullable(),
  receiptShowLegalName: z.boolean(),
  receiptShowAddress: z.boolean(),
  scannerSoundsDefault: z.boolean(),
  featuredPlanId: id<"PlanId">().nullable(),
  updatedAt: isoInstant,
  updatedBy: id<"UserId">().nullable(),
});

const closed = z.strictObject({ isClosed: z.literal(true) });
const open = z.strictObject({ isClosed: z.literal(false), opensAt: localTime, closesAt: localTime });
const weekday = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7)]);

export const hoursSchema = z.discriminatedUnion("isClosed", [closed.extend({ weekday }), open.extend({ weekday })]);
export const overrideSchema = z.discriminatedUnion("isClosed", [
  closed.extend({ date: isoDate, note: text.nullable() }),
  open.extend({ date: isoDate, note: text.nullable() }),
]);

// People -----------------------------------------------------------------------------------------

const metricRecord = z.strictObject({
  id:id<"BodyMetricId">(), memberId:id<"MemberId">(), metricTypeId:id<"BodyMetricTypeId">(),
  value:z.number().positive(),measuredOn:isoDate,recordedBy:id<"UserId">(),note:text.nullable(),createdAt:isoInstant,
});

export const userSchema = z.strictObject({
  credential: z.strictObject({
    revokedAt: isoInstant.optional(),
    salt: z.string().regex(/^[a-f0-9]{32}$/),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
    issuedAt: isoInstant,
    expiresAt: isoInstant.nullable(),
  }).optional(),
  accountEvents: z.array(z.strictObject({ at: isoInstant, actor: id<"UserId">(), action: text, reason: text.optional() })).optional(),
  onboarding: z.enum(["password", "profile", "skipped", "saved", "welcome"]).optional(),
  preferences: z.strictObject({ workouts: z.boolean(), membership: z.boolean(), announcements: z.boolean(), achievements: z.boolean() }).optional(),
  deletionRequestedAt: isoInstant.optional(),
  requestDecisions: z.array(z.strictObject({ request: membershipRequestSchema, approve: z.boolean(), reason: nonEmpty, actor: id<"UserId">(), at: isoInstant })).optional(),
  membershipRequests: z.array(membershipRequestSchema).optional(),
  feedback: z.array(z.strictObject({ category: text, message: text, rating: z.number().int().min(1).max(5).nullable(), attachment: z.string().max(700000).regex(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/).nullable(), at: isoInstant })).optional(),
  deskOperations: z.array(z.strictObject({kind:z.enum(["export","checked"]),record:nonEmpty,at:isoInstant})).optional(),
  deskReads: z.array(nonEmpty).optional(),
  deskMuted: z.array(z.enum(noticeGroups)).optional(),
  notificationReads: z.record(z.guid(), isoInstant).optional(),
  demoPhone: z.strictObject({pending:z.boolean(),revision:z.number().int().nonnegative()}).optional(),
  seenAwards: z.array(z.guid()).max(6).optional(),
  monday: id<"WorkoutPlanDayId">().optional(),
  schedule: z.array(id<"WorkoutPlanDayId">().nullable()).length(7).optional(),
  training: trainingRecord.optional(),
  trainer: trainerRecord.optional(),
  metrics: z.array(metricRecord).optional(),
  metricHistory: z.array(metricRecord).optional(),
  goals: z.array(z.strictObject({ changedOn: isoDate, goal: z.number().int().min(1).max(7), at: isoInstant })).optional(),
  privacyConsentAt: isoInstant.optional(),
  id: id<"UserId">(),
  email,
  fullName: nonEmpty,
  staffRoles: z.array(z.enum(appRoles)),
  memberId: id<"MemberId">().nullable(),
});

export const staffSchema = z.strictObject({
  gymId: id<"GymId">(),
  userId: id<"UserId">(),
  role: z.enum(appRoles),
  isActive: z.boolean(),
});

export const memberSchema = z.strictObject({
  id: id<"MemberId">(),
  gymId: id<"GymId">(),
  memberCode: z.string().regex(/^[A-Z0-9]{1,10}-\d{5,}$/, { error: "must be a member code like MH-00001" }).brand<"MemberCode">(),
  userId: id<"UserId">().nullable(),
  inviteStatus: z.enum(inviteStatuses),
  fullName: nonEmpty,
  // Null only once anonymised (MM-7, C-54); checked with the other integrity rules.
  phone: phone.nullable(),
  email: email.nullable(),
  dateOfBirth: isoDate.nullable(),
  gender: z.enum(genders).nullable(),
  emergencyContact: z.strictObject({ relationship: text.nullable().optional(), name: text.nullable(), phone: phone.nullable() }),
  address: text.nullable(),
  photoPath: z.string().max(200000).nullable(),
  status: z.enum(memberStatuses),
  joinedOn: isoDate,
  leadId: id<"LeadId">().nullable(),
  healthConsentAt: isoInstant.nullable(),
  notificationPrefs: z.strictObject({ reminderEmail: z.boolean(), announcementEmail: z.boolean() }),
  isTest: z.boolean(),
  anonymizedAt: isoInstant.nullable(),
  createdBy: id<"UserId">().nullable(),
  createdAt: isoInstant,
  updatedAt: isoInstant,
  staffNotes: text.nullable(),
});

export const qrCredentialSchema = z.strictObject({
  id: id<"QrCredentialId">(),
  memberId: id<"MemberId">(),
  isActive: z.boolean(),
  createdAt: isoInstant,
  revokedAt: isoInstant.nullable(),
  revokeReason: text.nullable(),
  /** QR-ATTENDANCE: `mh1_` + 43 base64url characters. */
  token: z.string().regex(/^mh1_[A-Za-z0-9_-]{43}$/, { error: "must be a QR token (mh1_…)" }).brand<"QrToken">(),
  createdBy: id<"UserId">().nullable(),
  revokedBy: id<"UserId">().nullable(),
});

// Plans and memberships ------------------------------------------------------------------------

export const planSchema = z.strictObject({
  id: id<"PlanId">(),
  gymId: id<"GymId">(),
  name: nonEmpty,
  description: text.nullable(),
  durationUnit: z.enum(durationUnits),
  durationValue: count(3_650).min(1),
  price: paise.nullable(),
  maxFreezeDays: count(365),
  maxFreezeCount: count(100),
  isPublic: z.boolean(),
  isActive: z.boolean(),
  isPlaceholder: z.boolean(),
  highlight: z.boolean(),
  features: z.array(text),
  sortOrder: z.number().int(),
});

const discountBase = { id: id<"PlanDiscountId">(), planId: id<"PlanId">(), label: nonEmpty, isActive: z.boolean() };
export const planDiscountSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...discountBase, kind: z.literal("percent"), value: z.number().min(0).max(100) }),
  z.strictObject({ ...discountBase, kind: z.literal("amount"), value: paise }),
]);

const planSnapshot = z.strictObject({
  name: nonEmpty,
  durationUnit: z.enum(durationUnits),
  durationValue: count(3_650).min(1),
  price: paise,
  maxFreezeDays: count(365),
  maxFreezeCount: count(100),
});

const appliedDiscount = z.strictObject({
  kind: z.enum(["percent", "amount"]),
  value: z.number().min(0),
  presetId: id<"PlanDiscountId">().nullable(),
  reason: text.nullable(),
});

export const membershipSchema = z.strictObject({
  id: id<"MembershipId">(),
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  planId: id<"PlanId">(),
  planSnapshot,
  startDate: isoDate,
  endDate: isoDate,
  effectiveEndDate: isoDate,
  listPrice: paise,
  discount: appliedDiscount.nullable(),
  discountAmount: paise,
  finalPrice: paise,
  renewedFromId: id<"MembershipId">().nullable(),
  changedFromId: id<"MembershipId">().optional(),
  cancelledAt: isoInstant.nullable(),
  cancelledBy: id<"UserId">().nullable(),
  cancelReason: text.nullable(),
  soldBy: id<"UserId">(),
  createdAt: isoInstant,
});

export const membershipAdjustmentSchema = z.strictObject({
  id: id<"MembershipAdjustmentId">(),
  membershipId: id<"MembershipId">(),
  kind: z.enum(adjustmentKinds),
  freezeStart: isoDate.nullable(),
  freezeEnd: isoDate.nullable(),
  relatedAdjustmentId: id<"MembershipAdjustmentId">().nullable(),
  daysDelta: z.number().int({ error: "must be whole days" }),
  reason: text,
  createdBy: id<"UserId">(),
  createdAt: isoInstant,
});

// Payments ---------------------------------------------------------------------------------------

const paymentBase = {
  id: id<"PaymentId">(),
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  membershipId: id<"MembershipId">(),
  amount: paise,
  paidOn: isoDate,
  reference: text.nullable(),
  reason: text.nullable(),
  notes: text.nullable(),
  recordedBy: id<"UserId">(),
  createdAt: isoInstant,
  reversedByPaymentId: id<"PaymentId">().nullable(),
};
const receiptNumber = z.string().regex(/^[A-Z0-9]{1,10}\/\d{4}-\d{2}\/\d{5,}$/, { error: "must be a receipt number like RCP/2026-27/00001" }).brand<"ReceiptNumber">();

export const paymentSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...paymentBase, kind: z.enum(["payment", "refund"]), method: z.enum(paymentMethods), receiptNumber, reversesPaymentId: z.null() }),
  z.strictObject({ ...paymentBase, kind: z.literal("reversal"), method: z.null(), receiptNumber: z.null(), reversesPaymentId: id<"PaymentId">() }),
  z.strictObject({ ...paymentBase, kind: z.literal("waiver"), method: z.null(), receiptNumber: z.null(), reversesPaymentId: z.null() }),
]);

// Attendance -------------------------------------------------------------------------------------

export const scanEventSchema = z.strictObject({
  id: z.number().int().min(1).brand<"ScanEventId">(),
  gymId: id<"GymId">(),
  scannedAt: isoInstant,
  actorUserId: id<"UserId">(),
  deviceId: id<"ScannerDeviceId">().nullable(),
  method: z.enum(scanMethods),
  credentialId: id<"QrCredentialId">().nullable(),
  memberId: id<"MemberId">().nullable(),
  result: z.enum(scanResults),
  sessionId: id<"AttendanceSessionId">().nullable(),
  overrideReason: text.nullable(),
});

export const sessionSchema = z.strictObject({
  id: id<"AttendanceSessionId">(),
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  gymDate: isoDate,
  checkInAt: isoInstant,
  checkInSource: z.enum(checkinSources),
  checkedInBy: id<"UserId">().nullable(),
  admittedByOverride: z.boolean(),
  overrideReason: text.nullable(),
  checkOutAt: isoInstant.nullable(),
  checkOutSource: z.enum(checkoutSources).nullable(),
  checkedOutBy: id<"UserId">().nullable(),
  autoClosedAt: isoInstant.nullable(),
  status: z.enum(sessionStatuses),
  durationSeconds: count(7 * 24 * 60 * 60).nullable(),
  voidReason: text.nullable(),
});

export const dailyCreditSchema = z.strictObject({
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  gymDate: isoDate,
  firstSessionId: id<"AttendanceSessionId">(),
  firstCheckInAt: isoInstant,
});

export const attendanceAdjustmentSchema = z.strictObject({
  id: id<"AttendanceAdjustmentId">(),
  sessionId: id<"AttendanceSessionId">(),
  kind: z.enum(attendanceAdjustmentKinds),
  before: z.record(z.string(), z.unknown()).nullable(),
  after: z.record(z.string(), z.unknown()).nullable(),
  reason: nonEmpty,
  actorUserId: id<"UserId">(),
  createdAt: isoInstant,
});

export const scannerDeviceSchema = z.strictObject({
  id: id<"ScannerDeviceId">(),
  gymId: id<"GymId">(),
  name: nonEmpty,
  isActive: z.boolean(),
  lastSeenAt: isoInstant.nullable(),
});

// Leads ------------------------------------------------------------------------------------------

const utmValue = z.string().max(100);
export const leadSchema = z.strictObject({
  id: id<"LeadId">(),
  gymId: id<"GymId">(),
  fullName: nonEmpty,
  phone,
  email: email.nullable(),
  source: z.enum(leadSources),
  type: z.enum(leadTypes),
  interestedPlanId: id<"PlanId">().nullable(),
  preferredTime: z.enum(preferredTimes).nullable(),
  message: text.nullable(),
  status: z.enum(leadStatuses),
  followUpOn: isoDate.nullable(),
  assignedTo: id<"UserId">().nullable(),
  convertedMemberId: id<"MemberId">().nullable(),
  lostReason: text.nullable(),
  consentAt: isoInstant.nullable(),
  utm: z.strictObject({ source: utmValue.optional(), medium: utmValue.optional(), campaign: utmValue.optional(), term: utmValue.optional(), content: utmValue.optional() }).nullable(),
  createdAt: isoInstant,
  updatedAt: isoInstant,
});

export const leadActivitySchema = z.strictObject({
  id: id<"LeadActivityId">(),
  leadId: id<"LeadId">(),
  kind: z.enum(leadActivityKinds),
  body: text.nullable(),
  fromStatus: z.enum(leadStatuses).nullable(),
  toStatus: z.enum(leadStatuses).nullable(),
  actorUserId: id<"UserId">().nullable(),
  createdAt: isoInstant,
});

// Workouts (C-65, DATABASE-SCHEMA §8) ---------------------------------------------------------------

/** Ranges are the column checks (DATABASE-SCHEMA §8) and WORKOUT-TRACKING §8. */
const reps = count(200);
const restSeconds = count(600);

export const workoutCategorySchema = z.strictObject({
  id: id<"WorkoutCategoryId">(),
  gymId: id<"GymId">().nullable(),
  slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/, { error: "must be a slug" }),
  name: nonEmpty,
  description: text.nullable(),
  imagePath: text.nullable(),
  sortOrder: z.number().int(),
});

export const exerciseSchema = z.strictObject({
  id: id<"ExerciseId">(),
  gymId: id<"GymId">().nullable(),
  slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/, { error: "must be a slug" }),
  name: nonEmpty,
  categoryId: id<"WorkoutCategoryId">(),
  primaryMuscle: nonEmpty,
  secondaryMuscles: z.array(nonEmpty),
  equipment: z.array(z.enum(equipmentTypes)),
  difficulty: z.enum(difficulties),
  mechanics: z.enum(exerciseMechanics),
  imagePath: text.nullable(),
  videoUrl: z.url({ protocol: /^https$/, error: "must be an https link" }).nullable(),
  instructions: z.array(nonEmpty),
  defaultSets: count(20).min(1).nullable(),
  defaultRepsMin: reps.nullable(),
  defaultRepsMax: reps.nullable(),
  defaultRestSeconds: restSeconds.nullable(),
  breathing: text.nullable(),
  commonMistakes: z.array(nonEmpty),
  safetyNotes: z.array(nonEmpty),
  trackingType: z.enum(trackingTypes),
  isPublished: z.boolean(),
});

const templateExerciseSchema = z.strictObject({
  id: id<"TemplateExerciseId">(),
  exerciseId: id<"ExerciseId">(),
  position: count(1_000),
  targetSets: count(20).min(1),
  targetRepsMin: reps.nullable(),
  targetRepsMax: reps.nullable(),
  targetWeightKg: z.number().min(0).max(500).nullable(),
  targetSeconds: count(3 * 60 * 60).min(1).nullable(),
  restSeconds: restSeconds.nullable(),
  notes: text.nullable(),
});

export const workoutTemplateSchema = z.strictObject({
  id: id<"WorkoutTemplateId">(),
  gymId: id<"GymId">(),
  name: nonEmpty,
  description: text.nullable(),
  goal: text.nullable(),
  estMinutes: count(600).min(1).nullable(),
  createdBy: id<"UserId">().nullable(),
  ownerMemberId: id<"MemberId">().nullable(),
  isLibrary: z.boolean(),
  archivedAt: isoInstant.nullable(),
  exercises: z.array(templateExerciseSchema),
});

const planDaySchema = z.strictObject({
  id: id<"WorkoutPlanDayId">(),
  dayIndex: count(1_000),
  weekday: z.number().int().min(1).max(7).nullable(),
  label: nonEmpty,
  templateId: id<"WorkoutTemplateId">(),
});

export const workoutPlanSchema = z.strictObject({
  id: id<"WorkoutPlanId">(),
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  name: nonEmpty,
  assignedBy: id<"UserId">(),
  startsOn: isoDate,
  endsOn: isoDate.nullable(),
  isActive: z.boolean(),
  days: z.array(planDaySchema),
});

const setLogRecordSchema = z.strictObject({
  id: id<"SetLogId">(),
  clientId: id<"ClientId">(),
  setNumber: count(1_000).min(1),
  weightKg: z.number().min(0).max(500).nullable(),
  reps: reps.nullable(),
  durationSeconds: count(3 * 60 * 60).min(1).nullable(),
  distanceM: count(50_000).min(1).nullable(),
  rpe: z.number().min(1).max(10).nullable(),
  isWarmup: z.boolean(),
  completedAt: isoInstant.nullable(),
});

const exerciseLogSchema = z.strictObject({
  target: z.strictObject({count:count(50),reps:count(10800),weight:z.number().min(0).max(500),rest:count(3600)}).optional(),
  removed: z.boolean().optional(),
  id: id<"ExerciseLogId">(),
  clientId: id<"ClientId">(),
  exerciseId: id<"ExerciseId">(),
  position: count(1_000),
  notes: text.nullable(),
  sets: z.array(setLogRecordSchema),
});

export const workoutSessionSchema = z.strictObject({
  id: id<"WorkoutSessionId">(),
  clientId: id<"ClientId">(),
  gymId: id<"GymId">(),
  memberId: id<"MemberId">(),
  templateId: id<"WorkoutTemplateId">().nullable(),
  planDayId: id<"WorkoutPlanDayId">().nullable(),
  gymDate: isoDate,
  startedAt: isoInstant,
  completedAt: isoInstant.nullable(),
  status: z.enum(workoutStatuses),
  notes: text.nullable(),
  exercises: z.array(exerciseLogSchema),
  lastActivityAt: isoInstant,
});

// Idempotency ------------------------------------------------------------------------------------

export const idempotencySchema = z.strictObject({
  key: nonEmpty.max(200),
  command: nonEmpty.max(100),
  request: text.max(100_000),
  result: z.unknown(),
  createdAt: isoInstant,
});

// The whole dataset ------------------------------------------------------------------------------

/** `member`, and one receipt counter per financial year (`receipt:2026-27`). Nothing else. */
const counterKey = z.string().regex(/^(?:member|receipt:\d{4}-\d{2})$/, { error: "isn't a known counter" });

const expenseEntry = z.strictObject({
  id: id<"ExpenseId">(), gymId: id<"GymId">(), categoryId: id<"ExpenseCategoryId">(),
  amount: paise.refine(n => n > 0 && n <= 1_000_000_000), spentOn: isoDate, method: z.enum(paymentMethods),
  vendor: text.nullable(), reference: text.nullable(), notes: text.nullable(), attachmentPath: text.nullable(),
  recordedBy: id<"UserId">(), createdAt: isoInstant, updatedAt: isoInstant, voidedAt: isoInstant.nullable(),
  voidedBy: id<"UserId">().nullable(), voidReason: text.nullable(),
});

export const demoDataSchema = z.strictObject({
  coaching: coachingSchema.optional(),
  expenseBook: z.strictObject({
    categories: z.array(z.strictObject({ id: id<"ExpenseCategoryId">(), gymId: id<"GymId">(), name: nonEmpty, isActive: z.boolean() })),
    entries: z.array(expenseEntry),
    edits: z.array(z.strictObject({ before: expenseEntry, after: expenseEntry, actor: id<"UserId">(), reason: nonEmpty, at: isoInstant })),
  }).optional(),
  gym: gymSchema,
  settings: settingsSchema,
  hours: z.array(hoursSchema),
  overrides: z.array(overrideSchema),
  counters: z.record(counterKey, count(Number.MAX_SAFE_INTEGER)),
  users: z.array(userSchema),
  staff: z.array(staffSchema),
  members: z.array(memberSchema),
  qrCredentials: z.array(qrCredentialSchema),
  plans: z.array(planSchema),
  planDiscounts: z.array(planDiscountSchema),
  memberships: z.array(membershipSchema),
  membershipAdjustments: z.array(membershipAdjustmentSchema),
  payments: z.array(paymentSchema),
  scanEvents: z.array(scanEventSchema),
  sessions: z.array(sessionSchema),
  dailyCredits: z.array(dailyCreditSchema),
  attendanceAdjustments: z.array(attendanceAdjustmentSchema),
  scannerDevices: z.array(scannerDeviceSchema),
  leads: z.array(leadSchema),
  leadActivities: z.array(leadActivitySchema),
  workoutCategories: z.array(workoutCategorySchema),
  exercises: z.array(exerciseSchema),
  workoutTemplates: z.array(workoutTemplateSchema),
  workoutPlans: z.array(workoutPlanSchema),
  workoutSessions: z.array(workoutSessionSchema),
  idempotency: z.array(idempotencySchema),
});
