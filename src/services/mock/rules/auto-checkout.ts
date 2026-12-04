// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// In Phase 1B `auto_checkout_due_sessions()` runs every 5 minutes (BACKGROUND-JOBS).
//
// Automatic checkout (BR-10, A-06, A-07, QR-ATTENDANCE §3.5): an open session closes at its gym
// day's closing time, or 23:59:59 on closed days and for check-ins at or after closing (after-
// hours overrides, or closing moved earlier). `auto_closed_at` records when the job ran.
// Idempotent: only open sessions change, so running it again changes nothing.

import type { AttendanceSession } from "@/types/domain/attendance";
import type { GymDayHours } from "@/types/domain/gym";
import type { IsoDate, IsoInstant } from "@/types/primitives";
import { GYM_TZ, isBefore, secondsBetween, zonedInstant } from "./calendar";

export const END_OF_DAY = "23:59:59";

/** When an open session of that gym day closes automatically. */
export function autoCheckoutAt(session: Pick<AttendanceSession, "gymDate" | "checkInAt">, hours: GymDayHours, timeZone = GYM_TZ): IsoInstant {
  const endOfDay = zonedInstant(session.gymDate, END_OF_DAY, timeZone);
  if (hours.isClosed) return endOfDay;
  const closing = zonedInstant(session.gymDate, hours.closesAt, timeZone);
  return isBefore(session.checkInAt, closing) ? closing : endOfDay;
}

/** Closes every open session whose close time has passed. Returns all sessions and the closed ids. */
export function runAutoCheckout(
  sessions: readonly AttendanceSession[],
  now: IsoInstant,
  hoursOn: (date: IsoDate) => GymDayHours,
  timeZone = GYM_TZ,
): { sessions: AttendanceSession[]; closed: AttendanceSession[] } {
  const closed: AttendanceSession[] = [];
  const next = sessions.map((s) => {
    if (s.status !== "open") return s;
    const at = autoCheckoutAt(s, hoursOn(s.gymDate), timeZone);
    if (isBefore(now, at)) return s;
    const done: AttendanceSession = {
      ...s,
      checkOutAt: at,
      checkOutSource: "system_auto",
      checkedOutBy: null,
      autoClosedAt: now,
      status: "auto_closed",
      durationSeconds: secondsBetween(s.checkInAt, at),
    };
    closed.push(done);
    return done;
  });
  return { sessions: next, closed };
}
