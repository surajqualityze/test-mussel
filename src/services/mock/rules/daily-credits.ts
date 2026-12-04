// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Daily attendance credits (BR-3, BR-4, BR-14, C-22): at most one per member per gym day, taken
// from the earliest non-voided session of that day. Every session stays in history.

import type { AttendanceSession, DailyCredit } from "@/types/domain/attendance";
import type { IsoDate, MemberId } from "@/types/primitives";

/** The credit a member's sessions earn on a gym day, or null when none remain. */
export function creditFor(sessions: readonly AttendanceSession[], memberId: MemberId, gymDate: IsoDate): DailyCredit | null {
  const first = sessions
    .filter((s) => s.memberId === memberId && s.gymDate === gymDate && s.status !== "voided")
    .sort((a, b) => Date.parse(a.checkInAt) - Date.parse(b.checkInAt))[0];
  return first ? { gymId: first.gymId, memberId, gymDate, firstSessionId: first.id, firstCheckInAt: first.checkInAt } : null;
}

/**
 * Recomputes one member-day after a check-in, void or correction: creates the credit, re-points
 * it to the earliest remaining session, or deletes it when no session remains.
 */
export function recomputeCredit(credits: readonly DailyCredit[], sessions: readonly AttendanceSession[], memberId: MemberId, gymDate: IsoDate) {
  const others = credits.filter((c) => !(c.memberId === memberId && c.gymDate === gymDate));
  const before = credits.find((c) => c.memberId === memberId && c.gymDate === gymDate) ?? null;
  const after = creditFor(sessions, memberId, gymDate);
  return { credits: after ? [...others, after] : others, created: before === null && after !== null, removed: before !== null && after === null };
}
