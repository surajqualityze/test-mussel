// Plans, memberships and adjustments (DATABASE-SCHEMA §5, MEMBERSHIPS).
// Dates and statuses are computed by the database in Phase 1B. In Phase 1A the mock rules emulate
// them for the UI only (FRONTEND-DATA-STRATEGY §6); these types describe the results either way.

import type { AdjustmentKind, DiscountKind, DurationUnit, MembershipStatus } from "@/types/enums";
import type {
  GymId,
  IsoDate,
  IsoInstant,
  MemberCode,
  MemberId,
  MembershipAdjustmentId,
  MembershipId,
  Paise,
  PlanDiscountId,
  PlanId,
  UserId,
} from "@/types/primitives";

export interface MembershipPlan {
  id: PlanId;
  gymId: GymId;
  name: string;
  description: string | null;
  durationUnit: DurationUnit;
  durationValue: number;
  /** Null = "Ask at reception": the plan can't be sold until a price is set (MS-11). */
  price: Paise | null;
  maxFreezeDays: number;
  maxFreezeCount: number;
  isPublic: boolean;
  isActive: boolean;
  isPlaceholder: boolean;
  /** "Most popular", set by the owner, never inferred. */
  highlight: boolean;
  features: string[];
  sortOrder: number;
}

/** A preset discount any seller may apply (A-22). Percent is 0–100; amount is paise. */
export type PlanDiscount = { id: PlanDiscountId; planId: PlanId; label: string; isActive: boolean } & (
  | { kind: "percent"; value: number }
  | { kind: "amount"; value: Paise }
);

/**
 * `public_plans(gym_slug)`: what the website may show. Server-safe, deterministic data
 * (FRONTEND-DATA-STRATEGY §2), never browser demo state.
 */
export type PublicPlan = Pick<
  MembershipPlan,
  "id" | "name" | "description" | "durationUnit" | "durationValue" | "price" | "isPlaceholder" | "highlight" | "features" | "sortOrder"
>;

/** Plan terms frozen at sale (A-20). Price is never null here: unpriced plans can't be sold. */
export interface PlanSnapshot {
  name: string;
  durationUnit: DurationUnit;
  durationValue: number;
  price: Paise;
  maxFreezeDays: number;
  maxFreezeCount: number;
}

export interface AppliedDiscount {
  kind: DiscountKind;
  /** Percent 0–100, or paise for `amount`. */
  value: number;
  presetId: PlanDiscountId | null;
  /** Required for custom discounts (MS-10). */
  reason: string | null;
}

export interface Membership {
  id: MembershipId;
  gymId: GymId;
  memberId: MemberId;
  planId: PlanId;
  planSnapshot: PlanSnapshot;
  startDate: IsoDate;
  /** Computed once at sale: calendar months (A-01) or days. */
  endDate: IsoDate;
  /** endDate + freezes + extensions + shifts; changed only by adjustments. */
  effectiveEndDate: IsoDate;
  listPrice: Paise;
  discount: AppliedDiscount | null;
  discountAmount: Paise;
  finalPrice: Paise;
  renewedFromId: MembershipId | null;
  changedFromId?: MembershipId;
  cancelledAt: IsoInstant | null;
  cancelledBy: UserId | null;
  cancelReason: string | null;
  soldBy: UserId;
  createdAt: IsoInstant;
}

/** Append-only change to a membership's term. */
export interface MembershipAdjustment {
  id: MembershipAdjustmentId;
  membershipId: MembershipId;
  kind: AdjustmentKind;
  /** Inclusive range, for `freeze`. */
  freezeStart: IsoDate | null;
  freezeEnd: IsoDate | null;
  /** `freeze_end_early` → the freeze it shortens; `shift` → the adjustment that caused it. */
  relatedAdjustmentId: MembershipAdjustmentId | null;
  /** + extends, − shortens. */
  daysDelta: number;
  reason: string;
  createdBy: UserId;
  createdAt: IsoInstant;
}

/** `member_validity(member, on)`: the governing membership and its status on a date. */
export type MemberValidity =
  | { status: "none"; membershipId: null; planName: null; effectiveEndDate: null; daysLeft: null; graceUntil: null; frozenUntil: null; startsOn: null }
  | {
      status: MembershipStatus;
      membershipId: MembershipId;
      planName: string;
      effectiveEndDate: IsoDate;
      /** Days from the date asked about to the effective end, inclusive; 0 or less once past. */
      daysLeft: number;
      /** Last day of grace when status is `grace`. */
      graceUntil: IsoDate | null;
      /** Freeze end when status is `frozen`. */
      frozenUntil: IsoDate | null;
      /** Start date when status is `upcoming`. */
      startsOn: IsoDate | null;
    };

/** `preview_membership`: the computed result of a sale, before anything is written. */
export interface MembershipPreview {
  planSnapshot: PlanSnapshot;
  startDate: IsoDate;
  endDate: IsoDate;
  listPrice: Paise;
  discountAmount: Paise;
  finalPrice: Paise;
  /** True when the start is more than 7 days back (needs `memberships.backdate_start`, MS-12). */
  isBackdated: boolean;
  /** Set when this sale renews an earlier membership (C-10). */
  renewsMembershipId: MembershipId | null;
}

/** A membership with its derived state, as shown on the member's Memberships tab. */
export interface MembershipView extends Membership {
  status: MembershipStatus;
  adjustments: MembershipAdjustment[];
  freezeDaysUsed: number;
  freezeCountUsed: number;
}

/** `list_expiring`: latest membership ends within the window and nothing follows it (A-12). */
export interface ExpiringMembership {
  memberId: MemberId;
  memberCode: MemberCode;
  fullName: string;
  membershipId: MembershipId;
  planName: string;
  effectiveEndDate: IsoDate;
  daysLeft: number;
}
