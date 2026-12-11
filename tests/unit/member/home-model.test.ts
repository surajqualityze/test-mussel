import { describe, expect, it } from "vitest";
import { calendarDays, firstName, formatMinutes, greeting, membershipSummary, monthDates, openDaysSoFar, relativeDay, todayVisit, visitCount, weekDates } from "@/features/member/home-model";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { IsoDate, IsoInstant } from "@/types/primitives";

const TZ = "Asia/Kolkata";
const d = (s: string) => s as IsoDate;
const t = (s: string) => s as IsoInstant;

function session(gymDate: string, checkIn: string, rest: Partial<AttendanceSession> = {}): AttendanceSession {
  return { gymDate: d(gymDate), checkInAt: t(checkIn), checkOutAt: null, status: "completed", durationSeconds: 3600, ...rest } as AttendanceSession;
}
type ValidityFields = { status: MemberValidity["status"]; daysLeft?: number; graceUntil?: IsoDate; frozenUntil?: IsoDate };
const validity = (v: ValidityFields) =>
  ({ membershipId: "m1", planName: "Quarterly", effectiveEndDate: d("2027-02-17"), daysLeft: 75, graceUntil: null, frozenUntil: null, startsOn: null, ...v }) as MemberValidity;

describe("member home model (F4.2.1)", () => {
  it("greets by the gym's local time, not the machine's", () => {
    expect(greeting(t("2026-12-04T01:30:00.000Z"), TZ)).toBe("Good morning"); // 07:00 IST
    expect(greeting(t("2026-12-04T08:00:00.000Z"), TZ)).toBe("Good afternoon"); // 13:30 IST
    expect(greeting(t("2026-12-04T13:00:00.000Z"), TZ)).toBe("Good evening"); // 18:30 IST
    expect(firstName("  Meera   Pillai ")).toBe("Meera");
  });

  it("summarises membership status with the action the member should take", () => {
    expect(membershipSummary(validity({ status: "active" }), [])).toMatchObject({ tone: "success", label: "Active", plan: "Quarterly", action: null });
    expect(membershipSummary(validity({ status: "active", daysLeft: 7 }), [])).toMatchObject({ tone: "warning", label: "Expiring soon", action: "Renew at reception" });
    const renewal = { id: "m2", status: "upcoming", startDate: d("2027-02-18") } as MembershipView;
    expect(membershipSummary(validity({ status: "active", daysLeft: 5 }), [renewal])).toMatchObject({ tone: "success", label: "Active", action: "Renewed: next term starts 18 Feb" });
    expect(membershipSummary(validity({ status: "grace", graceUntil: d("2027-02-20") }), [])).toMatchObject({ tone: "warning", label: "Grace period", action: "Renew at reception" });
    expect(membershipSummary(validity({ status: "expired" }), [])).toMatchObject({ tone: "danger", label: "Expired" });
    expect(membershipSummary(validity({ status: "frozen", frozenUntil: d("2026-12-20") }), [])).toMatchObject({ tone: "info", label: "Frozen" });
    expect(membershipSummary({ status: "none" } as MemberValidity, [])).toMatchObject({ tone: "neutral", plan: null });
  });

  it("knows whether the member is inside, has visited today or not yet", () => {
    const now = t("2026-12-04T05:00:00.000Z");
    expect(todayVisit([session("2026-12-04", "2026-12-04T04:12:00.000Z", { status: "open", durationSeconds: null })], d("2026-12-04"), now)).toEqual({
      kind: "inside",
      checkInAt: "2026-12-04T04:12:00.000Z",
      minutes: 48,
    });
    expect(todayVisit([session("2026-12-04", "2026-12-04T02:00:00.000Z", { checkOutAt: t("2026-12-04T03:00:00.000Z"), status: "auto_closed" })], d("2026-12-04"), now)).toMatchObject({
      kind: "visited",
      minutes: 60,
      autoClosed: true,
    });
    // A voided session never happened; the last real visit is two days ago.
    const history = [session("2026-12-04", "2026-12-04T02:00:00.000Z", { status: "voided" }), session("2026-12-02", "2026-12-02T02:00:00.000Z")];
    expect(todayVisit(history, d("2026-12-04"), now)).toEqual({ kind: "not_yet", lastVisit: "2026-12-02" });
    expect(todayVisit([], d("2026-12-04"), now)).toEqual({ kind: "not_yet", lastVisit: null });
  });

  it("builds this week (Mon–Sun) and this month, counting one visit per day and only open days", () => {
    const today = d("2026-12-05"); // a Saturday
    expect(weekDates(today)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(monthDates(today)).toHaveLength(31);
    const sessions = [session("2026-12-01", "2026-12-01T02:00:00.000Z"), session("2026-12-01", "2026-12-01T09:00:00.000Z"), session("2026-12-04", "2026-12-04T02:00:00.000Z")];
    const closed = new Map(weekDates(today).map((date) => [date, date === "2026-12-06"]));
    const week = calendarDays(weekDates(today), today, sessions, closed);
    expect(visitCount(week)).toBe(2);
    expect(openDaysSoFar(week)).toBe(6);
    expect(week.find((x) => x.date === "2026-12-06")).toMatchObject({ closed: true, isFuture: true });
    expect(week.find((x) => x.isToday)!.date).toBe("2026-12-05");
  });

  it("words durations and days", () => {
    expect(formatMinutes(48.9)).toBe("48 min");
    expect(formatMinutes(83)).toBe("1 h 23 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(relativeDay(d("2026-12-04"), d("2026-12-04"))).toBe("today");
    expect(relativeDay(d("2026-12-03"), d("2026-12-04"))).toBe("yesterday");
    expect(relativeDay(d("2026-11-30"), d("2026-12-04"))).toBe("on Mon, 30 Nov");
  });
});
