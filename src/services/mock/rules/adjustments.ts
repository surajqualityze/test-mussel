// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Changes to a membership's term, always as new append-only adjustment rows: freeze (MS-7,
// A-04), end a freeze early, extension, cancellation (MS-13), and the successor shift (MS-8,
// C-52). Pure: inputs are never mutated; the caller saves the returned rows.

import type { Membership, MembershipAdjustment } from "@/types/domain/memberships";
import type { AdjustmentKind } from "@/types/enums";
import type { IsoDate, IsoInstant, MembershipAdjustmentId, MembershipId, UserId } from "@/types/primitives";
import { addDays, daysBetween, inclusiveDays, rangesOverlap } from "./calendar";
import { fail, requireReason } from "./fail";
import { effectiveEndOf, freezeRanges, freezeUsage } from "./membership-status";

export const FREEZE_BACKDATE_DAYS = 7;

export interface AdjustContext {
  now: IsoInstant;
  actor: UserId;
  newId: () => string;
}

/** One member's memberships and all their adjustments. */
export interface TermState {
  memberships: readonly Membership[];
  adjustments: readonly MembershipAdjustment[];
}

export interface TermChange {
  /** Every membership of the member, with changed ones replaced. */
  memberships: Membership[];
  /** New adjustment rows, cause first. */
  added: MembershipAdjustment[];
}

function find(state: TermState, id: MembershipId): Membership {
  const m = state.memberships.find((x) => x.id === id);
  if (!m) fail("NOT_FOUND");
  return m;
}

function row(ctx: AdjustContext, membershipId: MembershipId, kind: AdjustmentKind, daysDelta: number, reason: string, extra: Partial<MembershipAdjustment> = {}): MembershipAdjustment {
  return {
    id: ctx.newId() as MembershipAdjustmentId,
    membershipId,
    kind,
    freezeStart: null,
    freezeEnd: null,
    relatedAdjustmentId: null,
    daysDelta,
    reason,
    createdBy: ctx.actor,
    createdAt: ctx.now,
    ...extra,
  };
}

/**
 * Applies a change to one membership's effective end, then shifts every later non-cancelled
 * membership of the member by the same delta: start date and effective end both move, so each
 * keeps its length and none overlap (MS-8, C-52). Each shifted membership gets a `shift` row
 * linked to the cause.
 */
function applyWithShift(ctx: AdjustContext, state: TermState, target: Membership, cause: MembershipAdjustment): TermChange {
  const delta = cause.daysDelta;
  const added = [cause];
  const all = [...state.adjustments, cause];
  const memberships = state.memberships.map((m) => {
    if (m.id === target.id) return { ...m, effectiveEndDate: effectiveEndOf(m, all) };
    if (delta === 0 || m.cancelledAt !== null || m.startDate <= target.startDate) return m;
    const shift = row(ctx, m.id, "shift", delta, cause.reason, { relatedAdjustmentId: cause.id });
    added.push(shift);
    all.push(shift);
    return { ...m, startDate: addDays(m.startDate, delta), effectiveEndDate: effectiveEndOf(m, all) };
  });
  return { memberships, added };
}

export interface FreezeInput {
  membershipId: MembershipId;
  start: IsoDate;
  end: IsoDate;
  reason: string;
  today: IsoDate;
  can: {
    /** Owner-only backdating up to 7 days (A-04). */
    backdateFreeze: boolean;
    /** `memberships.freeze_override_limits` (MS-7), reason required. */
    overrideFreezeLimits: boolean;
  };
  /** Set to exceed the plan's freeze limits with the override permission. */
  overrideReason?: string | null;
}

/** MS-7, A-04. */
export function freezeMembership(ctx: AdjustContext, state: TermState, input: FreezeInput): TermChange {
  const m = find(state, input.membershipId);
  const reason = requireReason(input.reason);
  if (m.cancelledAt !== null) fail("FREEZE_OUTSIDE_TERM");
  if (input.end < input.start) fail("VALIDATION", { freezeEnd: input.end });
  if (input.start < input.today) {
    const back = daysBetween(input.start, input.today);
    if (!input.can.backdateFreeze || back > FREEZE_BACKDATE_DAYS) fail("FREEZE_BACKDATED");
  }
  if (input.start < m.startDate || input.end > m.effectiveEndDate) fail("FREEZE_OUTSIDE_TERM", { startDate: m.startDate, effectiveEndDate: m.effectiveEndDate });
  if (freezeRanges(m, state.adjustments).some((r) => rangesOverlap(r.start, r.end, input.start, input.end))) fail("FREEZE_OVERLAP");

  const days = inclusiveDays(input.start, input.end);
  const used = freezeUsage(m, state.adjustments);
  const daysLeft = m.planSnapshot.maxFreezeDays - used.daysUsed;
  const countLeft = m.planSnapshot.maxFreezeCount - used.countUsed;
  if (days > daysLeft || countLeft < 1) {
    if (!input.can.overrideFreezeLimits) fail("FREEZE_LIMIT_EXCEEDED", { freezeDaysLeft: Math.max(daysLeft, 0), freezeCountLeft: Math.max(countLeft, 0) });
    requireReason(input.overrideReason);
  }
  const overrideNote = days > daysLeft || countLeft < 1 ? ` (limit override: ${input.overrideReason!.trim()})` : "";
  const cause = row(ctx, m.id, "freeze", days, reason + overrideNote, { freezeStart: input.start, freezeEnd: input.end });
  return applyWithShift(ctx, state, m, cause);
}

/**
 * End a freeze early: `lastFrozenDay` becomes the last frozen day; unused days return to the
 * allowance and the effective end (and successors) move back (MEMBERSHIPS §3).
 */
export function endFreezeEarly(ctx: AdjustContext, state: TermState, freezeId: MembershipAdjustmentId, lastFrozenDay: IsoDate, reason: string): TermChange {
  const freeze = state.adjustments.find((a) => a.id === freezeId && a.kind === "freeze");
  if (!freeze) fail("NOT_FOUND");
  const m = find(state, freeze.membershipId);
  const range = freezeRanges(m, state.adjustments).find((r) => r.id === freezeId)!;
  if (lastFrozenDay < range.start || lastFrozenDay >= range.end) fail("VALIDATION", { lastFrozenDay, freezeStart: range.start, freezeEnd: range.end });
  const cause = row(ctx, m.id, "freeze_end_early", -daysBetween(lastFrozenDay, range.end), requireReason(reason), { relatedAdjustmentId: freezeId });
  return applyWithShift(ctx, state, m, cause);
}

/** Extension: adds days to the effective end (MS-3) and shifts successors (MS-8). */
export function extendMembership(ctx: AdjustContext, state: TermState, membershipId: MembershipId, days: number, reason: string): TermChange {
  const m = find(state, membershipId);
  if (m.cancelledAt !== null) fail("VALIDATION", { membership: "cancelled" });
  if (!Number.isInteger(days) || days < 1) fail("VALIDATION", { days });
  return applyWithShift(ctx, state, m, row(ctx, m.id, "extension", days, requireReason(reason)));
}

/**
 * MS-13: cancelling keeps every row and sets outstanding to 0. Later memberships do **not**
 * move back (MEMBERSHIPS §10).
 */
export function cancelMembership(ctx: AdjustContext, state: TermState, membershipId: MembershipId, reason: string): TermChange {
  const m = find(state, membershipId);
  if (m.cancelledAt !== null) fail("VALIDATION", { membership: "cancelled" });
  const text = requireReason(reason);
  const cancelled: Membership = { ...m, cancelledAt: ctx.now, cancelledBy: ctx.actor, cancelReason: text };
  return {
    memberships: state.memberships.map((x) => (x.id === m.id ? cancelled : x)),
    added: [row(ctx, m.id, "cancel", 0, text)],
  };
}
