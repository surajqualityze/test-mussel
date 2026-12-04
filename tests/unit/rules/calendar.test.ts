import { describe, expect, it } from "vitest";
import {
  endDateForDays,
  endDateForMonths,
  financialYear,
  gymDate,
  isoWeekLabel,
  isoWeekStart,
  isoWeekday,
  localParts,
  membershipEndDate,
  zonedInstant,
} from "@/services/mock/rules/calendar";
import { dayEndExamples, monthEndExamples } from "../../fixtures/rule-examples/memberships";
import { d, expectMock } from "./helpers";

describe("MS-1 calendar-month plans (A-01)", () => {
  it.each(monthEndExamples)("$start + $months month(s) → $end ($source)", ({ start, months, end }) => {
    expect(endDateForMonths(d(start), months)).toBe(end);
    expect(membershipEndDate(d(start), "month", months)).toBe(end);
  });
  it("rejects zero, negative and fractional lengths", () => {
    for (const n of [0, -1, 1.5]) expectMock(() => endDateForMonths(d("2027-01-15"), n), "VALIDATION");
  });
});

describe("MS-1 day-based plans", () => {
  it.each(dayEndExamples)("$start + $days day(s) → $end ($source)", ({ start, days, end }) => {
    expect(endDateForDays(d(start), days)).toBe(end);
    expect(membershipEndDate(d(start), "day", days)).toBe(end);
  });
  it("rejects zero, negative and fractional lengths", () => {
    for (const n of [0, -3, 2.5]) expectMock(() => endDateForDays(d("2027-01-15"), n), "VALIDATION");
  });
});

describe("month-based and day-based durations are different rules", () => {
  it("12 months and 365 days from 1 Mar 2027 end on different days", () => {
    expect(membershipEndDate(d("2027-03-01"), "month", 12)).toBe("2028-02-29");
    expect(membershipEndDate(d("2027-03-01"), "day", 365)).toBe("2028-02-28");
  });
  it("1 month and 30 days from 31 Jan differ", () => {
    expect(membershipEndDate(d("2027-01-31"), "month", 1)).toBe("2027-02-28");
    expect(membershipEndDate(d("2027-01-31"), "day", 30)).toBe("2027-03-01");
  });
});

describe("gym time zone (Asia/Kolkata, BR-1)", () => {
  it("changes gym date at IST midnight, not UTC midnight", () => {
    expect(gymDate("2026-12-03T18:29:59Z")).toBe("2026-12-03");
    expect(gymDate("2026-12-03T18:30:00Z")).toBe("2026-12-04");
    expect(gymDate("2026-12-04T23:59:59Z")).toBe("2026-12-05");
  });
  it("gives local seconds since midnight", () => {
    expect(localParts("2026-12-04T00:30:00Z")).toEqual({ date: "2026-12-04", seconds: 6 * 3600 });
  });
  it("converts wall-clock times to instants and back", () => {
    expect(zonedInstant(d("2026-12-04"), "06:00")).toBe("2026-12-04T00:30:00.000Z");
    expect(zonedInstant(d("2026-12-04"), "23:59:59")).toBe("2026-12-04T18:29:59.000Z");
    expect(zonedInstant(d("2026-12-04"), "00:00")).toBe("2026-12-03T18:30:00.000Z");
  });
  it("handles daylight saving zones for future gyms", () => {
    // New York switches to EDT on 14 Mar 2027.
    expect(zonedInstant(d("2027-03-13"), "06:00", "America/New_York")).toBe("2027-03-13T11:00:00.000Z");
    expect(zonedInstant(d("2027-03-15"), "06:00", "America/New_York")).toBe("2027-03-15T10:00:00.000Z");
  });
});

describe("financial year (PY-7, A-15)", () => {
  it.each([
    ["2026-12-04", "2026-27"],
    ["2027-03-31", "2026-27"],
    ["2027-04-01", "2027-28"],
    ["2099-04-01", "2099-00"],
  ])("%s → %s", (date, fy) => expect(financialYear(d(date))).toBe(fy));
  it("uses the gym date: 00:10 IST on 1 Apr is already the new year", () => {
    expect(financialYear(gymDate("2027-03-31T18:40:00Z"))).toBe("2027-28");
    expect(financialYear(gymDate("2027-03-31T18:29:59Z"))).toBe("2026-27");
  });
});

describe("ISO weeks (SA-2)", () => {
  it("runs Monday to Sunday", () => {
    expect(isoWeekday(d("2026-12-07"))).toBe(1);
    expect(isoWeekday(d("2026-12-13"))).toBe(7);
    expect(isoWeekStart(d("2026-12-13"))).toBe("2026-12-07");
  });
  it("puts Monday 00:10 IST (still Sunday in UTC) in the new week", () => {
    const sundayLate = gymDate("2026-12-13T18:00:00Z"); // 23:30 IST Sunday
    const mondayEarly = gymDate("2026-12-13T18:40:00Z"); // 00:10 IST Monday
    expect(isoWeekStart(sundayLate)).toBe("2026-12-07");
    expect(isoWeekStart(mondayEarly)).toBe("2026-12-14");
  });
  it("labels week 53 and the year boundary", () => {
    expect(isoWeekLabel(d("2026-12-31"))).toBe("2026-W53");
    expect(isoWeekLabel(d("2027-01-03"))).toBe("2026-W53");
    expect(isoWeekLabel(d("2027-01-04"))).toBe("2027-W01");
  });
});
