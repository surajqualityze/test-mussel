// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo memberships are not real sales.
//
// MembershipsService on browser demo state (MEMBERSHIPS). Every date, price and status comes
// from the F2c rules: sale and renewal (MS-4, MS-5, MS-10…MS-12, C-10), freeze and early end
// (MS-7, A-04), extension, cancellation (MS-13) and the successor shift (MS-8, C-52). A sale can
// record its first payment and receipt in the same write.

import { isoDateSchema, memberIdSchema } from "@/services/contracts/common";
import {
  cancelMembershipSchema,
  changePlanSchema,
  confirmPlanSchema,
  type ChangePlan,
  endFreezeEarlySchema,
  extendMembershipSchema,
  freezeMembershipSchema,
  reviewSchema,
  type FreezeMembershipInput,
  previewMembershipSchema,
  renewMembershipSchema,
  sellMembershipSchema,
  type DiscountInput,
  type MembershipSale,
  type MembershipsService,
} from "@/services/contracts/memberships";
import type { ExpiringMembership, Membership, MembershipPlan } from "@/types/domain/memberships";
import type { IsoDate, MemberId, MembershipId, PlanId } from "@/types/primitives";
import { cancelMembership, endFreezeEarly, extendMembership, freezeMembership, type AdjustContext, type TermChange } from "../rules/adjustments";
import { addDays, daysBetween } from "../rules/calendar";
import { fail } from "../rules/fail";
import { freezeRanges } from "../rules/membership-status";
import { latestMembership, previewSale, renewalStart, type DiscountChoice, type SalePermissions } from "../rules/memberships";
import { copy, type Actor, type Runtime } from "../runtime/context";
import { recordPaymentIn, type PaymentDetails } from "../runtime/ledger";
import { adjustmentsOf, membershipsOf, membershipViews, toMembershipView, validityOf } from "../runtime/mappers";
import type { DemoData } from "../store/records";
import { findMember } from "./members";

const salePermissions = (a: Actor): SalePermissions => ({
  customDiscount: a.can("membership.discount.custom"),
  backdateStart: a.can("memberships.backdate_start"),
});

function findPlan(d: DemoData, planId: PlanId): MembershipPlan {
  const plan = d.plans.find((p) => p.id === planId);
  if (!plan) fail("NOT_FOUND");
  return plan;
}

function discountChoice(d: DemoData, a: Actor, discount: DiscountInput | null): DiscountChoice | null {
  if (!discount) return null;
  if (discount.type === "custom") return { source: "custom", kind: discount.kind, value: discount.value, reason: discount.reason };
  if (!a.can("memberships.discount_preset")) fail("FORBIDDEN", { permission: "memberships.discount_preset" });
  const preset = d.planDiscounts.find((x) => x.id === discount.presetId);
  if (!preset) fail("VALIDATION", { discount: "unknown preset" }, { discount: "Choose one of this plan's discounts." });
  return { source: "preset", preset };
}

function findMembership(d: DemoData, id: MembershipId): Membership {
  const m = d.memberships.find((x) => x.id === id);
  if (!m) fail("NOT_FOUND");
  return m;
}

/** Saves a term change: the member's memberships replaced, the new adjustment rows appended. */
function applyChange(d: DemoData, change: TermChange) {
  for (const m of change.memberships) d.memberships[d.memberships.findIndex((x) => x.id === m.id)] = m;
  d.membershipAdjustments.push(...change.added);
}

function prepareChange(d: DemoData, a: Actor, p: ChangePlan) {
  if (!a.roles.includes("owner")) fail("FORBIDDEN");
  const old = findMembership(d, p.membershipId);
  const own = membershipsOf(d, old.memberId);
  const member = findMember(d, old.memberId);
  if (member.status !== "active" || member.anonymizedAt) fail("MEMBER_INACTIVE");
  const invalid = (message: string) => fail("VALIDATION", undefined, { planId: message });
  if (old.effectiveEndDate !== p.expectedEnd) invalid("This membership changed. Review the dates and try again.");
  if (old.cancelledAt || old.effectiveEndDate < a.today) invalid("This membership ended. Assign a new membership instead.");
  if (old.startDate > a.today) invalid("This membership hasn't started. Cancel it before assigning another plan.");
  if (p.endOn < old.startDate || p.endOn > old.effectiveEndDate) invalid("Choose an end date within the current term.");
  if (p.planId === old.planId) invalid("Choose a different plan. To add time, renew or extend.");
  if (own.some((m) => !m.cancelledAt && m.startDate > old.startDate)) invalid("Cancel the queued renewal first.");
  if (freezeRanges(old, d.membershipAdjustments).some((range) =>
    range.end >= p.endOn || (range.start <= a.today && range.end >= a.today))) invalid("Resume the current pause or resolve the booked pause first.");
  const preview = previewSale({
    plan: findPlan(d, p.planId), memberships: own.filter((m) => m.id !== old.id),
    startDate: addDays(p.endOn, 1), discount: discountChoice(d, a, p.discount), today: a.today, can: salePermissions(a),
  });
  return { old, preview };
}

function pauseIn(rt: Runtime, d: DemoData, a: Actor, f: FreezeMembershipInput) {
  const m = findMembership(d, f.membershipId);
  const own = membershipsOf(d, m.memberId);
  const change = freezeMembership({ now: a.now, actor: a.user.id, newId: rt.newId }, { memberships: own, adjustments: adjustmentsOf(d, own) }, {
    membershipId: m.id,
    start: f.startDate,
    end: f.endDate,
    reason: f.reason,
    today: a.today,
    // C-53 D6: owner-only freeze backdating (A-04) is `memberships.backdate_start`.
    can: { backdateFreeze: a.can("memberships.backdate_start"), overrideFreezeLimits: f.overrideLimits },
    // C-53 D5: a limit override reuses the freeze's own reason.
    overrideReason: f.overrideLimits ? f.reason : null,
  });
  applyChange(d, change);
  return toMembershipView(d, findMembership(d, m.id), a.today);
}

export function createMockMembershipsService(rt: Runtime): MembershipsService {
  async function staff(gymId: Parameters<MembershipsService["preview"]>[0], ...anyOf: Parameters<Runtime["need"]>[1][]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, ...anyOf);
    return a;
  }

  const ctx = (a: Actor): AdjustContext => ({ now: a.now, actor: a.user.id, newId: rt.newId });

  /** Staff with `memberships.view`, or the member asking about themself (S). */
  function canSee(a: Actor, memberId: MemberId) {
    if (!a.can("memberships.view") && a.session.memberId !== memberId) fail("FORBIDDEN");
  }

  /** The sale both `sell` and `renew` make, inside one write. */
  function sale(
    d: DemoData,
    a: Actor,
    input: { memberId: MemberId; planId: PlanId; discount: DiscountInput | null; initialPayment: PaymentDetails | null },
    startDate: IsoDate,
    renewal: boolean,
  ): MembershipSale {
    const member = findMember(d, input.memberId);
    if (member.status !== "active" || member.anonymizedAt !== null) fail("MEMBER_INACTIVE");
    if (input.initialPayment && !a.can("payments.create")) fail("FORBIDDEN", { permission: "payments.create" });
    const plan = findPlan(d, input.planId);
    const own = membershipsOf(d, member.id);
    const preview = previewSale({ plan, memberships: own, startDate, discount: discountChoice(d, a, input.discount), today: a.today, can: salePermissions(a) });
    const latest = latestMembership(own);
    const membership: Membership = {
      id: rt.newId() as MembershipId,
      gymId: d.gym.id,
      memberId: member.id,
      planId: plan.id,
      planSnapshot: preview.planSnapshot,
      startDate: preview.startDate,
      endDate: preview.endDate,
      effectiveEndDate: preview.endDate,
      listPrice: preview.listPrice,
      discount: preview.discount,
      discountAmount: preview.discountAmount,
      finalPrice: preview.finalPrice,
      // C-10: a renewal links to the membership it follows.
      renewedFromId: renewal ? (latest?.id ?? null) : preview.renewsMembershipId,
      cancelledAt: null,
      cancelledBy: null,
      cancelReason: null,
      soldBy: a.user.id,
      createdAt: a.now,
    };
    d.memberships.push(membership);
    const payment = input.initialPayment ? recordPaymentIn(rt, d, membership, input.initialPayment, a, null) : null;
    return { membership: copy(membership), payment: copy(payment) };
  }

  return {
    async previewChange(gymId, input) {
      const a = await staff(gymId, "memberships.extend");
      const { preview } = prepareChange(rt.data(), a, rt.parse(changePlanSchema, input));
      return copy(preview);
    },

    async changePlan(gymId, input) {
      const a = await staff(gymId, "memberships.extend");
      const p = rt.parse(confirmPlanSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { old, preview } = prepareChange(d, a, p);
        if (preview.finalPrice !== p.expectedPrice) fail("VALIDATION", undefined, { planId: "Price changed. Review the new price." });
        d.membershipAdjustments.push({
          membershipId: old.id, kind: "plan_change", id: rt.newId() as import("@/types/primitives").MembershipAdjustmentId,
          daysDelta: daysBetween(old.effectiveEndDate, p.endOn), createdAt: a.now, createdBy: a.user.id,
          freezeStart: null, freezeEnd: null, reason: p.reason, relatedAdjustmentId: null,
        });
        old.effectiveEndDate = p.endOn;
        const next = sale(d, a, { memberId: old.memberId, planId: p.planId, discount: p.discount, initialPayment: null }, preview.startDate, false);
        const saved = findMembership(d, next.membership.id);
        saved.renewedFromId = null;
        saved.changedFromId = old.id;
        return { membership: copy(saved), payment: null };
      });
    },

    async preview(gymId, input) {
      const a = await staff(gymId, "memberships.sell", "memberships.renew");
      const p = rt.parse(previewMembershipSchema, input);
      const d = rt.data();
      const member = findMember(d, p.memberId);
      if (member.status !== "active" || member.anonymizedAt !== null) fail("MEMBER_INACTIVE");
      const own = membershipsOf(d, member.id);
      const startDate = p.startDate ?? renewalStart(own, a.today);
      const { discount: _applied, ...preview } = previewSale({
        plan: findPlan(d, p.planId),
        memberships: own,
        startDate,
        discount: discountChoice(d, a, p.discount),
        today: a.today,
        can: salePermissions(a),
      });
      void _applied;
      return copy(preview);
    },

    async sell(gymId, input) {
      const a = await staff(gymId, "memberships.sell");
      const p = rt.parse(sellMembershipSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = p;
        return rt.idempotent(d, { key: idempotencyKey, command: "memberships.sell", request, now: a.now }, () => sale(d, a, p, p.startDate, false));
      });
    },

    async renew(gymId, input) {
      const a = await staff(gymId, "memberships.renew");
      const p = rt.parse(renewMembershipSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = p;
        return rt.idempotent(d, { key: idempotencyKey, command: "memberships.renew", request, now: a.now }, () => {
          // C-10, A-02: the day after the latest effective end; a chosen date only once lapsed.
          const start = renewalStart(membershipsOf(d, p.memberId), a.today, p.startDate);
          return sale(d, a, p, start, true);
        });
      });
    },

    async requests(gymId) {
      await staff(gymId, "memberships.view");
      return copy(rt.data().users.flatMap(u => u.memberId ?
        (u.membershipRequests ?? []).map(request => ({ memberId: u.memberId!, request })) : []));
    },

    async review(gymId, input) {
      const a = await staff(gymId, "memberships.freeze");
      const review = rt.parse(reviewSchema, input);
      const { memberId, request, approve, reason, overrideLimits } = review;
      if (overrideLimits) rt.need(a, "memberships.freeze_override_limits");
      rt.write(d => {
        rt.sameGym(d, gymId);
        const member = d.users.find(u => u.memberId === memberId);
        const requests = member?.membershipRequests;
        const index = requests?.findIndex(r => r.id === request.id && r.kind === request.kind) ?? -1;
        if (!member || !requests || index < 0 || JSON.stringify(rt.parse(reviewSchema.shape.request, requests[index])) !== JSON.stringify(request))
          fail("VALIDATION", undefined, { _form: "The request changed. Reopen the queue." });
        if (findMembership(d, request.id).memberId !== memberId) fail("NOT_FOUND");
        if (approve && request.kind === "pause") {
          pauseIn(rt, d, a, rt.parse(freezeMembershipSchema, { membershipId: request.id, reason, overrideLimits,
            startDate: request.start, endDate: addDays(request.start, request.days - 1) }));
        }
        // C-95: approving a transfer only records the decision. The handover is in person.
        requests.splice(index, 1);
        (member.requestDecisions ??= []).push({ request, approve, reason, actor: a.user.id, at: a.now });
      });
    },

    async freeze(gymId, input) {
      const a = await staff(gymId, "memberships.freeze");
      const f = rt.parse(freezeMembershipSchema, input);
      if (f.overrideLimits && !a.can("memberships.freeze_override_limits")) fail("FORBIDDEN", { permission: "memberships.freeze_override_limits" });
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        return pauseIn(rt, d, a, f);
      });
    },

    async endFreezeEarly(gymId, input) {
      const a = await staff(gymId, "memberships.freeze");
      const e = rt.parse(endFreezeEarlySchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const freeze = d.membershipAdjustments.find((x) => x.id === e.adjustmentId);
        if (!freeze) fail("NOT_FOUND");
        const m = findMembership(d, freeze.membershipId);
        const own = membershipsOf(d, m.memberId);
        applyChange(d, endFreezeEarly(ctx(a), { memberships: own, adjustments: adjustmentsOf(d, own) }, e.adjustmentId, e.endOn, e.reason));
        return toMembershipView(d, findMembership(d, m.id), a.today);
      });
    },

    async extend(gymId, input) {
      const a = await staff(gymId, "memberships.extend");
      const e = rt.parse(extendMembershipSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMembership(d, e.membershipId);
        const own = membershipsOf(d, m.memberId);
        applyChange(d, extendMembership(ctx(a), { memberships: own, adjustments: adjustmentsOf(d, own) }, m.id, e.days, e.reason));
        return toMembershipView(d, findMembership(d, m.id), a.today);
      });
    },

    async cancel(gymId, input) {
      const a = await staff(gymId, "memberships.cancel");
      const c = rt.parse(cancelMembershipSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const m = findMembership(d, c.membershipId);
        const own = membershipsOf(d, m.memberId);
        applyChange(d, cancelMembership(ctx(a), { memberships: own, adjustments: adjustmentsOf(d, own) }, m.id, c.reason));
        return toMembershipView(d, findMembership(d, m.id), a.today);
      });
    },

    async validity(gymId, memberId, on) {
      await rt.enter();
      const a = rt.actor(gymId);
      const id = rt.parse(memberIdSchema, memberId);
      const day = rt.parse(isoDateSchema, on) as IsoDate;
      canSee(a, id);
      const d = rt.data();
      findMember(d, id);
      return copy(validityOf(d, id, day));
    },

    async listForMember(gymId, memberId) {
      await rt.enter();
      const a = rt.actor(gymId);
      const id = rt.parse(memberIdSchema, memberId);
      canSee(a, id);
      const d = rt.data();
      findMember(d, id);
      return membershipViews(d, id, a.today);
    },

    async myMemberships(gymId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!a.member) fail("NOT_A_MEMBER");
      // AU-3: an inactive member sees only their profile.
      if (a.member.status !== "active") fail("MEMBER_INACTIVE");
      return membershipViews(rt.data(), a.member.id, a.today);
    },

    async listExpiring(gymId, days) {
      const a = await staff(gymId, "memberships.view");
      const d = rt.data();
      const window = days ?? d.settings.expiringSoonDays;
      if (!Number.isInteger(window) || window < 1 || window > 180) fail("VALIDATION", { days: window });
      const last = addDays(a.today, window);
      const rows: ExpiringMembership[] = [];
      for (const member of d.members) {
        if (member.status !== "active" || member.anonymizedAt !== null || member.isTest) continue;
        // A-12: the member's latest membership ends in the window, so nothing is queued after it.
        const latest = latestMembership(membershipsOf(d, member.id));
        if (!latest || latest.effectiveEndDate < a.today || latest.effectiveEndDate > last) continue;
        rows.push({
          memberId: member.id,
          memberCode: member.memberCode,
          fullName: member.fullName,
          membershipId: latest.id,
          planName: latest.planSnapshot.name,
          effectiveEndDate: latest.effectiveEndDate,
          daysLeft: daysBetween(a.today, latest.effectiveEndDate) + 1,
        });
      }
      return copy(rows.sort((x, y) => (x.effectiveEndDate === y.effectiveEndDate ? x.fullName.localeCompare(y.fullName) : x.effectiveEndDate < y.effectiveEndDate ? -1 : 1)));
    },
  };
}
