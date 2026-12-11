import { describe, expect, it } from "vitest";
import { calendarDays, membershipSummary, monthDates, openDaysSoFar, todayVisit, visitCount, weekDates } from "@/features/member/home-model";
import type { IsoDate, MemberId } from "@/types/primitives";
import { demo, gymId } from "../services/helpers";

// The exact Member Home figures for Meera (MH-00001) on the pinned demo clock, Fri 4 Dec 2026
// 10:30 IST (C-62 review). Worked out by hand from the seed, so a seed, rule or model change that
// moves them fails here instead of drifting silently:
// - Hours: Mon–Sat 06:00–22:00, Sunday closed, no overrides.
// - Meera's visits since 24 Nov: Tue 24 Nov, Thu 26 Nov, Tue 1 Dec (two sessions, one day).
// - This week (Mon 30 Nov–Sun 6 Dec): 1 visit (Tue) of 5 open days so far (Mon–Fri, today included).
// - December so far: 1 visit of 4 open days (Tue 1–Fri 4).
// - Gym streak (SA-1): today has no visit yet (doesn't break); Thu 3 Dec was open with no visit,
//   so the current streak is 0. Longest is 3: Sat 14 Nov, (Sun 15 closed), Mon 16, Tue 17 Nov.
// - Membership: Quarterly, valid until 17 Feb 2027, 76 days left, next term already queued.

const today = "2026-12-04" as IsoDate;

async function meeraHome() {
  const d = demo(); // the demo clock is pinned to 2026-12-04T05:00Z (10:30 IST)
  await d.signIn("memberA");
  const session = (await d.services.auth.getSession())!;
  const memberId = session.memberId as MemberId;
  const dates = [...new Set([...weekDates(today), ...monthDates(today)])].sort() as IsoDate[];
  const [page, hours, streaks, validity, memberships] = await Promise.all([
    d.services.attendance.listSessions(gymId, { from: dates[0]!, to: today, memberId, overrideOnly: false }, { limit: 100 }),
    Promise.all(dates.map((date) => d.services.gym.dayHours(gymId, date))),
    d.services.progress.memberStreaks(gymId, memberId),
    d.services.memberships.validity(gymId, memberId, today),
    d.services.memberships.myMemberships(gymId),
  ]);
  const sessions = page.items.map((r) => r.session);
  const closed = new Map(hours.map((h) => [h.date, h.isClosed]));
  return { d, sessions, closed, streaks, validity, memberships };
}

describe("Member Home figures for Meera, Fri 4 Dec 2026 10:30 IST (deterministic seed)", () => {
  it("shows a gym streak of 0, longest 3", async () => {
    const { streaks } = await meeraHome();
    expect(streaks.gym).toEqual({ current: 0, longest: 3 });
  });

  it("shows 1 visit of 5 open days this week, and 1 of 4 in December", async () => {
    const { sessions, closed } = await meeraHome();
    const week = calendarDays(weekDates(today), today, sessions, closed);
    expect(week.map((x) => [x.date.slice(5), x.visited, x.closed])).toEqual([
      ["11-30", false, false],
      ["12-01", true, false],
      ["12-02", false, false],
      ["12-03", false, false],
      ["12-04", false, false],
      ["12-05", false, false],
      ["12-06", false, true],
    ]);
    expect([visitCount(week), openDaysSoFar(week)]).toEqual([1, 5]);
    const month = calendarDays(monthDates(today), today, sessions, closed);
    expect([visitCount(month), openDaysSoFar(month)]).toEqual([1, 4]);
  });

  it("says not checked in yet, last visit Tue 1 Dec", async () => {
    const { sessions } = await meeraHome();
    expect(todayVisit(sessions, today, "2026-12-04T05:00:00.000Z" as never)).toEqual({ kind: "not_yet", lastVisit: "2026-12-01" });
  });

  it("shows Quarterly, active, valid until 17 Feb 2027 with 76 days left and the renewal queued", async () => {
    const { validity, memberships } = await meeraHome();
    expect(membershipSummary(validity, memberships)).toEqual({
      tone: "success",
      label: "Active",
      plan: "Quarterly",
      detail: "Valid until 17 Feb 2027 · 76 days left",
      action: "Renewed: next term starts 18 Feb",
    });
  });
});
