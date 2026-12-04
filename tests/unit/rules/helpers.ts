// Builders for rule tests. Values are fictional demo data.

import { ServiceError, type MhErrorCode } from "@/lib/errors";
import { membershipEndDate } from "@/services/mock/rules/calendar";
import type { AdjustContext } from "@/services/mock/rules/adjustments";
import type { Membership, MembershipPlan } from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { GymId, IsoDate, IsoInstant, MemberId, MembershipId, Paise, PaymentId, PlanId, ReceiptNumber, UserId } from "@/types/primitives";

export const d = (s: string) => s as IsoDate;
export const t = (s: string) => s as IsoInstant;
export const OWNER = "00000000-0000-4000-8000-0000000000a1" as UserId;
export const MEMBER = "00000000-0000-4000-8000-0000000000b1" as MemberId;
const GYM = "00000000-0000-4000-8000-0000000000c1" as GymId;

export function ctx(now = "2027-01-20T05:00:00.000Z"): AdjustContext {
  let n = 0;
  return { now: t(now), actor: OWNER, newId: () => `adj-${++n}` };
}

export function plan(over: Partial<MembershipPlan> = {}): MembershipPlan {
  return {
    id: "plan-q" as PlanId,
    gymId: GYM,
    name: "Quarterly",
    description: null,
    durationUnit: "month",
    durationValue: 3,
    price: 250_000 as Paise,
    maxFreezeDays: 15,
    maxFreezeCount: 2,
    isPublic: true,
    isActive: true,
    isPlaceholder: true,
    highlight: false,
    features: [],
    sortOrder: 1,
    ...over,
  };
}

let mid = 0;
export function membership(start: string, over: Partial<Membership> & { months?: number; days?: number } = {}): Membership {
  const { months, days, ...rest } = over;
  const unit = days ? "day" : "month";
  const value = days ?? months ?? 1;
  const end = membershipEndDate(d(start), unit, value);
  return {
    id: `m-${++mid}` as MembershipId,
    gymId: GYM,
    memberId: MEMBER,
    planId: "plan-m" as PlanId,
    planSnapshot: { name: "Monthly", durationUnit: unit, durationValue: value, price: 300_000 as Paise, maxFreezeDays: 15, maxFreezeCount: 2 },
    startDate: d(start),
    endDate: end,
    effectiveEndDate: end,
    listPrice: 300_000 as Paise,
    discount: null,
    discountAmount: 0 as Paise,
    finalPrice: 300_000 as Paise,
    renewedFromId: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelReason: null,
    soldBy: OWNER,
    createdAt: t(`${start}T04:30:00.000Z`),
    ...rest,
  };
}

let pid = 0;
type PaymentOver = { kind?: Payment["kind"]; amount: number; paidOn?: string; reverses?: string; receipt?: string; membershipId?: MembershipId };
export function payment(o: PaymentOver): Payment {
  const kind = o.kind ?? "payment";
  const base = {
    id: `p-${++pid}` as PaymentId,
    gymId: GYM,
    memberId: MEMBER,
    membershipId: o.membershipId ?? ("m-x" as MembershipId),
    amount: o.amount as Paise,
    paidOn: d(o.paidOn ?? "2027-01-20"),
    reference: null,
    reason: kind === "payment" ? null : "Demo reason",
    notes: null,
    recordedBy: OWNER,
    createdAt: t(`${o.paidOn ?? "2027-01-20"}T05:00:00.000Z`),
    reversedByPaymentId: null,
  };
  if (kind === "reversal") return { ...base, kind, method: null, receiptNumber: null, reversesPaymentId: o.reverses as PaymentId };
  if (kind === "waiver") return { ...base, kind, method: null, receiptNumber: null, reversesPaymentId: null };
  return { ...base, kind, method: "cash", receiptNumber: (o.receipt ?? "RCP/2026-27/00001") as ReceiptNumber, reversesPaymentId: null };
}

/** Asserts a mock rule failure: the code, and that it is never marked authoritative. */
export function expectMock(fn: () => unknown, code: MhErrorCode) {
  try {
    fn();
  } catch (e) {
    if (!(e instanceof ServiceError)) throw e;
    if (e.code !== code) throw new Error(`Expected MH:${code}, got MH:${e.code}`);
    if (e.origin !== "mock" || e.isAuthoritative) throw new Error("Mock rule errors must have origin 'mock'");
    return e;
  }
  throw new Error(`Expected MH:${code}, but nothing was thrown`);
}
