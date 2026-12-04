// PlansService: the plan catalogue staff manage (`plans.manage`, MEMBERSHIPS §3).
//
// BROWSER DEMO STATE in Phase 1A, for admin and member screens only. The public website reads
// plans through PublicSiteService (server-safe fixtures), so edits here never reach it
// (FRONTEND-DATA-STRATEGY §2).

import { z } from "zod";
import { durationUnits } from "@/types/enums";
import type { MembershipPlan, PlanDiscount } from "@/types/domain/memberships";
import type { GymId, PlanId } from "@/types/primitives";
import { optionalTextSchema, paiseOrZeroSchema, paiseSchema, planDiscountIdSchema, planIdSchema, textSchema } from "./common";

/** Plan prices up to ₹10,00,000, the payment ceiling (OFFLINE-PAYMENTS §8). */
const MAX_PLAN_RUPEES = 1_000_000;

export const planSchema = z
  .object({
    name: textSchema(2, 60, "Plan name"),
    description: optionalTextSchema(300, "Description"),
    durationUnit: z.enum(durationUnits),
    durationValue: z.number().int().positive(),
    /** Null = "Ask at reception"; such a plan can't be sold (MS-11). */
    price: paiseOrZeroSchema(MAX_PLAN_RUPEES).nullable(),
    maxFreezeDays: z.number().int().min(0).max(365),
    maxFreezeCount: z.number().int().min(0).max(12),
    isPublic: z.boolean(),
    highlight: z.boolean(),
    features: z.array(textSchema(1, 80, "Feature")).max(8),
    sortOrder: z.number().int().min(0),
  })
  .refine((p) => (p.durationUnit === "month" ? p.durationValue <= 24 : p.durationValue <= 730), {
    error: "Duration is too long.",
    path: ["durationValue"],
  });
export type PlanInput = z.output<typeof planSchema>;

export const updatePlanSchema = z.object({ planId: planIdSchema, plan: planSchema });
export type UpdatePlanInput = z.output<typeof updatePlanSchema>;

export const setPlanActiveSchema = z.object({ planId: planIdSchema, isActive: z.boolean() });
export type SetPlanActiveInput = z.output<typeof setPlanActiveSchema>;

/** Preset discounts (A-22): percent 1–100, or a fixed amount. */
export const planDiscountSchema = z.object({
  id: planDiscountIdSchema.optional(),
  label: textSchema(2, 40, "Label"),
  isActive: z.boolean(),
  discount: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("percent"), value: z.number().gt(0).max(100) }),
    z.object({ kind: z.literal("amount"), value: paiseSchema(MAX_PLAN_RUPEES) }),
  ]),
});
export const setPlanDiscountsSchema = z.object({ planId: planIdSchema, discounts: z.array(planDiscountSchema).max(10) });
export type SetPlanDiscountsInput = z.output<typeof setPlanDiscountsSchema>;

export interface PlansService {
  /** Active and inactive plans, in sort order. */
  list(gymId: GymId): Promise<MembershipPlan[]>;
  create(gymId: GymId, input: PlanInput): Promise<MembershipPlan>;
  /** Changes apply to future sales only; sold memberships keep their snapshot (A-20). */
  update(gymId: GymId, input: UpdatePlanInput): Promise<MembershipPlan>;
  /** Plans are never deleted once sold; they are deactivated. */
  setActive(gymId: GymId, input: SetPlanActiveInput): Promise<MembershipPlan>;
  discounts(gymId: GymId, planId: PlanId): Promise<PlanDiscount[]>;
  setDiscounts(gymId: GymId, input: SetPlanDiscountsInput): Promise<PlanDiscount[]>;
}
