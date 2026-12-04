// Plan seed data. Server-safe and deterministic.
//
// Two separate uses, never mixed (FRONTEND-DATA-STRATEGY §2, C-49):
// - `publicPlans` feeds PublicSiteService on the server. Prices are null until the owner
//   publishes the catalogue (Q-02), so the website says "Ask at reception".
// - `demoPlanPrices` exist only so the browser demo can sell memberships. They are invented,
//   round and labelled demo prices (C-51), and never reach the public website.

import type { MembershipPlan, PlanDiscount, PublicPlan } from "@/types/domain/memberships";
import type { Paise, PlanDiscountId, PlanId } from "@/types/primitives";
import { GYM_ID } from "./gym";

export const PLAN_IDS = {
  monthly: "0b8f1f3e-7a2d-4c61-8e0f-5a1d2c3b4e01" as PlanId,
  quarterly: "0b8f1f3e-7a2d-4c61-8e0f-5a1d2c3b4e03" as PlanId,
  halfYearly: "0b8f1f3e-7a2d-4c61-8e0f-5a1d2c3b4e06" as PlanId,
  annual: "0b8f1f3e-7a2d-4c61-8e0f-5a1d2c3b4e12" as PlanId,
} as const;

/** The catalogue as the website shows it: example names and lengths, no prices (CONTENT-PLACEHOLDERS). */
export const publicPlans: readonly PublicPlan[] = [
  { id: PLAN_IDS.monthly, name: "Monthly", description: null, durationUnit: "month", durationValue: 1, price: null, isPlaceholder: true, highlight: false, features: ["Pay month to month"], sortOrder: 1 },
  { id: PLAN_IDS.quarterly, name: "Quarterly", description: null, durationUnit: "month", durationValue: 3, price: null, isPlaceholder: true, highlight: false, features: ["One payment for the season"], sortOrder: 2 },
  { id: PLAN_IDS.halfYearly, name: "Half-yearly", description: null, durationUnit: "month", durationValue: 6, price: null, isPlaceholder: true, highlight: false, features: ["Time to see real progress"], sortOrder: 3 },
  { id: PLAN_IDS.annual, name: "Annual", description: null, durationUnit: "month", durationValue: 12, price: null, isPlaceholder: true, highlight: false, features: ["A full year of training"], sortOrder: 4 },
];

const rupees = (r: number) => (r * 100) as Paise;

/** DEMO ONLY (C-51): invented round prices and freeze limits for the browser demo. Not the gym's. */
export const demoPlanTerms: Record<PlanId, { price: Paise; maxFreezeDays: number; maxFreezeCount: number }> = {
  [PLAN_IDS.monthly]: { price: rupees(1_000), maxFreezeDays: 0, maxFreezeCount: 0 },
  [PLAN_IDS.quarterly]: { price: rupees(2_500), maxFreezeDays: 7, maxFreezeCount: 1 },
  [PLAN_IDS.halfYearly]: { price: rupees(4_500), maxFreezeDays: 15, maxFreezeCount: 2 },
  [PLAN_IDS.annual]: { price: rupees(8_000), maxFreezeDays: 30, maxFreezeCount: 3 },
};

/** The plans as browser demo state: the public catalogue plus demo prices. */
export const demoPlans = (): MembershipPlan[] =>
  publicPlans.map((p) => ({ ...p, gymId: GYM_ID, isPublic: true, isActive: true, features: [...p.features], ...demoPlanTerms[p.id] }));

export const demoPlanDiscounts = (): PlanDiscount[] => [
  {
    id: "5c2e9a71-1d4b-4f0a-b3c6-7e8d9f0a1b01" as PlanDiscountId,
    planId: PLAN_IDS.annual,
    label: "Demo preset: 10% off",
    isActive: true,
    kind: "percent",
    value: 10,
  },
];
