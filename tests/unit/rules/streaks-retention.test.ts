import { describe, expect, it } from "vitest";
import { addDays, isoWeekday, zonedInstant } from "@/services/mock/rules/calendar";
import { isRenewal, monthRetention } from "@/services/mock/rules/retention";
import { goalForWeek, gymStreak, workoutStreak } from "@/services/mock/rules/streaks";
import type { IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import { gymStreakExamples, renewalWindowExamples, workoutStreakExamples } from "../../fixtures/rule-examples/streaks-retention";
import { d, membership } from "./helpers";

const sundaysClosed = (holidays: string[] = []) => (date: IsoDate) => isoWeekday(date) === 7 || holidays.includes(date);

describe("gym streak (SA-1, A-09)", () => {
  it.each(gymStreakExamples)("$source", ({ credits, today, closedHolidays, current, keep }) => {
    const r = gymStreak({ creditDates: credits.map(d), today: d(today), isClosed: sundaysClosed(closedHolidays) });
    expect(r.current).toBe(current);
    expect(r.checkInTodayToKeep).toBe(keep);
  });
  it("SA-4: the longest streak uses the same rule over the whole history", () => {
    const credits = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-10", "2026-12-03"].map(d);
    expect(gymStreak({ creditDates: credits, today: d("2026-12-03"), isClosed: sundaysClosed() })).toMatchObject({ current: 1, longest: 4 });
  });
  it("a credit on a closed day (override) neither breaks nor extends (A-09)", () => {
    const credits = ["2026-12-05", "2026-12-06", "2026-12-07"].map(d);
    expect(gymStreak({ creditDates: credits, today: d("2026-12-07"), isClosed: sundaysClosed() }).current).toBe(2);
  });
});

describe("workout streak (SA-2, A-10)", () => {
  const weekOne = d("2026-11-02"); // a Monday
  const completions = (perWeek: number[]) =>
    perWeek.flatMap((n, w) => Array.from({ length: n }, (_, i) => zonedInstant(addDays(weekOne, w * 7 + i), "18:00")));
  it.each(workoutStreakExamples)("$source", ({ perWeek, today, current }) => {
    expect(workoutStreak({ completedAt: completions(perWeek), goalChanges: [], today: d(today) }).current).toBe(current);
  });
  it("a mid-week goal change applies from the next week", () => {
    const changes = [{ changedOn: d("2026-11-11"), goal: 5 }]; // Wednesday of week 2
    expect(goalForWeek(d("2026-11-09"), changes)).toBe(3);
    expect(goalForWeek(d("2026-11-16"), changes)).toBe(5);
    // Week 2 has 3 workouts, met under the old goal; week 3 with 4 misses the new goal of 5.
    expect(workoutStreak({ completedAt: completions([3, 3, 4]), goalChanges: changes, today: d("2026-11-23") }).current).toBe(0);
    expect(workoutStreak({ completedAt: completions([3, 3, 4]), goalChanges: changes, today: d("2026-11-22") }).current).toBe(2);
  });
  it("counts a Monday 00:10 IST workout (still Sunday in UTC) in the new week", () => {
    const sunday = ["2026-11-08T10:00:00Z", "2026-11-08T11:00:00Z", "2026-11-08T12:00:00Z"] as IsoInstant[];
    const mondayEarly = "2026-11-08T18:40:00Z" as IsoInstant; // 00:10 IST Monday 9 Nov
    const r = workoutStreak({ completedAt: [...sunday, mondayEarly], goalChanges: [], initialGoal: 4, today: d("2026-11-15") });
    expect(r.current).toBe(0); // week 1 has 3 (goal 4), week 2 has 1
    expect(workoutStreak({ completedAt: sunday, goalChanges: [], today: d("2026-11-08") }).current).toBe(1);
  });
});

describe("renewal and churn (A-13, C-52)", () => {
  it.each(renewalWindowExamples)("next starting $nextStart → renewed $renewed ($source)", ({ nextStart, renewed }) => {
    expect(isRenewal({ effectiveEndDate: d("2027-02-14") }, { startDate: d(nextStart) }, 30)).toBe(renewed);
  });

  const a1 = membership("2027-01-15", { memberId: "a" as MemberId }); // ends 14 Feb
  const a2 = membership("2027-03-16", { memberId: "a" as MemberId }); // starts day 30
  const b1 = membership("2027-01-20", { memberId: "b" as MemberId }); // ends 19 Feb, no renewal
  const c1 = { ...membership("2027-01-10", { memberId: "c" as MemberId }), cancelledAt: "2027-01-11T00:00:00.000Z" as never }; // cancelled: excluded
  const all = [a1, a2, b1, c1];

  it("shows churn as pending until the month's window has passed", () => {
    expect(monthRetention(all, d("2027-02-01"), d("2027-03-30"), 30)).toMatchObject({ pending: true, churnRate: null, renewalRate: 0.5 });
    expect(monthRetention(all, d("2027-02-01"), d("2027-03-31"), 30)).toMatchObject({ month: "2027-02", pending: false, renewalRate: 0.5, churnRate: 0.5 });
  });
  it("excludes cancelled memberships and counts one ending membership per member", () => {
    const short = membership("2027-02-01", { memberId: "a" as MemberId, days: 5 }); // ends 5 Feb
    const r = monthRetention([short, ...all], d("2027-02-10"), d("2027-04-30"), 30);
    expect(r.ending.sort()).toEqual([a1.id, b1.id].sort());
    expect(r.renewed).toEqual([a1.id]);
  });
  it("has no rate for a month where nothing ended", () => {
    expect(monthRetention(all, d("2027-06-01"), d("2027-12-31"), 30)).toMatchObject({ ending: [], renewalRate: null, churnRate: null });
  });
});
