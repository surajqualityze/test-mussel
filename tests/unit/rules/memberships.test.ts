import { describe, expect, it } from "vitest";
import { cancelMembership, endFreezeEarly, extendMembership, freezeMembership, type TermState } from "@/services/mock/rules/adjustments";
import { effectiveEndOf, freezeUsage, memberValidity, membershipStatus } from "@/services/mock/rules/membership-status";
import { checkNoOverlap, checkStartDate, discountAmount, previewSale, priceSale, renewalStart } from "@/services/mock/rules/memberships";
import type { PlanDiscount } from "@/types/domain/memberships";
import type { Paise, PlanDiscountId, PlanId } from "@/types/primitives";
import { discountExamples, renewalExamples, statusBoundaryExamples } from "../../fixtures/rule-examples/memberships";
import { ctx, d, expectMock, membership, plan } from "./helpers";

const owner = { backdateFreeze: true, overrideFreezeLimits: true };
const desk = { backdateFreeze: false, overrideFreezeLimits: false };

describe("MS-2/MS-6 status (AC-MSH-07)", () => {
  const m = membership("2027-01-15");
  it.each(statusBoundaryExamples)("$on with grace $graceDays → $status ($source)", ({ on, graceDays, status }) => {
    expect(membershipStatus(m, [], d(on), graceDays)).toBe(status);
  });
  it("cancelled wins over every other status", () => {
    expect(membershipStatus({ ...m, cancelledAt: "2027-01-20T05:00:00.000Z" as never }, [], d("2027-01-20"), 0)).toBe("cancelled");
  });
  it("frozen wins over active while a freeze covers the date", () => {
    const change = freezeMembership(ctx(), { memberships: [m], adjustments: [] }, { membershipId: m.id, start: d("2027-01-20"), end: d("2027-01-24"), reason: "Travel", today: d("2027-01-20"), can: desk });
    const frozen = change.memberships[0];
    expect(membershipStatus(frozen, change.added, d("2027-01-24"), 0)).toBe("frozen");
    expect(membershipStatus(frozen, change.added, d("2027-01-25"), 0)).toBe("active");
  });
  it("a grace setting change applies immediately (status is computed on read)", () => {
    expect(membershipStatus(m, [], d("2027-02-16"), 0)).toBe("expired");
    expect(membershipStatus(m, [], d("2027-02-16"), 5)).toBe("grace");
  });
  it("MS-9/AC-MSH-08: payments never enter the status (active with zero payments)", () => {
    expect(membershipStatus(m, [], d("2027-01-20"), 0)).toBe("active");
  });
});

describe("member validity (governing membership)", () => {
  it("expires today's member even when a renewal starts tomorrow (QR-ATTENDANCE §10)", () => {
    const old = membership("2027-01-15"); // ends 14 Feb
    const next = membership("2027-02-16");
    const v = memberValidity([old, next], [], d("2027-02-15"), 0);
    expect(v).toMatchObject({ status: "expired", membershipId: old.id, daysLeft: 0 });
    expect(memberValidity([old, next], [], d("2027-02-15"), 3)).toMatchObject({ status: "grace", graceUntil: "2027-02-17" });
    expect(memberValidity([old, next], [], d("2027-02-16"), 0)).toMatchObject({ status: "active", membershipId: next.id });
  });
  it("shows the start date when only an upcoming membership exists", () => {
    const next = membership("2027-03-01");
    expect(memberValidity([next], [], d("2027-02-20"), 0)).toMatchObject({ status: "upcoming", startsOn: "2027-03-01" });
  });
  it("counts days left inclusively (MS-2) and ignores cancelled memberships", () => {
    const m = membership("2027-01-15");
    expect(memberValidity([m], [], d("2027-02-14"), 0).daysLeft).toBe(1);
    expect(memberValidity([{ ...m, cancelledAt: "2027-01-16T00:00:00.000Z" as never }], [], d("2027-01-20"), 0).status).toBe("none");
  });
});

describe("MS-5 renewal start (C-10, A-02)", () => {
  it.each(renewalExamples)("end $effectiveEnd, today $today → $start ($source)", ({ effectiveEnd, today, chosen, start }) => {
    const m = { ...membership("2027-01-15"), effectiveEndDate: d(effectiveEnd) };
    expect(renewalStart([m], d(today), chosen ? d(chosen) : null)).toBe(start);
  });
  it("renewing twice in advance chains on the latest end", () => {
    const first = membership("2027-01-15");
    const second = membership("2027-02-15");
    expect(renewalStart([first, second], d("2027-01-20"))).toBe("2027-03-15");
  });
  it("uses the effective end, so freezes are not lost", () => {
    const m = { ...membership("2027-01-15"), effectiveEndDate: d("2027-02-19") };
    expect(renewalStart([m], d("2027-02-01"))).toBe("2027-02-20");
  });
  it("ignores cancelled memberships", () => {
    const m = { ...membership("2027-01-15"), cancelledAt: "2027-01-16T00:00:00.000Z" as never };
    expect(renewalStart([m], d("2027-01-20"))).toBe("2027-01-20");
  });
});

describe("MS-4 no overlaps", () => {
  const m = membership("2027-01-15");
  it("allows the day after the effective end, refuses the end itself", () => {
    expect(() => checkNoOverlap([m], d("2027-02-15"), d("2027-03-14"))).not.toThrow();
    expectMock(() => checkNoOverlap([m], d("2027-02-14"), d("2027-03-13")), "MEMBERSHIP_OVERLAP");
  });
  it("refuses a concurrent second sale and ignores cancelled ones", () => {
    expectMock(() => checkNoOverlap([m], d("2027-01-15"), d("2027-02-14")), "MEMBERSHIP_OVERLAP");
    expect(() => checkNoOverlap([{ ...m, cancelledAt: "2027-01-16T00:00:00.000Z" as never }], d("2027-01-15"), d("2027-02-14"))).not.toThrow();
  });
});

describe("MS-10/MS-11 price and discounts", () => {
  it.each(discountExamples)("$percent% of $list paise → $discount ($source)", ({ list, percent, discount }) => {
    expect(discountAmount(list as Paise, "percent", percent)).toBe(discount);
  });
  it("keeps every amount in whole paise", () => {
    for (let list = 1; list < 2000; list += 7) expect(Number.isInteger(discountAmount(list as Paise, "percent", 33.33))).toBe(true);
  });
  it("rejects percent outside 0–100, more than 2 decimals, or an amount above the list price", () => {
    for (const p of [-1, 100.01, 12.345]) expectMock(() => discountAmount(1000 as Paise, "percent", p), "VALIDATION");
    expectMock(() => discountAmount(1000 as Paise, "amount", 1001), "VALIDATION");
    expect(discountAmount(1000 as Paise, "amount", 1000)).toBe(1000);
  });
  it("needs a price (PRICE_NOT_SET) and an active plan", () => {
    expectMock(() => priceSale(plan({ price: null }), null, { customDiscount: true, backdateStart: true }), "PRICE_NOT_SET");
    expectMock(() => priceSale(plan({ isActive: false }), null, { customDiscount: true, backdateStart: true }), "PLAN_INACTIVE");
  });
  it("lets any seller use a preset but only the owner a custom discount, with a reason (A-22)", () => {
    const preset: PlanDiscount = { id: "pd" as PlanDiscountId, planId: "plan-q" as PlanId, label: "10%", isActive: true, kind: "percent", value: 10 };
    expect(priceSale(plan(), { source: "preset", preset }, { customDiscount: false, backdateStart: false })).toMatchObject({ listPrice: 250_000, discountAmount: 25_000, finalPrice: 225_000 });
    expectMock(() => priceSale(plan(), { source: "custom", kind: "amount", value: 100, reason: "Friend" }, { customDiscount: false, backdateStart: false }), "DISCOUNT_FORBIDDEN");
    expectMock(() => priceSale(plan(), { source: "custom", kind: "amount", value: 100, reason: " " }, { customDiscount: true, backdateStart: false }), "REASON_REQUIRED");
  });
  it("AC-MSH-09: the price is copied at sale; a later plan edit doesn't change the membership", () => {
    const p = plan();
    const sale = previewSale({ plan: p, memberships: [], startDate: d("2027-01-15"), discount: null, today: d("2027-01-15"), can: { customDiscount: false, backdateStart: false } });
    p.price = 999_900 as Paise;
    expect(sale.finalPrice).toBe(250_000);
    expect(sale.planSnapshot.price).toBe(250_000);
  });
});

describe("MS-12 start-date window", () => {
  const today = d("2027-03-02");
  it("allows 7 days back, needs permission for 8 (across a month end)", () => {
    expect(checkStartDate(d("2027-02-23"), today, { backdateStart: false })).toBe(false);
    expectMock(() => checkStartDate(d("2027-02-22"), today, { backdateStart: false }), "START_DATE_BACKDATED");
    expect(checkStartDate(d("2027-02-22"), today, { backdateStart: true })).toBe(true);
  });
  it("allows up to 90 days ahead", () => {
    expect(checkStartDate(d("2027-05-31"), today, { backdateStart: false })).toBe(false);
    expectMock(() => checkStartDate(d("2027-06-01"), today, { backdateStart: false }), "VALIDATION");
  });
});

describe("MS-7 freeze", () => {
  const base = membership("2027-01-15", { months: 3 }); // ends 14 Apr
  const state = (): TermState => ({ memberships: [base], adjustments: [] });
  const freeze = (s: TermState, start: string, end: string, can = desk, today = "2027-01-20", overrideReason: string | null = null) =>
    freezeMembership(ctx(), s, { membershipId: base.id, start: d(start), end: d(end), reason: "Travel", today: d(today), can, overrideReason });

  it("moves the effective end by the frozen days (MS-3)", () => {
    const c = freeze(state(), "2027-02-01", "2027-02-05");
    expect(c.memberships[0].effectiveEndDate).toBe("2027-04-19");
    expect(c.added[0]).toMatchObject({ kind: "freeze", daysDelta: 5, freezeStart: "2027-02-01", freezeEnd: "2027-02-05" });
  });
  it("allows a freeze ending on the effective end; refuses one ending a day later (FREEZE_OUTSIDE_TERM)", () => {
    expect(() => freeze(state(), "2027-04-10", "2027-04-14")).not.toThrow();
    expectMock(() => freeze(state(), "2027-04-10", "2027-04-15"), "FREEZE_OUTSIDE_TERM");
  });
  it("refuses a freeze before the start, overlapping freezes, and reversed ranges", () => {
    expectMock(() => freeze(state(), "2027-01-14", "2027-01-20", owner, "2027-01-15"), "FREEZE_OUTSIDE_TERM");
    const one = freeze(state(), "2027-02-01", "2027-02-05");
    const after: TermState = { memberships: one.memberships, adjustments: one.added };
    expectMock(() => freeze(after, "2027-02-05", "2027-02-06"), "FREEZE_OVERLAP");
    expectMock(() => freeze(state(), "2027-02-05", "2027-02-04"), "VALIDATION");
  });
  it("freezes at least 1 day", () => {
    expect(freeze(state(), "2027-02-01", "2027-02-01").added[0].daysDelta).toBe(1);
  });
  it("A-04: starts today or later; owner may backdate up to 7 days", () => {
    expectMock(() => freeze(state(), "2027-01-19", "2027-01-21", desk), "FREEZE_BACKDATED");
    expect(() => freeze(state(), "2027-01-15", "2027-01-16", owner, "2027-01-22")).not.toThrow();
    expectMock(() => freeze(state(), "2027-01-15", "2027-01-16", owner, "2027-01-23"), "FREEZE_BACKDATED");
  });
  it("AC-MSH-06: limits apply to the receptionist; the owner can override with a reason", () => {
    expect(() => freeze(state(), "2027-02-01", "2027-02-15")).not.toThrow(); // exactly 15 days
    const err = expectMock(() => freeze(state(), "2027-02-01", "2027-02-16"), "FREEZE_LIMIT_EXCEEDED");
    expect(err.details).toEqual({ freezeDaysLeft: 15, freezeCountLeft: 2 });
    expectMock(() => freeze(state(), "2027-02-01", "2027-02-16", owner), "REASON_REQUIRED");
    expect(freeze(state(), "2027-02-01", "2027-02-16", owner, "2027-01-20", "Medical").added[0].reason).toContain("limit override");
  });
  it("counts freezes against max_freeze_count", () => {
    const one = freeze(state(), "2027-02-01", "2027-02-02");
    const two = freeze({ memberships: one.memberships, adjustments: one.added }, "2027-02-10", "2027-02-11");
    const s: TermState = { memberships: two.memberships, adjustments: [...one.added, ...two.added] };
    expectMock(() => freeze(s, "2027-02-20", "2027-02-20"), "FREEZE_LIMIT_EXCEEDED");
    expect(freezeUsage(base, s.adjustments)).toEqual({ daysUsed: 4, countUsed: 2 });
  });
  it("a plan without freezes refuses any freeze for the receptionist", () => {
    const m = { ...base, planSnapshot: { ...base.planSnapshot, maxFreezeDays: 0, maxFreezeCount: 0 } };
    expectMock(() => freezeMembership(ctx(), { memberships: [m], adjustments: [] }, { membershipId: m.id, start: d("2027-02-01"), end: d("2027-02-01"), reason: "x", today: d("2027-01-20"), can: desk }), "FREEZE_LIMIT_EXCEEDED");
  });
  it("needs a reason", () => {
    expectMock(() => freezeMembership(ctx(), state(), { membershipId: base.id, start: d("2027-02-01"), end: d("2027-02-01"), reason: "", today: d("2027-01-20"), can: desk }), "REASON_REQUIRED");
  });
});

describe("MS-8 successor shift (AC-MSH-05, C-52)", () => {
  const current = membership("2027-01-15"); // 15 Jan – 14 Feb
  const queued = membership("2027-02-15"); // 15 Feb – 14 Mar
  const s0: TermState = { memberships: [current, queued], adjustments: [] };

  it("a 5-day freeze moves the queued renewal 5 days: start and effective end, same length", () => {
    const c = freezeMembership(ctx(), s0, { membershipId: current.id, start: d("2027-01-20"), end: d("2027-01-24"), reason: "Travel", today: d("2027-01-20"), can: desk });
    const [cur, next] = c.memberships;
    expect(cur.effectiveEndDate).toBe("2027-02-19");
    expect([next.startDate, next.effectiveEndDate]).toEqual(["2027-02-20", "2027-03-19"]);
    expect(next.endDate).toBe(queued.endDate); // MS-3: effective end = end + shift days
    expect(c.added[1]).toMatchObject({ kind: "shift", membershipId: queued.id, daysDelta: 5, relatedAdjustmentId: c.added[0].id });
    expect(effectiveEndOf(next, c.added)).toBe(next.effectiveEndDate);
    expect(() => checkNoOverlap([next], cur.startDate, cur.effectiveEndDate)).not.toThrow();

    // Ending the freeze after 2 days moves both back by 3.
    const s1: TermState = { memberships: c.memberships, adjustments: c.added };
    const e = endFreezeEarly(ctx(), s1, c.added[0].id, d("2027-01-21"), "Back early");
    const [cur2, next2] = e.memberships;
    expect(cur2.effectiveEndDate).toBe("2027-02-16");
    expect([next2.startDate, next2.effectiveEndDate]).toEqual(["2027-02-17", "2027-03-16"]);
    expect(e.added.map((a) => [a.kind, a.daysDelta])).toEqual([["freeze_end_early", -3], ["shift", -3]]);
    expect(freezeUsage(cur2, [...c.added, ...e.added])).toEqual({ daysUsed: 2, countUsed: 1 });
  });

  it("shifts every queued membership, never cancelled ones", () => {
    const third = membership("2027-03-15");
    const cancelled = { ...membership("2027-05-01"), cancelledAt: "2027-01-16T00:00:00.000Z" as never };
    const c = extendMembership(ctx(), { memberships: [current, queued, third, cancelled], adjustments: [] }, current.id, 4, "Goodwill");
    expect(c.memberships.map((m) => m.startDate)).toEqual(["2027-01-15", "2027-02-19", "2027-03-19", "2027-05-01"]);
    expect(c.added.filter((a) => a.kind === "shift")).toHaveLength(2);
  });

  it("only allows ending a freeze early inside it", () => {
    const c = freezeMembership(ctx(), s0, { membershipId: current.id, start: d("2027-01-20"), end: d("2027-01-24"), reason: "Travel", today: d("2027-01-20"), can: desk });
    const s1: TermState = { memberships: c.memberships, adjustments: c.added };
    expectMock(() => endFreezeEarly(ctx(), s1, c.added[0].id, d("2027-01-24"), "x"), "VALIDATION");
    expectMock(() => endFreezeEarly(ctx(), s1, c.added[0].id, d("2027-01-19"), "x"), "VALIDATION");
    expect(endFreezeEarly(ctx(), s1, c.added[0].id, d("2027-01-20"), "x").added[0].daysDelta).toBe(-4);
  });

  it("cancelling an upcoming membership doesn't pull later ones back (MS-13)", () => {
    const third = membership("2027-03-15");
    const c = cancelMembership(ctx(), { memberships: [current, queued, third], adjustments: [] }, queued.id, "Changed mind");
    expect(c.memberships[1].cancelledAt).not.toBeNull();
    expect(c.memberships[2].startDate).toBe("2027-03-15");
    expect(c.added).toEqual([expect.objectContaining({ kind: "cancel", daysDelta: 0 })]);
  });
});

describe("sale preview", () => {
  it("chains a renewal after the current membership and flags backdating", () => {
    const current = membership("2027-01-15");
    const p = previewSale({ plan: plan(), memberships: [current], startDate: d("2027-02-15"), discount: null, today: d("2027-02-01"), can: { customDiscount: false, backdateStart: false } });
    expect(p).toMatchObject({ startDate: "2027-02-15", endDate: "2027-05-14", finalPrice: 250_000, isBackdated: false, renewsMembershipId: current.id });
  });
  it("refuses a sale overlapping the current membership (concurrent sales)", () => {
    const current = membership("2027-01-15");
    expectMock(() => previewSale({ plan: plan(), memberships: [current], startDate: d("2027-02-01"), discount: null, today: d("2027-02-01"), can: { customDiscount: false, backdateStart: false } }), "MEMBERSHIP_OVERLAP");
  });
});
