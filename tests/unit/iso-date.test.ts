import { describe, expect, it } from "vitest";
import * as shared from "@/lib/iso-date";
import * as rules from "@/services/mock/rules/calendar";
import { createClock } from "@/services/mock/clock";
import { weekDates } from "@/features/member/home-model";
import type { IsoDate } from "@/types/primitives";

// C-62 review: ISO week and month helpers moved from the mock rules to src/lib/iso-date.ts so
// screens and rules share one copy. These pin their boundaries; `pnpm test:tz` runs them under
// four machine time zones (they read no zone: dates are gym-local strings).

const d = (s: string) => s as IsoDate;

describe("shared calendar helpers", () => {
  it("are the very functions the rules use (one copy, nothing re-implemented)", () => {
    for (const name of ["addDays", "daysBetween", "daysInMonth", "isoWeekday", "isoWeekStart", "monthStart", "monthEnd"] as const) {
      expect(rules[name], name).toBe(shared[name]);
    }
  });

  it("start the ISO week on Monday, whatever the day, across month and year ends", () => {
    expect(shared.isoWeekStart(d("2026-11-30"))).toBe("2026-11-30"); // Monday itself
    expect(shared.isoWeekStart(d("2026-12-06"))).toBe("2026-11-30"); // Sunday ends the week
    expect(shared.isoWeekStart(d("2027-01-03"))).toBe("2026-12-28"); // across the year
    expect(shared.isoWeekStart(d("2028-03-01"))).toBe("2028-02-28"); // across a leap February
    expect(weekDates(d("2026-12-03")).map(shared.isoWeekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(weekDates(d("2027-01-01"))).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });

  it("bound months correctly, leap years included", () => {
    expect([shared.monthStart(d("2026-12-17")), shared.monthEnd(d("2026-12-17"))]).toEqual(["2026-12-01", "2026-12-31"]);
    expect(shared.monthEnd(d("2027-02-10"))).toBe("2027-02-28");
    expect(shared.monthEnd(d("2028-02-10"))).toBe("2028-02-29");
    expect(shared.monthEnd(d("2100-02-01"))).toBe("2100-02-28"); // century, not a leap year
    expect(shared.monthEnd(d("2026-04-30"))).toBe("2026-04-30");
    expect(shared.daysInMonth(2026, 11)).toBe(30);
  });

  it("take today from the gym's zone: 00:30 IST on Saturday is Saturday, though UTC is still Friday", () => {
    const clock = createClock({ fixedNow: "2026-12-04T19:00:00.000Z" as never });
    expect(clock.today()).toBe("2026-12-05");
    expect(shared.isoWeekStart(clock.today())).toBe("2026-11-30");
    expect(createClock({ fixedNow: "2026-12-06T18:29:00.000Z" as never }).today()).toBe("2026-12-06"); // 23:59 IST Sunday
    expect(shared.isoWeekStart(createClock({ fixedNow: "2026-12-06T18:31:00.000Z" as never }).today())).toBe("2026-12-07"); // 00:01 IST Monday
  });
});
