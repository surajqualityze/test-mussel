// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Selling and renewing memberships: price (MS-10, MS-11), start date (MS-12), renewal start
// (MS-5, C-10, A-02), no overlaps (MS-4) and the sale preview. Money is integer paise.

import type { Membership, MembershipPlan, MembershipPreview, PlanDiscount, PlanSnapshot } from "@/types/domain/memberships";
import type { IsoDate, MembershipId, Paise } from "@/types/primitives";
import { addDays, daysBetween, membershipEndDate, rangesOverlap } from "./calendar";
import { fail, requireReason } from "./fail";

export const BACKDATE_FREE_DAYS = 7;
export const MAX_FUTURE_START_DAYS = 90;

/** A discount as chosen at sale: a plan preset, or a custom one (owner, with a reason). */
export type DiscountChoice =
  | { source: "preset"; preset: PlanDiscount }
  | { source: "custom"; kind: "percent" | "amount"; value: number; reason: string | null };

/** What the acting staff member may do. UI emulation: this protects nothing (see fail.ts). */
export interface SalePermissions {
  /** `membership.discount.custom` (A-22, owner). */
  customDiscount: boolean;
  /** `memberships.backdate_start` (MS-12). */
  backdateStart: boolean;
}

/**
 * Percent discount in whole paise, rounded half up (C-52). Percent may have up to two decimals;
 * the arithmetic is done in integers so no floating-point error reaches the amount.
 */
export function percentOf(list: Paise, percent: number): Paise {
  if (!(percent >= 0 && percent <= 100)) fail("VALIDATION", { percent });
  const hundredths = Math.round(percent * 100);
  if (Math.abs(hundredths - percent * 100) > 1e-6) fail("VALIDATION", { percent });
  return Math.floor((list * hundredths + 5000) / 10000) as Paise;
}

/** MS-10: discount ≤ list price; percent 0–100. */
export function discountAmount(list: Paise, kind: "percent" | "amount", value: number): Paise {
  if (kind === "percent") return percentOf(list, value);
  if (!Number.isInteger(value) || value < 0 || value > list) fail("VALIDATION", { discount: value, listPrice: list });
  return value as Paise;
}

export function snapshotOf(plan: MembershipPlan): PlanSnapshot {
  if (!plan.isActive) fail("PLAN_INACTIVE");
  if (plan.price === null) fail("PRICE_NOT_SET");
  return {
    name: plan.name,
    durationUnit: plan.durationUnit,
    durationValue: plan.durationValue,
    price: plan.price,
    maxFreezeDays: plan.maxFreezeDays,
    maxFreezeCount: plan.maxFreezeCount,
  };
}

/** MS-10, MS-11, A-22: list price from the plan, discount, final price. */
export function priceSale(plan: MembershipPlan, discount: DiscountChoice | null, can: SalePermissions) {
  const snapshot = snapshotOf(plan);
  const listPrice = snapshot.price;
  if (!discount) return { snapshot, listPrice, discountAmount: 0 as Paise, finalPrice: listPrice, applied: null };
  if (discount.source === "preset") {
    const p = discount.preset;
    if (p.planId !== plan.id || !p.isActive) fail("VALIDATION", { discount: "preset" });
    const amount = discountAmount(listPrice, p.kind, p.value);
    return {
      snapshot,
      listPrice,
      discountAmount: amount,
      finalPrice: (listPrice - amount) as Paise,
      applied: { kind: p.kind, value: p.value, presetId: p.id, reason: null },
    };
  }
  if (!can.customDiscount) fail("DISCOUNT_FORBIDDEN");
  const reason = requireReason(discount.reason);
  const amount = discountAmount(listPrice, discount.kind, discount.value);
  return {
    snapshot,
    listPrice,
    discountAmount: amount,
    finalPrice: (listPrice - amount) as Paise,
    applied: { kind: discount.kind, value: discount.value, presetId: null, reason },
  };
}

/** MS-12: more than 7 days back needs permission; up to 90 days ahead. Returns whether backdated. */
export function checkStartDate(start: IsoDate, today: IsoDate, can: Pick<SalePermissions, "backdateStart">): boolean {
  const ahead = daysBetween(today, start);
  if (ahead > MAX_FUTURE_START_DAYS) fail("VALIDATION", { startDate: start, maxDaysAhead: MAX_FUTURE_START_DAYS });
  const backdated = -ahead > BACKDATE_FREE_DAYS;
  if (backdated && !can.backdateStart) fail("START_DATE_BACKDATED");
  return backdated;
}

/** The member's non-cancelled membership with the latest effective end (renewal chains). */
export function latestMembership(memberships: readonly Membership[]): Membership | null {
  return (
    memberships
      .filter((m) => m.cancelledAt === null)
      .sort((a, b) => (a.effectiveEndDate < b.effectiveEndDate ? 1 : -1))[0] ?? null
  );
}

/**
 * MS-5, C-10, A-02: the default start of a renewal. If the latest effective end is today or
 * later, the day after it (so renewing early never loses days, and chains); otherwise the
 * lapsed member starts today, or on a date staff choose.
 */
export function renewalStart(memberships: readonly Membership[], today: IsoDate, chosen: IsoDate | null = null): IsoDate {
  const latest = latestMembership(memberships);
  if (latest && latest.effectiveEndDate >= today) return addDays(latest.effectiveEndDate, 1);
  return chosen ?? today;
}

/** MS-4: non-cancelled memberships of a member never overlap (inclusive ranges). */
export function checkNoOverlap(memberships: readonly Membership[], start: IsoDate, end: IsoDate, ignore: MembershipId | null = null) {
  const clash = memberships.find((m) => m.cancelledAt === null && m.id !== ignore && rangesOverlap(m.startDate, m.effectiveEndDate, start, end));
  if (clash) fail("MEMBERSHIP_OVERLAP", { membershipId: clash.id, startDate: clash.startDate, effectiveEndDate: clash.effectiveEndDate });
}

export interface SaleInput {
  plan: MembershipPlan;
  /** The member's existing memberships (any status). */
  memberships: readonly Membership[];
  startDate: IsoDate;
  discount: DiscountChoice | null;
  today: IsoDate;
  can: SalePermissions;
}

/** `preview_membership`: every check a sale makes, with nothing written. */
export function previewSale(input: SaleInput): MembershipPreview & { discount: ReturnType<typeof priceSale>["applied"] } {
  const priced = priceSale(input.plan, input.discount, input.can);
  const isBackdated = checkStartDate(input.startDate, input.today, input.can);
  const endDate = membershipEndDate(input.startDate, priced.snapshot.durationUnit, priced.snapshot.durationValue);
  checkNoOverlap(input.memberships, input.startDate, endDate);
  const latest = latestMembership(input.memberships);
  return {
    planSnapshot: priced.snapshot,
    startDate: input.startDate,
    endDate,
    listPrice: priced.listPrice,
    discountAmount: priced.discountAmount,
    finalPrice: priced.finalPrice,
    isBackdated,
    renewsMembershipId: latest && latest.effectiveEndDate < input.startDate ? latest.id : null,
    discount: priced.applied,
  };
}
