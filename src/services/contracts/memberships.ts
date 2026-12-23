// MembershipsService (`preview/sell/renew/freeze/extend/cancel_membership`, `member_validity`;
// MEMBERSHIPS, API-ARCHITECTURE §1 Memberships).
//
// The rules (calendar-month end dates A-01, inclusive validity MS-2, freezes MS-7, successor
// shifts MS-8, renewal start C-10/MS-5, status derivation MS-6) are computed by the service, not
// by these schemas. In Phase 1A the demo service emulates them for the UI only; the database is
// the authority from Phase 1B.

import { z } from "zod";
import { membershipRequestSchema } from "./member-account";
import { discountKinds } from "@/types/enums";
import type {
  ExpiringMembership,
  Membership,
  MembershipPreview,
  MembershipView,
  MemberValidity,
} from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { GymId, IsoDate, MemberCode, MemberId } from "@/types/primitives";
import {
  daysFrom,
  idempotencyKeySchema,
  isoDateSchema,
  memberIdSchema,
  membershipAdjustmentIdSchema,
  membershipIdSchema,
  planDiscountIdSchema,
  planIdSchema,
  reasonSchema,
  textSchema,
} from "./common";
import { paymentDetailsSchema } from "./payments";

/**
 * MS-10: a preset any seller may apply, or a custom discount (`membership.discount.custom`) with
 * a reason of 5–200 characters. "Discount ≤ list price" needs the plan's price, so the service
 * checks it (VALIDATION on `discount`).
 */
export const discountInputSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("preset"), presetId: planDiscountIdSchema }),
  z
    .object({
      type: z.literal("custom"),
      kind: z.enum(discountKinds),
      /** Percent 0–100, or paise for `amount`. */
      value: z.number().min(0),
      reason: reasonSchema(5, 200),
    })
    .refine((d) => (d.kind === "percent" ? d.value <= 100 : Number.isInteger(d.value)), {
      error: "Enter a percentage from 0 to 100, or a whole amount.",
      path: ["value"],
    }),
]);
export type DiscountInput = z.output<typeof discountInputSchema>;

const saleTerms = {
  memberId: memberIdSchema,
  planId: planIdSchema,
  discount: discountInputSchema.nullish().transform((v) => v ?? null),
};

/** `preview_membership`: start date required for a first sale. */
export const previewMembershipSchema = z.object({
  ...saleTerms,
  /** Omit for a renewal: the service picks the day after the latest effective end (C-10). */
  startDate: isoDateSchema.nullish().transform((v) => v ?? null),
});
export type PreviewMembershipInput = z.output<typeof previewMembershipSchema>;

const initialPaymentSchema = paymentDetailsSchema.nullish().transform((v) => v ?? null);

/** `sell_membership`: MEMBERSHIP_OVERLAP, PLAN_INACTIVE, PRICE_NOT_SET, DISCOUNT_FORBIDDEN, START_DATE_BACKDATED. */
export const sellMembershipSchema = z.object({
  ...saleTerms,
  startDate: isoDateSchema,
  /** Optional first payment recorded with the sale (issues a receipt). */
  initialPayment: initialPaymentSchema,
  idempotencyKey: idempotencyKeySchema,
});
export type SellMembershipInput = z.output<typeof sellMembershipSchema>;

/** `renew_membership`: start = day after the latest effective end, or a chosen date if lapsed (A-02). */
export const renewMembershipSchema = z.object({
  ...saleTerms,
  startDate: isoDateSchema.nullish().transform((v) => v ?? null),
  initialPayment: initialPaymentSchema,
  idempotencyKey: idempotencyKeySchema,
});
export type RenewMembershipInput = z.output<typeof renewMembershipSchema>;

/** MS-12: a start date may be up to 90 days ahead. Backdating > 7 days is a permission the service checks. */
export const startWithin90Days = <S extends z.ZodType<{ startDate: IsoDate | null }>>(schema: S, today: IsoDate) =>
  schema.refine((v) => v.startDate === null || v.startDate <= daysFrom(today, 90), {
    error: "A membership can start at most 90 days from today.",
    path: ["startDate"],
  });

/** MS-7: inclusive range; limits, term and overlap are checked by the service. */
export const freezeMembershipSchema = z
  .object({
    membershipId: membershipIdSchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    reason: reasonSchema(),
    /** Owner only (`memberships.freeze_override_limits`). */
    overrideLimits: z.boolean().default(false),
  })
  .refine((f) => f.endDate >= f.startDate, { error: "The freeze must end on or after its start.", path: ["endDate"] });
export type FreezeMembershipInput = z.output<typeof freezeMembershipSchema>;

export const endFreezeEarlySchema = z.object({
  adjustmentId: membershipAdjustmentIdSchema,
  /** The new last frozen day. */
  endOn: isoDateSchema,
  reason: reasonSchema(),
});
export type EndFreezeEarlyInput = z.output<typeof endFreezeEarlySchema>;

export const extendMembershipSchema = z.object({
  membershipId: membershipIdSchema,
  days: z.number().int().min(1, { error: "Extend by at least 1 day." }).max(365, { error: "Extend by at most 365 days." }),
  reason: reasonSchema(),
});
export type ExtendMembershipInput = z.output<typeof extendMembershipSchema>;

export const cancelMembershipSchema = z.object({ membershipId: membershipIdSchema, reason: reasonSchema(5, 300) });
export type CancelMembershipInput = z.output<typeof cancelMembershipSchema>;

/** The cancel dialog: the same input plus typing the member code to confirm (MEMBERSHIPS §8). */
export const cancelMembershipFormSchema = (memberCode: MemberCode) =>
  cancelMembershipSchema
    .extend({ confirmCode: textSchema(1, 20, "Member code") })
    .refine((v) => v.confirmCode.toUpperCase() === memberCode, {
      error: `Type ${memberCode} to confirm.`,
      path: ["confirmCode"],
    });

export interface MembershipSale {
  membership: Membership;
  /** The first payment, when one was recorded with the sale. */
  payment: Payment | null;
}

export const changePlanSchema = z.object({
  membershipId: membershipIdSchema,
  expectedEnd: isoDateSchema,
  endOn: isoDateSchema,
  planId: planIdSchema,
  discount: discountInputSchema.nullable(),
});
export type ChangePlan = z.output<typeof changePlanSchema>;
export const confirmPlanSchema = changePlanSchema.extend({ reason: reasonSchema(5, 200), expectedPrice: z.number().int().nonnegative() });

export const reviewSchema = z.object({
  memberId: memberIdSchema,
  request: membershipRequestSchema,
  approve: z.boolean(),
  reason: reasonSchema(),
  overrideLimits: z.boolean(),
});
export type RequestReview = z.output<typeof reviewSchema>;
export interface MembershipsService {
  requests(gymId: GymId): Promise<Pick<RequestReview, "memberId" | "request">[]>;
  review(gymId: GymId, input: RequestReview): Promise<void>;
  previewChange(gymId: GymId, input: ChangePlan): Promise<MembershipPreview>;
  changePlan(gymId: GymId, input: z.output<typeof confirmPlanSchema>): Promise<MembershipSale>;
  /** No writes. */
  preview(gymId: GymId, input: PreviewMembershipInput): Promise<MembershipPreview>;
  sell(gymId: GymId, input: SellMembershipInput): Promise<MembershipSale>;
  renew(gymId: GymId, input: RenewMembershipInput): Promise<MembershipSale>;
  /** FREEZE_LIMIT_EXCEEDED, FREEZE_OUTSIDE_TERM, FREEZE_OVERLAP, FREEZE_BACKDATED. Shifts later memberships (MS-8). */
  freeze(gymId: GymId, input: FreezeMembershipInput): Promise<MembershipView>;
  endFreezeEarly(gymId: GymId, input: EndFreezeEarlyInput): Promise<MembershipView>;
  extend(gymId: GymId, input: ExtendMembershipInput): Promise<MembershipView>;
  /** Keeps every row; outstanding becomes 0 (MS-13). */
  cancel(gymId: GymId, input: CancelMembershipInput): Promise<MembershipView>;
  /** `member_validity(member, on)`. Staff, or the member for themself. */
  validity(gymId: GymId, memberId: MemberId, on: IsoDate): Promise<MemberValidity>;
  /** Newest first, with derived status and adjustments. */
  listForMember(gymId: GymId, memberId: MemberId): Promise<MembershipView[]>;
  /** The signed-in member's own memberships. */
  myMemberships(gymId: GymId): Promise<MembershipView[]>;
  /** Defaults to the gym's `expiringSoonDays` (A-12). */
  listExpiring(gymId: GymId, days?: number): Promise<ExpiringMembership[]>;
}
