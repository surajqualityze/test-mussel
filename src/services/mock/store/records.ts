// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// What the browser demo stores. These are table-shaped rows, so they hold fields the contracts
// never hand out (staff notes, QR tokens, idempotency replies). Demo services (F2d) map them to
// the contract's domain types, applying the privacy rules there.

import type { Gym, GymSettings, HoursOverride, OpeningHours } from "@/types/domain/gym";
import type { Session, StaffRole } from "@/types/domain/identity";
import type { Lead, LeadActivity } from "@/types/domain/leads";
import type { Member, QrCredentialSummary } from "@/types/domain/members";
import type { Membership, MembershipAdjustment, MembershipPlan, PlanDiscount } from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { AttendanceAdjustment, AttendanceSession, DailyCredit, ScanEvent, ScannerDevice } from "@/types/domain/attendance";
import type { Exercise, MemberWorkoutPlan, WorkoutCategory, WorkoutSession, WorkoutTemplate } from "@/types/domain/workouts";
import type { AppRole } from "@/types/enums";
import type { IsoDate, IsoInstant, MemberId, QrToken, UserId } from "@/types/primitives";

export interface UserRecord {
  credential?: { revokedAt?: IsoInstant; salt: string; digest: string; issuedAt: IsoInstant; expiresAt: IsoInstant | null };
  accountEvents?: { at: IsoInstant; actor: UserId; action: string; reason?: string }[];
  onboarding?: Session["onboarding"];
  preferences?: { workouts: boolean; membership: boolean; announcements: boolean; achievements: boolean };
  deletionRequestedAt?: IsoInstant;
  requestDecisions?: { request: import("@/services/contracts/member-account").MembershipRequest; approve: boolean; reason: string; actor: UserId; at: IsoInstant }[];
  membershipRequests?: import("@/services/contracts/member-account").MembershipRequest[];
  feedback?: { category: string; message: string; rating: number | null; attachment: string | null; at: IsoInstant }[];
  deskOperations?: { kind: "export" | "checked"; record: string; at: IsoInstant }[];
  deskReads?: string[];
  deskMuted?: import("@/services/contracts/admin-activity").NoticeGroup[];
  notificationReads?: Record<string, IsoInstant>;
  demoPhone?: { pending: boolean; revision: number };
  seenAwards?: string[];
  monday?: import("@/types/primitives").WorkoutPlanDayId;
  schedule?: import("@/services/contracts/workouts").TrainingWeek;
  training?: import("@/services/contracts/training").TrainingRecord;
  trainer?: import("@/services/contracts/trainer").TrainerRecord;
  metrics?: import("@/types/domain/progress").BodyMetric[];
  metricHistory?: import("@/types/domain/progress").BodyMetric[];
  goals?: { changedOn: IsoDate; goal: number; at: IsoInstant }[];
  privacyConsentAt?: IsoInstant;
  id: UserId;
  email: string;
  fullName: string;
  staffRoles: AppRole[];
  memberId: MemberId | null;
}

export interface MemberRecord extends Member {
  staffNotes: string | null;
}

export interface QrCredentialRecord extends QrCredentialSummary {
  token: QrToken;
  createdBy: UserId | null;
  revokedBy: UserId | null;
}

/**
 * A workout as stored (C-65). `lastActivityAt` is when it was started or last had sets logged:
 * the "untouched" clock for WT-4's six-hour auto-abandon. Phase 1B derives it as
 * `greatest(started_at, max(set_logs.updated_at))` (WORKOUT-TRACKING §7); the contract's
 * `WorkoutSession` doesn't carry it.
 */
export interface WorkoutSessionRecord extends WorkoutSession {
  lastActivityAt: IsoInstant;
}

/** The first result of an idempotent command, replayed on retry. */
export interface IdempotencyRecord {
  key: string;
  command: string;
  /** Canonical JSON of the request, to tell a retry from a different request (C-52). */
  request: string;
  result: unknown;
  createdAt: IsoInstant;
}

export interface ExpenseBook {
  categories: import("@/types/domain/expenses").ExpenseCategory[];
  entries: import("@/types/domain/expenses").Expense[];
  edits: { before: import("@/types/domain/expenses").Expense; after: import("@/types/domain/expenses").Expense; actor: UserId; reason: string; at: IsoInstant }[];
}

export interface DemoData {
  coaching?: import("@/services/contracts/coaching").Coaching;
  expenseBook?: ExpenseBook;
  gym: Gym;
  settings: GymSettings;
  hours: OpeningHours[];
  overrides: HoursOverride[];
  /** Gap-free sequences per gym: `member`, `receipt:2026-27`, … (DATABASE-SCHEMA §3). */
  counters: Record<string, number>;
  users: UserRecord[];
  staff: StaffRole[];
  members: MemberRecord[];
  qrCredentials: QrCredentialRecord[];
  plans: MembershipPlan[];
  planDiscounts: PlanDiscount[];
  memberships: Membership[];
  membershipAdjustments: MembershipAdjustment[];
  payments: Payment[];
  scanEvents: ScanEvent[];
  sessions: AttendanceSession[];
  dailyCredits: DailyCredit[];
  attendanceAdjustments: AttendanceAdjustment[];
  scannerDevices: ScannerDevice[];
  leads: Lead[];
  leadActivities: LeadActivity[];
  /** Workouts (C-65, F4.2.2a). Templates and plans keep their rows nested, as the contract does. */
  workoutCategories: WorkoutCategory[];
  exercises: Exercise[];
  workoutTemplates: WorkoutTemplate[];
  workoutPlans: MemberWorkoutPlan[];
  workoutSessions: WorkoutSessionRecord[];
  idempotency: IdempotencyRecord[];
}

/** Every table key, for the envelope check. */
export const demoTables = [
  "hours",
  "overrides",
  "users",
  "staff",
  "members",
  "qrCredentials",
  "plans",
  "planDiscounts",
  "memberships",
  "membershipAdjustments",
  "payments",
  "scanEvents",
  "sessions",
  "dailyCredits",
  "attendanceAdjustments",
  "scannerDevices",
  "leads",
  "leadActivities",
  "workoutCategories",
  "exercises",
  "workoutTemplates",
  "workoutPlans",
  "workoutSessions",
  "idempotency",
] as const satisfies readonly (keyof DemoData)[];
