// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// PlansService on browser demo state (MEMBERSHIPS §3). `plans.manage` (owner) edits; plans are
// deactivated, never deleted; edits apply to future sales only, because each sold membership
// keeps its plan snapshot (A-20). Demo plans never reach the public website, which reads the
// server-safe `publicPlans` fixture (C-49). Members see active plans only (C-53 D6).

import { planDiscountIdSchema, planIdSchema } from "@/services/contracts/common";
import { planSchema, setPlanActiveSchema, setPlanDiscountsSchema, updatePlanSchema, type PlansService } from "@/services/contracts/plans";
import type { MembershipPlan, PlanDiscount } from "@/types/domain/memberships";
import type { PlanDiscountId, PlanId } from "@/types/primitives";
import { fail } from "../rules/fail";
import { copy, type Runtime } from "../runtime/context";
import type { DemoData } from "../store/records";

const bySortOrder = (a: MembershipPlan, b: MembershipPlan) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

function findPlan(d: DemoData, planId: PlanId): MembershipPlan {
  const plan = d.plans.find((p) => p.id === planId);
  if (!plan) fail("NOT_FOUND");
  return plan;
}

export function createMockPlansService(rt: Runtime): PlansService {
  async function manager(gymId: Parameters<PlansService["list"]>[0]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, "plans.manage");
    return a;
  }

  return {
    async list(gymId) {
      await rt.enter();
      const a = rt.actor(gymId);
      const plans = rt.data().plans;
      if (a.can("plans.manage") || a.can("memberships.view")) return copy(plans).sort(bySortOrder);
      // D6: a member reads the plans on sale, through memberships.view scoped to themself.
      if (a.session.memberId) return copy(plans.filter((p) => p.isActive)).sort(bySortOrder);
      fail("FORBIDDEN");
    },

    async create(gymId, input) {
      await manager(gymId);
      const plan = rt.parse(planSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const row: MembershipPlan = { id: rt.newId() as PlanId, gymId, ...plan, features: [...plan.features], isActive: true, isPlaceholder: false };
        d.plans.push(row);
        return copy(row);
      });
    },

    async update(gymId, input) {
      await manager(gymId);
      const { planId, plan } = rt.parse(updatePlanSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const current = findPlan(d, planId);
        // Sold memberships keep their snapshot (A-20): nothing else changes here.
        Object.assign(current, plan, { features: [...plan.features] });
        return copy(current);
      });
    },

    async setActive(gymId, input) {
      await manager(gymId);
      const { planId, isActive } = rt.parse(setPlanActiveSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const current = findPlan(d, planId);
        current.isActive = isActive;
        return copy(current);
      });
    },

    async discounts(gymId, planId) {
      await rt.enter();
      const a = rt.actor(gymId);
      rt.need(a, "plans.manage", "memberships.discount_preset");
      const id = rt.parse(planIdSchema, planId);
      const d = rt.data();
      findPlan(d, id);
      const all = d.planDiscounts.filter((x) => x.planId === id);
      // Sellers see the presets they can apply; the owner managing plans sees them all.
      return copy(a.can("plans.manage") ? all : all.filter((x) => x.isActive));
    },

    async setDiscounts(gymId, input) {
      await manager(gymId);
      const { planId, discounts } = rt.parse(setPlanDiscountsSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        findPlan(d, planId);
        const own = d.planDiscounts.filter((x) => x.planId === planId);
        const rows: PlanDiscount[] = discounts.map((x) => {
          if (x.id && !own.some((o) => o.id === x.id)) fail("NOT_FOUND", { discountId: x.id });
          const id = (x.id ?? rt.parse(planDiscountIdSchema, rt.newId())) as PlanDiscountId;
          return { id, planId, label: x.label, isActive: x.isActive, ...x.discount } as PlanDiscount;
        });
        // Presets are snapshotted into each sale (AppliedDiscount), so replacing them is safe.
        d.planDiscounts = [...d.planDiscounts.filter((x) => x.planId !== planId), ...rows];
        return copy(rows);
      });
    },
  };
}
