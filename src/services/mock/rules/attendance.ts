// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// The demo scanner controls no real door or entry.
//
// The scan state machine (QR-ATTENDANCE §3.1, BR-1…BR-13) as a pure decision: given what the
// store knows, it says which outcome to show and what to write. The order of checks is the
// spec's and must not change. A scan never checks anyone out (C-05); check-out is its own action.

import type { GymDayHours, HoursOverride, OpeningHours } from "@/types/domain/gym";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { MemberValidity, Membership, MembershipAdjustment } from "@/types/domain/memberships";
import type { CheckoutSource, ScanMethod, ScanResult } from "@/types/enums";
import type { IsoDate, IsoInstant, UserId } from "@/types/primitives";
import type { MemberRecord, QrCredentialRecord } from "../store/records";
import { autoCheckoutAt } from "./auto-checkout";
import { GYM_TZ, isBefore, isoWeekday, localParts, secondsBetween, timeToSeconds } from "./calendar";
import { fail, requireReason } from "./fail";
import { memberValidity } from "./membership-status";

/** The hours on a gym date: a holiday override takes precedence over weekday hours (BR-7). */
export function dayHours(date: IsoDate, weekly: readonly OpeningHours[], overrides: readonly HoursOverride[]): GymDayHours {
  const o = overrides.find((x) => x.date === date);
  if (o) return { ...o, source: "override" };
  const w = weekly.find((x) => x.weekday === isoWeekday(date));
  if (!w || w.isClosed) return { isClosed: true, date, source: "weekday", note: null };
  return { isClosed: false, opensAt: w.opensAt, closesAt: w.closesAt, date, source: "weekday", note: null };
}

/** BR-7, A-05, A-07: `opens_at − early minutes ≤ now < closes_at`, gym-local. */
export function checkInWindow(hours: GymDayHours, localSeconds: number, earlyMinutes: number): "open" | "gym_closed" | "outside_hours" {
  if (hours.isClosed) return "gym_closed";
  const from = timeToSeconds(hours.opensAt) - earlyMinutes * 60;
  return localSeconds >= from && localSeconds < timeToSeconds(hours.closesAt) ? "open" : "outside_hours";
}

/** BR-5, C-05, C-52: a duplicate iff less than the window has passed (60 s exactly is not). */
export const isDuplicate = (lastNonDuplicateAt: IsoInstant | null, now: IsoInstant, windowSeconds: number) =>
  lastNonDuplicateAt !== null && secondsBetween(lastNonDuplicateAt, now) < windowSeconds;

const VALIDITY_REJECTS: Partial<Record<MemberValidity["status"], ScanResult>> = {
  none: "no_membership",
  cancelled: "no_membership",
  upcoming: "membership_upcoming",
  frozen: "membership_frozen",
  expired: "membership_expired",
};

/** Results staff may override (BR-9): not invalid/revoked QR or inactive members. */
export const OVERRIDABLE: readonly ScanResult[] = ["gym_closed", "outside_hours", "no_membership", "membership_upcoming", "membership_frozen", "membership_expired"];

export interface ScanInput {
  now: IsoInstant;
  method: ScanMethod;
  /** QR scans: the credential the token matched, or null when unknown. Manual search: unused. */
  credential: QrCredentialRecord | null;
  member: MemberRecord | null;
  /** When this member's previous non-duplicate scan outcome happened. */
  lastNonDuplicateAt: IsoInstant | null;
  /** The member's open session, from any day (BR-2: at most one). */
  openSession: AttendanceSession | null;
  hours: { weekly: readonly OpeningHours[]; overrides: readonly HoursOverride[] };
  settings: { graceDays: number; checkinEarlyMinutes: number; duplicateScanSeconds: number };
  memberships: readonly Membership[];
  adjustments: readonly MembershipAdjustment[];
  /** `attendance.override`. UI emulation only. */
  canOverride: boolean;
  /**
   * Set when staff press Override on a red card (QR-ATTENDANCE §3.4). The override is the
   * explicit follow-up to that outcome, so it is not subject to the duplicate window.
   */
  overrideReason?: string | null;
  timeZone?: string;
}

export interface ScanDecision {
  result: ScanResult;
  gymDate: IsoDate;
  /** A stale open session from an earlier day, closed before continuing (§3.1), with its close time. */
  closeStale: { session: AttendanceSession; checkOutAt: IsoInstant } | null;
  validity: MemberValidity | null;
  /** True when a new session must be created (only for `checked_in`). */
  admit: boolean;
  admittedByOverride: boolean;
  /** Whether the Override button shows for this outcome (BR-9). */
  canOverride: boolean;
  /** Counts toward the duplicate window: everything except `duplicate_ignored` (BR-5). */
  countsForDuplicateWindow: boolean;
}

export function decideScan(input: ScanInput): ScanDecision {
  const tz = input.timeZone ?? GYM_TZ;
  const local = localParts(input.now, tz);
  const base = { gymDate: local.date, closeStale: null, validity: null, admit: false, admittedByOverride: false, canOverride: false, countsForDuplicateWindow: true };
  const reject = (result: ScanResult, extra: Partial<ScanDecision> = {}): ScanDecision => ({ ...base, ...extra, result, canOverride: input.canOverride && OVERRIDABLE.includes(result) });

  // 1–3: credential and member (no override possible).
  if (input.method === "qr") {
    if (!input.credential) return reject("invalid_qr");
    if (!input.credential.isActive) return reject("qr_revoked");
  }
  if (!input.member) return reject("invalid_qr");
  if (input.member.status !== "active") return reject("member_inactive");

  const overriding = input.overrideReason !== undefined && input.overrideReason !== null;
  if (overriding) {
    if (!input.canOverride) return reject("forbidden");
    requireReason(input.overrideReason);
  }

  // 4: duplicate within the window of the previous non-duplicate outcome.
  if (!overriding && isDuplicate(input.lastNonDuplicateAt, input.now, input.settings.duplicateScanSeconds)) {
    return { ...reject("duplicate_ignored"), countsForDuplicateWindow: false };
  }

  // 5: a stale open session from an earlier gym day is auto-closed first, then the scan goes on.
  let closeStale: ScanDecision["closeStale"] = null;
  if (input.openSession && input.openSession.gymDate < local.date) {
    const stale = input.openSession;
    closeStale = { session: stale, checkOutAt: autoCheckoutAt(stale, dayHours(stale.gymDate, input.hours.weekly, input.hours.overrides), tz) };
  }
  // 6: already inside today → show the session; check-out is a separate, explicit action.
  if (input.openSession && input.openSession.gymDate === local.date) return reject("already_inside", { closeStale });

  const validity = memberValidity(input.memberships, input.adjustments, local.date, input.settings.graceDays);
  const window = checkInWindow(dayHours(local.date, input.hours.weekly, input.hours.overrides), local.seconds, input.settings.checkinEarlyMinutes);
  // 7–8: hours, then 9: validity on the gym date.
  const blocked: ScanResult | undefined = window !== "open" ? window : VALIDITY_REJECTS[validity.status];
  if (blocked && !overriding) return reject(blocked, { closeStale, validity });
  return { ...base, closeStale, validity, result: "checked_in", admit: true, admittedByOverride: Boolean(blocked) && overriding };
}

/** `attendance_check_out`: staff only, on an open session (BR-11). */
export function checkOut(session: AttendanceSession, at: IsoInstant, source: Exclude<CheckoutSource, "system_auto">, by: UserId | null): AttendanceSession {
  if (session.status !== "open") fail("SESSION_NOT_OPEN");
  if (isBefore(at, session.checkInAt)) fail("VALIDATION", { checkOutAt: at });
  return { ...session, checkOutAt: at, checkOutSource: source, checkedOutBy: by, status: "completed", durationSeconds: secondsBetween(session.checkInAt, at) };
}
