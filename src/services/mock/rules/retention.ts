// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// The database version is `report_retention`. Pure functions only: the Reports service stays
// contract-only in Phase 1A (C-49, C-52).
//
// Renewal and churn for a month (A-13, BUSINESS-ANALYTICS §5): a membership ending in the month
// counts as renewed when the member's next non-cancelled membership starts within
// `renewal_window_days` after its effective end (day 30 included, C-52). Churn is shown only once
// the month's window has fully passed; before that it is "pending".

import type { Membership } from "@/types/domain/memberships";
import type { IsoDate, MembershipId } from "@/types/primitives";
import { addDays, daysBetween, monthEnd, monthStart } from "./calendar";

export interface MonthRetention {
  month: string;
  /** Ending memberships: one per member, the latest non-cancelled one ending in the month. */
  ending: MembershipId[];
  renewed: MembershipId[];
  /** renewed ÷ ending; null when nothing ended. */
  renewalRate: number | null;
  /** 1 − renewal rate; null while pending or when nothing ended. */
  churnRate: number | null;
  /** True until `today` is past the month end + window. */
  pending: boolean;
}

/** True when `next` starts 1…window days after `previous`'s effective end. */
export function isRenewal(previous: Pick<Membership, "effectiveEndDate">, next: Pick<Membership, "startDate">, windowDays: number): boolean {
  const gap = daysBetween(previous.effectiveEndDate, next.startDate);
  return gap >= 1 && gap <= windowDays;
}

/** `month` is any date in the month. */
export function monthRetention(memberships: readonly Membership[], month: IsoDate, today: IsoDate, windowDays: number): MonthRetention {
  const from = monthStart(month);
  const to = monthEnd(month);
  const live = memberships.filter((m) => m.cancelledAt === null);
  const latestEnding = new Map<string, Membership>();
  for (const m of live) {
    if (m.effectiveEndDate < from || m.effectiveEndDate > to) continue;
    const seen = latestEnding.get(m.memberId);
    if (!seen || m.effectiveEndDate > seen.effectiveEndDate) latestEnding.set(m.memberId, m);
  }
  const ending = [...latestEnding.values()];
  const renewed = ending.filter((e) => live.some((n) => n.memberId === e.memberId && n.id !== e.id && isRenewal(e, n, windowDays)));
  const pending = today <= addDays(to, windowDays);
  const renewalRate = ending.length ? renewed.length / ending.length : null;
  return {
    month: from.slice(0, 7),
    ending: ending.map((m) => m.id),
    renewed: renewed.map((m) => m.id),
    renewalRate,
    churnRate: pending || renewalRate === null ? null : 1 - renewalRate,
    pending,
  };
}
