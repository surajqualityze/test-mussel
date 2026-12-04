// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Attendance corrections (QR-ATTENDANCE §3.6, BR-14, BR-15, A-11): edit times, close, void or
// add a missed session. Today's gym day: receptionist or owner; earlier days: owner only. No
// overlapping sessions for a member and nothing in the future. Credits are recomputed after.

import type { AttendanceAdjustment, AttendanceSession } from "@/types/domain/attendance";
import type { AttendanceAdjustmentKind } from "@/types/enums";
import type { AttendanceAdjustmentId, IsoDate, IsoInstant, UserId } from "@/types/primitives";
import { GYM_TZ, gymDate, isBefore, secondsBetween } from "./calendar";
import { fail, requireReason } from "./fail";

/** A-11: corrections to earlier gym days need the owner permission. */
export function checkCorrectionDay(sessionGymDate: IsoDate, today: IsoDate, can: { correctPastDays: boolean }) {
  if (sessionGymDate > today) fail("VALIDATION", { gymDate: sessionGymDate });
  if (sessionGymDate < today && !can.correctPastDays) fail("FORBIDDEN");
}

/** BR-15 for a proposed session time range (open sessions run until now). */
export function checkSessionTimes(
  others: readonly AttendanceSession[],
  candidate: { id: string | null; memberId: string; checkInAt: IsoInstant; checkOutAt: IsoInstant | null },
  now: IsoInstant,
) {
  if (isBefore(now, candidate.checkInAt) || (candidate.checkOutAt !== null && isBefore(now, candidate.checkOutAt))) fail("VALIDATION", { future: true });
  if (candidate.checkOutAt !== null && isBefore(candidate.checkOutAt, candidate.checkInAt)) fail("VALIDATION", { checkOutAt: candidate.checkOutAt });
  const end = candidate.checkOutAt ?? now;
  for (const s of others) {
    if (s.id === candidate.id || s.memberId !== candidate.memberId || s.status === "voided") continue;
    if (candidate.checkOutAt === null && s.status === "open") fail("VALIDATION", { overlapsSessionId: s.id, reason: "one open session" });
    const sEnd = s.checkOutAt ?? now;
    if (isBefore(candidate.checkInAt, sEnd) && isBefore(s.checkInAt, end)) fail("VALIDATION", { overlapsSessionId: s.id });
  }
}

export interface CorrectionInput {
  kind: AttendanceAdjustmentKind;
  /** The session as it is now; null for `add_session`. */
  before: AttendanceSession | null;
  /** The session as it will be; for `void`, the voided session. */
  after: AttendanceSession;
  all: readonly AttendanceSession[];
  reason: string;
  now: IsoInstant;
  today: IsoDate;
  actor: UserId;
  can: { correctPastDays: boolean };
  newId: () => string;
  timeZone?: string;
}

/** Validates a correction and returns the corrected session plus its before/after row. */
export function correctSession(input: CorrectionInput): { session: AttendanceSession; adjustment: AttendanceAdjustment } {
  const reason = requireReason(input.reason);
  const tz = input.timeZone ?? GYM_TZ;
  const day = gymDate(input.after.checkInAt, tz);
  checkCorrectionDay(input.before?.gymDate ?? day, input.today, input.can);
  checkCorrectionDay(day, input.today, input.can);
  let session: AttendanceSession = { ...input.after, gymDate: day };
  if (input.kind === "void") {
    session = { ...(input.before ?? input.after), status: "voided", voidReason: reason };
  } else {
    checkSessionTimes(input.all, { id: input.before?.id ?? null, memberId: session.memberId, checkInAt: session.checkInAt, checkOutAt: session.checkOutAt }, input.now);
    if (session.checkOutAt !== null) {
      const correctedOut = input.kind !== "add_session" && input.before?.checkOutAt !== session.checkOutAt;
      session = {
        ...session,
        status: session.checkOutSource === "system_auto" && !correctedOut ? "auto_closed" : "completed",
        checkOutSource: correctedOut || input.kind === "add_session" ? "correction" : session.checkOutSource,
        durationSeconds: secondsBetween(session.checkInAt, session.checkOutAt),
      };
    }
    if (input.kind === "add_session") session = { ...session, checkInSource: "correction" };
  }
  return {
    session,
    adjustment: {
      id: input.newId() as AttendanceAdjustmentId,
      sessionId: session.id,
      kind: input.kind,
      before: input.before ? { ...input.before } : null,
      after: { ...session },
      reason,
      actorUserId: input.actor,
      createdAt: input.now,
    },
  };
}
