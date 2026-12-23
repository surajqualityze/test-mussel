// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B),
// where these are constraints and functions.
//
// Business-rule invariants of a whole demo dataset, checked with the same mock rules the demo
// uses. The seed must pass them (C-52), and F2e's import validation reuses this function after
// its record-level schema checks. Returns problems as readable strings; empty means consistent.

import type { AttendanceSession } from "@/types/domain/attendance";
import type { Membership } from "@/types/domain/memberships";
import { addDays, gymDate, isBefore, membershipEndDate, rangesOverlap } from "../rules/calendar";
import { creditFor } from "../rules/daily-credits";
import { effectiveEndOf } from "../rules/membership-status";
import { membershipBalance } from "../rules/payments";
import { receiptGaps } from "../rules/receipts";
import type { DemoData } from "./records";

export function checkDemoInvariants(data: DemoData): string[] {
  const problems: string[] = [];
  const say = (msg: string) => problems.push(msg);
  const members = new Set(data.members.map((m) => m.id as string));
  const memberships = new Map(data.memberships.map((m) => [m.id as string, m]));

  // Memberships: references, term arithmetic (MS-1, MS-3), price (MS-10) and no overlaps (MS-4).
  const byMember = new Map<string, Membership[]>();
  for (const m of data.memberships) {
    if (!members.has(m.memberId)) say(`membership ${m.id}: unknown member`);
    byMember.set(m.memberId, [...(byMember.get(m.memberId) ?? []), m]);
    const own = data.membershipAdjustments.filter((a) => a.membershipId === m.id);
    const shifted = own.filter((a) => a.kind === "shift").reduce((s, a) => s + a.daysDelta, 0);
    const originalStart = addDays(m.startDate, -shifted);
    if (membershipEndDate(originalStart, m.planSnapshot.durationUnit, m.planSnapshot.durationValue) !== m.endDate) say(`membership ${m.id}: end date doesn't follow MS-1`);
    if (effectiveEndOf(m, own) !== m.effectiveEndDate) say(`membership ${m.id}: effective end doesn't match its adjustments (MS-3)`);
    const changes = own.filter((row) => row.kind === "plan_change");
    const adjustment = changes[0];
    if (m.effectiveEndDate < m.endDate && !adjustment) say(`membership ${m.id}: effective end before end`);
    if (adjustment) {
      const targets = data.memberships.filter((next) => next.changedFromId === m.id);
      if (changes.length !== 1 || adjustment.daysDelta > 0 || m.effectiveEndDate < m.startDate ||
          targets.length !== 1 || targets[0].memberId !== m.memberId || targets[0].planId === m.planId ||
          targets[0].startDate !== addDays(m.effectiveEndDate, 1)) say(`membership ${m.id}: invalid plan change`);
    }
    if (m.finalPrice !== m.listPrice - m.discountAmount || m.finalPrice < 0 || m.discountAmount > m.listPrice) say(`membership ${m.id}: price doesn't add up (MS-10)`);
  }
  for (const [member, list] of byMember) {
    const live = list.filter((m) => m.cancelledAt === null);
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++)
        if (rangesOverlap(live[i].startDate, live[i].effectiveEndDate, live[j].startDate, live[j].effectiveEndDate)) say(`member ${member}: overlapping memberships (MS-4)`);
  }
  for (const a of data.membershipAdjustments) if (!memberships.has(a.membershipId)) say(`adjustment ${a.id}: unknown membership`);

  // Payments: references, reversals (PY-5), balances (PY-8) and receipt numbering (PY-7).
  const payments = new Map(data.payments.map((p) => [p.id as string, p]));
  const reversalsOf = new Map<string, number>();
  for (const p of data.payments) {
    const m = memberships.get(p.membershipId);
    if (!m || m.memberId !== p.memberId) say(`payment ${p.id}: unknown membership or wrong member`);
    if (!Number.isInteger(p.amount) || p.amount <= 0) say(`payment ${p.id}: amount must be whole paise > 0`);
    if (p.kind === "reversal") {
      const original = payments.get(p.reversesPaymentId);
      if (!original || original.kind === "reversal" || original.amount !== p.amount) say(`reversal ${p.id}: doesn't match a reversible original`);
      reversalsOf.set(p.reversesPaymentId, (reversalsOf.get(p.reversesPaymentId) ?? 0) + 1);
    }
  }
  for (const [id, n] of reversalsOf) if (n > 1) say(`payment ${id}: reversed ${n} times`);
  for (const m of data.memberships) {
    const b = membershipBalance(m, data.payments);
    if (b.netPaid < 0) say(`membership ${m.id}: refunds exceed payments (PY-4)`);
  }
  for (const gap of receiptGaps(data.payments, data.settings.receiptPrefix)) say(`receipts: ${gap}`);
  for (const [key, value] of Object.entries(data.counters)) {
    if (!key.startsWith("receipt:")) continue;
    const fy = key.slice("receipt:".length);
    const issued = data.payments.filter((p) => (p.kind === "payment" || p.kind === "refund") && p.receiptNumber.split("/")[1] === fy).length;
    if (issued !== value) say(`counter ${key} is ${value}, but ${issued} receipts were issued`);
  }
  if (data.counters.member !== data.members.length) say("member counter doesn't match the member count");

  // Attendance: gym day (BR-1), one open session (BR-2), no overlaps (BR-15), credits (BR-3/4).
  const sessionsByMember = new Map<string, AttendanceSession[]>();
  for (const s of data.sessions) {
    if (!members.has(s.memberId)) say(`session ${s.id}: unknown member`);
    if (gymDate(s.checkInAt) !== s.gymDate) say(`session ${s.id}: gym date isn't the local date of check-in`);
    if (s.checkOutAt !== null && isBefore(s.checkOutAt, s.checkInAt)) say(`session ${s.id}: checks out before it checks in`);
    if ((s.status === "completed" || s.status === "auto_closed") && (s.checkOutAt === null || s.checkOutSource === null)) say(`session ${s.id}: closed without a check-out time and source (BR-11)`);
    if (s.status === "auto_closed" && (s.checkOutSource !== "system_auto" || s.autoClosedAt === null)) say(`session ${s.id}: auto-closed without system_auto`);
    sessionsByMember.set(s.memberId, [...(sessionsByMember.get(s.memberId) ?? []), s]);
  }
  for (const [member, list] of sessionsByMember) {
    const live = list.filter((s) => s.status !== "voided");
    if (live.filter((s) => s.status === "open").length > 1) say(`member ${member}: more than one open session (BR-2)`);
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const [a, b] = [live[i], live[j]];
        if (a.checkOutAt && b.checkOutAt && isBefore(a.checkInAt, b.checkOutAt) && isBefore(b.checkInAt, a.checkOutAt)) say(`member ${member}: overlapping sessions (BR-15)`);
      }
  }
  const expected = new Map<string, string>();
  for (const s of data.sessions) {
    const credit = creditFor(data.sessions, s.memberId, s.gymDate);
    if (credit) expected.set(`${s.memberId}|${s.gymDate}`, credit.firstSessionId);
  }
  const seen = new Set<string>();
  for (const c of data.dailyCredits) {
    const key = `${c.memberId}|${c.gymDate}`;
    if (seen.has(key)) say(`credit ${key}: more than one credit for a day (BR-3)`);
    seen.add(key);
    if (expected.get(key) !== c.firstSessionId) say(`credit ${key}: not from the first non-voided session (BR-4)`);
  }
  for (const key of expected.keys()) if (!seen.has(key)) say(`credit ${key}: missing`);

  return problems;
}
