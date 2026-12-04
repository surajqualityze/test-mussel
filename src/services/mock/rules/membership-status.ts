// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Membership term and status (MEMBERSHIPS MS-2, MS-3, MS-6; DATABASE-SCHEMA §5). Status is
// computed on every read from the current grace setting, so a grace change applies at once.

import type { MemberValidity, Membership, MembershipAdjustment } from "@/types/domain/memberships";
import type { MembershipStatus } from "@/types/enums";
import type { IsoDate, MembershipAdjustmentId } from "@/types/primitives";
import { addDays, daysBetween } from "./calendar";

export interface FreezeRange {
  id: MembershipAdjustmentId;
  start: IsoDate;
  /** Last frozen day after any early end. */
  end: IsoDate;
  days: number;
}

const forMembership = (m: Pick<Membership, "id">, adjustments: readonly MembershipAdjustment[]) =>
  adjustments.filter((a) => a.membershipId === m.id);

/** Freezes of a membership with early ends applied (MS-7: unused days return to the allowance). */
export function freezeRanges(m: Pick<Membership, "id">, adjustments: readonly MembershipAdjustment[]): FreezeRange[] {
  const own = forMembership(m, adjustments);
  return own
    .filter((a) => a.kind === "freeze" && a.freezeStart && a.freezeEnd)
    .map((f) => {
      const shortenedBy = own.filter((a) => a.kind === "freeze_end_early" && a.relatedAdjustmentId === f.id).reduce((s, a) => s + a.daysDelta, 0);
      const end = addDays(f.freezeEnd!, shortenedBy);
      return { id: f.id, start: f.freezeStart!, end, days: daysBetween(f.freezeStart!, end) + 1 };
    })
    .sort((a, b) => (a.start < b.start ? -1 : 1));
}

export function freezeUsage(m: Pick<Membership, "id">, adjustments: readonly MembershipAdjustment[]) {
  const ranges = freezeRanges(m, adjustments);
  return { daysUsed: ranges.reduce((s, r) => s + r.days, 0), countUsed: ranges.length };
}

/**
 * MS-3: effective end = end + Σ freeze days (net of early ends) + Σ extension days + Σ shift days.
 * Cancellation rows carry 0 days.
 */
export function effectiveEndOf(m: Pick<Membership, "id" | "endDate">, adjustments: readonly MembershipAdjustment[]): IsoDate {
  const delta = forMembership(m, adjustments)
    .filter((a) => a.kind !== "cancel")
    .reduce((s, a) => s + a.daysDelta, 0);
  return addDays(m.endDate, delta);
}

/** `membership_status(m, on_date, grace)`, in the schema's order. */
export function membershipStatus(
  m: Pick<Membership, "id" | "startDate" | "effectiveEndDate" | "cancelledAt">,
  adjustments: readonly MembershipAdjustment[],
  onDate: IsoDate,
  graceDays: number,
): MembershipStatus {
  if (m.cancelledAt !== null) return "cancelled";
  if (onDate < m.startDate) return "upcoming";
  if (freezeRanges(m, adjustments).some((r) => r.start <= onDate && onDate <= r.end)) return "frozen";
  if (onDate <= m.effectiveEndDate) return "active";
  if (onDate <= addDays(m.effectiveEndDate, graceDays)) return "grace";
  return "expired";
}

const NONE: MemberValidity = {
  status: "none",
  membershipId: null,
  planName: null,
  effectiveEndDate: null,
  daysLeft: null,
  graceUntil: null,
  frozenUntil: null,
  startsOn: null,
};

/**
 * `member_validity(member, on)`: the governing membership on a date and its status. Cancelled
 * memberships never govern. The governing one is, in order: the membership whose term covers the
 * date; else the most recent one that has started (grace or expired); else the next upcoming
 * one. So "renewed early, current expired yesterday, next starts tomorrow" is expired today
 * (QR-ATTENDANCE §10).
 */
export function memberValidity(
  memberships: readonly Membership[],
  adjustments: readonly MembershipAdjustment[],
  onDate: IsoDate,
  graceDays: number,
): MemberValidity {
  const live = memberships.filter((m) => m.cancelledAt === null);
  const covering = live.find((m) => m.startDate <= onDate && onDate <= m.effectiveEndDate);
  const started = live.filter((m) => m.startDate <= onDate).sort((a, b) => (a.effectiveEndDate < b.effectiveEndDate ? 1 : -1))[0];
  const upcoming = live.filter((m) => m.startDate > onDate).sort((a, b) => (a.startDate < b.startDate ? -1 : 1))[0];
  const m = covering ?? started ?? upcoming;
  if (!m) return NONE;
  const status = membershipStatus(m, adjustments, onDate, graceDays);
  const freeze = status === "frozen" ? freezeRanges(m, adjustments).find((r) => r.start <= onDate && onDate <= r.end) : undefined;
  return {
    status,
    membershipId: m.id,
    planName: m.planSnapshot.name,
    effectiveEndDate: m.effectiveEndDate,
    daysLeft: daysBetween(onDate, m.effectiveEndDate) + 1,
    graceUntil: status === "grace" ? addDays(m.effectiveEndDate, graceDays) : null,
    frozenUntil: freeze?.end ?? null,
    startsOn: status === "upcoming" ? m.startDate : null,
  };
}
