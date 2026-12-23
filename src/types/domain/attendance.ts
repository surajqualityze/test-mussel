// QR attendance (DATABASE-SCHEMA §7, QR-ATTENDANCE, API-ARCHITECTURE §1 ScanOutcome).
// Scan results are outcomes, not errors: a rejected scan returns a `ScanOutcome` with a reject
// result. In Phase 1A the state machine is emulated in the browser for the UI only; it controls
// no real door or entry (FRONTEND-DATA-STRATEGY §6).

import type { AttendanceAdjustmentKind, CheckinSource, CheckoutSource, MembershipStatus, ScanMethod, ScanResult, SessionStatus } from "@/types/enums";
import type {
  AttendanceAdjustmentId,
  AttendanceSessionId,
  GymId,
  IsoDate,
  IsoInstant,
  MemberCode,
  MemberId,
  Paise,
  QrCredentialId,
  ScanEventId,
  ScannerDeviceId,
  UserId,
} from "@/types/primitives";

export interface AttendanceSession {
  id: AttendanceSessionId;
  gymId: GymId;
  memberId: MemberId;
  /** Gym-local date of check-in (BR-1). */
  gymDate: IsoDate;
  checkInAt: IsoInstant;
  checkInSource: CheckinSource;
  checkedInBy: UserId | null;
  admittedByOverride: boolean;
  overrideReason: string | null;
  checkOutAt: IsoInstant | null;
  checkOutSource: CheckoutSource | null;
  /** Null for `system_auto`. */
  checkedOutBy: UserId | null;
  /** Wall-clock time the auto-checkout job ran (A-06). */
  autoClosedAt: IsoInstant | null;
  status: SessionStatus;
  durationSeconds: number | null;
  voidReason: string | null;
}

/** Append-only log of every scan and manual check-in attempt. Never carries the QR token. */
export interface ScanEvent {
  id: ScanEventId;
  gymId: GymId;
  scannedAt: IsoInstant;
  actorUserId: UserId;
  deviceId: ScannerDeviceId | null;
  method: ScanMethod;
  credentialId: QrCredentialId | null;
  memberId: MemberId | null;
  result: ScanResult;
  sessionId: AttendanceSessionId | null;
  overrideReason: string | null;
}

/** One attendance credit per member per gym day (C-22). */
export interface DailyCredit {
  gymId: GymId;
  memberId: MemberId;
  gymDate: IsoDate;
  firstSessionId: AttendanceSessionId;
  firstCheckInAt: IsoInstant;
}

export interface AttendanceAdjustment {
  id: AttendanceAdjustmentId;
  sessionId: AttendanceSessionId;
  kind: AttendanceAdjustmentKind;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string;
  actorUserId: UserId;
  createdAt: IsoInstant;
}

export interface ScannerDevice {
  id: ScannerDeviceId;
  gymId: GymId;
  name: string;
  isActive: boolean;
  lastSeenAt: IsoInstant | null;
}

/** The identity shown on a scan card: no phone, email or QR token. */
export interface ScanMember {
  id: MemberId;
  code: MemberCode;
  name: string;
  /** Signed, short-lived URL. */
  photoUrl: string | null;
}

/** API-ARCHITECTURE §1. Fields not relevant to the result are null. */
export interface ScanOutcome {
  result: ScanResult;
  member: ScanMember | null;
  membership: {
    planName: string;
    status: MembershipStatus;
    effectiveEndDate: IsoDate;
    daysLeft: number;
    graceUntil: IsoDate | null;
    frozenUntil: IsoDate | null;
    startsOn: IsoDate | null;
  } | null;
  /** Only for callers with `payments.view_member` (C-08). Never blocks entry (BR-13). */
  paymentWarning: { outstanding: Paise } | null;
  session: { id: AttendanceSessionId; checkInAt: IsoInstant; durationSeconds: number | null } | null;
  creditCreated: boolean;
  /** False for invalid/revoked QR and inactive members (BR-9), or without `attendance.override`. */
  canOverride: boolean;
  scanEventId: ScanEventId;
}

/** A row on the live "Currently inside" list. */
export interface InsideNow {
  session: AttendanceSession;
  member: ScanMember;
}

/** One line of "Recent scans". `member` is null when the code matched nobody. */
export interface RecentScan {
  at: IsoInstant;
  result: ScanResult;
  member: ScanMember | null;
  overridden: boolean;
}

export interface LiveAttendanceEvent {
  type: "checked_in" | "checked_out" | "auto_closed" | "corrected";
  session: AttendanceSession;
}

export interface SessionListRow {
  session: AttendanceSession;
  member: ScanMember;
}
