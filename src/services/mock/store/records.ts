// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// What the browser demo stores. These are table-shaped rows, so they hold fields the contracts
// never hand out (staff notes, QR tokens, idempotency replies). Demo services (F2d) map them to
// the contract's domain types, applying the privacy rules there.

import type { Gym, GymSettings, HoursOverride, OpeningHours } from "@/types/domain/gym";
import type { StaffRole } from "@/types/domain/identity";
import type { Lead, LeadActivity } from "@/types/domain/leads";
import type { Member, QrCredentialSummary } from "@/types/domain/members";
import type { Membership, MembershipAdjustment, MembershipPlan, PlanDiscount } from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { AttendanceAdjustment, AttendanceSession, DailyCredit, ScanEvent, ScannerDevice } from "@/types/domain/attendance";
import type { AppRole } from "@/types/enums";
import type { IsoInstant, MemberId, QrToken, UserId } from "@/types/primitives";

export interface UserRecord {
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

/** The first result of an idempotent command, replayed on retry. */
export interface IdempotencyRecord {
  key: string;
  command: string;
  /** Canonical JSON of the request, to tell a retry from a different request (C-52). */
  request: string;
  result: unknown;
  createdAt: IsoInstant;
}

export interface DemoData {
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
  "idempotency",
] as const satisfies readonly (keyof DemoData)[];
