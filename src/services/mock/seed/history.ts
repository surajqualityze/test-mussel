// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo memberships and payments are not real sales or financial records.
//
// Membership, payment and attendance history for the browser demo (C-51, C-52). Every date,
// price, balance, receipt number and credit is produced by the mock rules, never by hand, so the
// seed always agrees with them; `checkDemoInvariants` verifies the result in tests.
// Deterministic: its own seeded random stream, relative to demo today.

import type { AttendanceAdjustment, AttendanceSession } from "@/types/domain/attendance";
import type { Membership, MembershipAdjustment, MembershipPlan } from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { PaymentMethod } from "@/types/enums";
import type { AttendanceAdjustmentId, AttendanceSessionId, IsoDate, IsoInstant, MembershipId, Paise, PaymentId, ReceiptNumber, UserId } from "@/types/primitives";
import { cancelMembership, freezeMembership, type AdjustContext } from "../rules/adjustments";
import { dayHours } from "../rules/attendance";
import { addDays, daysBetween, maxDate, minDate, zonedInstant } from "../rules/calendar";
import { creditFor } from "../rules/daily-credits";
import { memberValidity } from "../rules/membership-status";
import { previewSale, renewalStart } from "../rules/memberships";
import { checkPayment, checkRefund, checkReversal, checkWaiver, membershipBalance } from "../rules/payments";
import { nextReceiptNumber } from "../rules/receipts";
import type { DemoData, MemberRecord } from "../store/records";
import type { Rng } from "./prng";

/** Days of attendance history before demo today. */
export const ATTENDANCE_DAYS = 35;
/** DEMO ONLY: grace days in the demo settings, so the grace state can be reviewed (C-52 report). */
export const DEMO_GRACE_DAYS = 3;

const OWNER_CAN = { customDiscount: true, backdateStart: true };
const LEDGER_OWNER = { backdate: true, overpay: true, correct: true };
const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function seedHistory(data: DemoData, today: IsoDate, rng: Rng, staff: { owner: UserId; desk: UserId }): void {
  const plans = data.plans;
  const byDuration = (months: number) => plans.find((p) => p.durationUnit === "month" && p.durationValue === months)!;
  const memberships: Membership[] = [];
  const adjustments: MembershipAdjustment[] = [];
  const drafts: Payment[] = [];
  const at = (day: IsoDate, from = 7 * 60, to = 20 * 60) => zonedInstant(day, hhmm(rng.int(from, to)));
  const ctxOn = (day: IsoDate, actor: UserId): AdjustContext => ({ now: at(day), actor, newId: rng.uuid });
  const mine = (memberId: string) => memberships.filter((m) => m.memberId === memberId);
  const replace = (list: Membership[]) => {
    for (const m of list) memberships[memberships.findIndex((x) => x.id === m.id)] = m;
  };

  function sell(member: MemberRecord, plan: MembershipPlan, start: IsoDate, saleDay: IsoDate): Membership {
    const p = previewSale({ plan, memberships: mine(member.id), startDate: start, discount: null, today: saleDay, can: OWNER_CAN });
    const preset = plan.durationValue === 12 ? data.planDiscounts.find((d) => d.planId === plan.id && d.isActive) : undefined;
    const priced = preset ? previewSale({ plan, memberships: mine(member.id), startDate: start, discount: { source: "preset", preset }, today: saleDay, can: OWNER_CAN }) : p;
    const m: Membership = {
      id: rng.uuid() as MembershipId,
      gymId: member.gymId,
      memberId: member.id,
      planId: plan.id,
      planSnapshot: priced.planSnapshot,
      startDate: priced.startDate,
      endDate: priced.endDate,
      effectiveEndDate: priced.endDate,
      listPrice: priced.listPrice,
      discount: priced.discount,
      discountAmount: priced.discountAmount,
      finalPrice: priced.finalPrice,
      renewedFromId: priced.renewsMembershipId,
      cancelledAt: null,
      cancelledBy: null,
      cancelReason: null,
      soldBy: rng.chance(0.6) ? staff.desk : staff.owner,
      createdAt: at(saleDay),
    };
    memberships.push(m);
    return m;
  }

  function draft(m: Membership, kind: Payment["kind"], amount: number, paidOn: IsoDate, extra: { reason?: string; reverses?: PaymentId } = {}): Payment {
    const method: PaymentMethod = rng.pick(["cash", "cash", "upi", "upi", "bank_transfer"]);
    const base = {
      id: rng.uuid() as PaymentId,
      gymId: m.gymId,
      memberId: m.memberId,
      membershipId: m.id,
      amount: amount as Paise,
      paidOn,
      reason: extra.reason ?? null,
      notes: null,
      recordedBy: kind === "payment" && rng.chance(0.6) ? staff.desk : staff.owner,
      createdAt: at(paidOn, 7 * 60, 21 * 60),
      reversedByPaymentId: null,
    };
    const p: Payment =
      kind === "reversal"
        ? { ...base, kind, method: null, reference: null, receiptNumber: null, reversesPaymentId: extra.reverses! }
        : kind === "waiver"
          ? { ...base, kind, method: null, reference: null, receiptNumber: null, reversesPaymentId: null }
          : { ...base, kind, method, reference: method === "cash" ? null : `DEMO${rng.int(10_000_000, 99_999_999)}`, receiptNumber: "" as ReceiptNumber, reversesPaymentId: null };
    drafts.push(p);
    return p;
  }

  /** Pays at sale: in full, in part (settled later when the term is over), or not yet. */
  function payAtSale(m: Membership, saleDay: IsoDate) {
    const r = rng.next();
    const current = m.effectiveEndDate >= today;
    if (m.finalPrice === 0) return;
    if (r < 0.62 || (!current && r < 0.85)) {
      checkPayment(m, drafts, { amount: m.finalPrice, paidOn: saleDay, today: saleDay, can: LEDGER_OWNER });
      draft(m, "payment", m.finalPrice, saleDay);
    } else if (r < 0.88) {
      const part = Math.round((m.finalPrice * rng.int(30, 60)) / 100 / 50_000) * 50_000 || 50_000;
      draft(m, "payment", part, saleDay);
      const later = addDays(saleDay, rng.int(7, 21));
      if (!current && later <= today) {
        const rest = membershipBalance(m, drafts).outstanding;
        checkPayment(m, drafts, { amount: rest, paidOn: later, today: later, can: LEDGER_OWNER });
        draft(m, "payment", rest, later);
      }
    }
  }

  /** A freeze on plans that allow one, entered on its first day. */
  function maybeFreeze(m: Membership, chance: number) {
    if (m.planSnapshot.maxFreezeCount < 1 || !rng.chance(chance)) return;
    const start = addDays(m.startDate, rng.int(10, 30));
    const end = addDays(start, rng.int(2, Math.min(6, m.planSnapshot.maxFreezeDays) - 1));
    if (start > today || end > m.effectiveEndDate) return;
    const change = freezeMembership(ctxOn(start, staff.desk), { memberships: mine(m.memberId), adjustments }, {
      membershipId: m.id,
      start,
      end,
      reason: rng.pick(["Travelling (demo)", "Exams (demo)", "Minor injury (demo)"]),
      today: start,
      can: { backdateFreeze: false, overrideFreezeLimits: false },
    });
    replace(change.memberships);
    adjustments.push(...change.added);
  }

  const latestOf = (memberId: string) => mine(memberId).filter((m) => m.cancelledAt === null).sort((a, b) => (a.effectiveEndDate < b.effectiveEndDate ? 1 : -1))[0];
  const weightedPlan = () => byDuration(rng.pick([1, 1, 1, 1, 3, 3, 6, 12]));

  data.members.forEach((member, index) => {
    // Persona Rahul (MH-00002): a quarterly membership, a lapse, then a monthly one that ended
    // two days ago, so with demo grace of 3 days he is in his grace period today.
    if (index === 1) {
      sell(member, byDuration(3), member.joinedOn, member.joinedOn);
      payAtSale(latestOf(member.id), member.joinedOn);
      const monthly = byDuration(1);
      for (let k = 25; k <= 35; k++) {
        const start = addDays(today, -k);
        const p = previewSale({ plan: monthly, memberships: mine(member.id), startDate: start, discount: null, today: start, can: OWNER_CAN });
        if (p.endDate === addDays(today, -2)) {
          const m = sell(member, monthly, start, start);
          checkPayment(m, drafts, { amount: m.finalPrice, paidOn: start, today: start, can: LEDGER_OWNER });
          draft(m, "payment", m.finalPrice, start);
          break;
        }
      }
      return;
    }

    const persona = index === 0; // Meera (MH-00001): quarterly renewals, renewal already queued.
    let start = member.joinedOn;
    let saleDay = member.joinedOn;
    for (let guard = 0; guard < 20; guard++) {
      const plan = persona ? byDuration(3) : weightedPlan();
      const m = sell(member, plan, start, saleDay);
      payAtSale(m, saleDay);
      maybeFreeze(m, persona ? 0 : 0.18);
      const end = latestOf(member.id).effectiveEndDate;
      if (end >= today) {
        if (daysBetween(today, end) < 90 && (persona || (daysBetween(today, end) <= 20 && rng.chance(0.35)))) {
          const day = maxDate(m.startDate, addDays(today, -rng.int(0, 3)));
          const next = sell(member, plan, renewalStart(mine(member.id), day), day);
          if (rng.chance(0.5) || persona) payAtSale(next, day);
        }
        break;
      }
      if (!persona && !rng.chance(0.68)) break; // churned: expired today
      if (persona || rng.chance(0.55)) {
        saleDay = maxDate(m.startDate, addDays(end, -rng.int(0, 6)));
      } else {
        saleDay = addDays(end, rng.int(1, 20));
        if (saleDay > today) break;
      }
      start = renewalStart(mine(member.id), saleDay);
    }
  });

  // Reviewable states, each on a different non-persona member found by what it needs (C-52).
  const used = new Set<number>([0, 1]);
  const currentOf = (memberId: string) => memberValidityOf(memberId);
  function memberValidityOf(memberId: string): Membership | undefined {
    const v = memberValidity(mine(memberId), adjustments, today, DEMO_GRACE_DAYS);
    return v.membershipId ? memberships.find((m) => m.id === v.membershipId) : undefined;
  }
  function claim(test: (member: MemberRecord) => boolean): MemberRecord | undefined {
    const index = data.members.findIndex((m, i) => i >= 2 && !used.has(i) && m.status === "active" && test(m));
    if (index < 0) return undefined;
    used.add(index);
    return data.members[index];
  }
  const after = (p: Payment, minutes: number) => new Date(Date.parse(p.createdAt) + minutes * 60_000).toISOString() as IsoInstant;
  const isCurrent = (m: Membership | undefined): m is Membership => !!m && m.startDate <= addDays(today, -7) && m.effectiveEndDate >= addDays(today, 3);

  // 1. A queued renewal sold, paid, then cancelled and half refunded (MS-13, PY-4).
  const cancelFor = claim((x) => {
    const c = currentOf(x.id);
    return isCurrent(c) && latestOf(x.id).id === c.id && daysBetween(today, c.effectiveEndDate) < 80;
  });
  if (cancelFor) {
    const day = addDays(today, -6);
    const extra = sell(cancelFor, byDuration(1), renewalStart(mine(cancelFor.id), day), day);
    const paid = draft(extra, "payment", extra.finalPrice, day);
    const next = addDays(day, 1);
    const cancel = cancelMembership(ctxOn(next, staff.owner), { memberships: mine(cancelFor.id), adjustments }, extra.id, "Sold by mistake (demo)");
    replace(cancel.memberships);
    adjustments.push(...cancel.added);
    const refund = Math.floor(extra.finalPrice / 2 / 100) * 100;
    checkRefund(extra, drafts, { amount: refund, paidOn: next, today: next, can: LEDGER_OWNER, reason: "Refund after cancellation (demo)" });
    draft(extra, "refund", refund, next, { reason: "Refund after cancellation (demo)" }).createdAt = after(paid, 24 * 60);
  }
  // 2. A payment recorded with the wrong method, reversed and recorded again (PY-5, AC-PAY-04).
  const reverseFor = claim((x) => isCurrent(currentOf(x.id)) && membershipBalance(currentOf(x.id)!, drafts).outstanding > 0);
  if (reverseFor) {
    const m = currentOf(reverseFor.id)!;
    const day = addDays(today, -5);
    const due = membershipBalance(m, drafts).outstanding;
    checkPayment(m, drafts, { amount: due, paidOn: day, today: day, can: LEDGER_OWNER });
    const wrong = draft(m, "payment", due, day);
    const amount = checkReversal(wrong, drafts, { reason: "Wrong payment method (demo)", can: LEDGER_OWNER });
    draft(m, "reversal", amount, day, { reason: "Wrong payment method (demo)", reverses: wrong.id }).createdAt = after(wrong, 5);
    checkPayment(m, drafts, { amount: due, paidOn: day, today: day, can: LEDGER_OWNER });
    draft(m, "payment", due, day).createdAt = after(wrong, 10);
  }
  // 3. The rest of a balance waived (AC-PAY-05: settles, isn't revenue).
  const waiveFor = claim((x) => isCurrent(currentOf(x.id)) && membershipBalance(currentOf(x.id)!, drafts).outstanding > 0);
  if (waiveFor) {
    const m = currentOf(waiveFor.id)!;
    const day = addDays(today, -4);
    const amount = membershipBalance(m, drafts).outstanding;
    checkWaiver(m, drafts, { amount, paidOn: day, today: day, can: LEDGER_OWNER, reason: "Goodwill (demo)" });
    draft(m, "waiver", amount, day, { reason: "Goodwill (demo)" });
  }
  // 4. An owner-approved overpayment (AC-PAY-02).
  const overFor = claim((x) => isCurrent(currentOf(x.id)));
  if (overFor) {
    const m = currentOf(overFor.id)!;
    const day = addDays(today, -3);
    const over = membershipBalance(m, drafts).outstanding + 50_000;
    checkPayment(m, drafts, { amount: over, paidOn: day, today: day, can: LEDGER_OWNER, overpayReason: "Advance for next renewal (demo)" });
    draft(m, "payment", over, day, { reason: "Advance for next renewal (demo)" });
  }
  // 5. Frozen today: a freeze from yesterday to the day after tomorrow (MS-7).
  const freezeFor = claim((x) => {
    const c = currentOf(x.id);
    return isCurrent(c) && c.planSnapshot.maxFreezeDays >= 4 && c.planSnapshot.maxFreezeCount >= 1 && !adjustments.some((a) => a.membershipId === c.id && a.kind === "freeze");
  });
  if (freezeFor) {
    const m = currentOf(freezeFor.id)!;
    const start = addDays(today, -1);
    const change = freezeMembership(ctxOn(start, staff.desk), { memberships: mine(m.memberId), adjustments }, {
      membershipId: m.id,
      start,
      end: addDays(today, 2),
      reason: "Travelling (demo)",
      today: start,
      can: { backdateFreeze: false, overrideFreezeLimits: false },
    });
    replace(change.memberships);
    adjustments.push(...change.added);
  }

  // Receipt numbers in date order, gap-free per financial year (PY-7).
  const ordered = drafts.filter((p) => p.paidOn <= today).sort((a, b) => (a.paidOn === b.paidOn ? (a.createdAt < b.createdAt ? -1 : 1) : a.paidOn < b.paidOn ? -1 : 1));
  let counters = { ...data.counters };
  for (const p of ordered) {
    if (p.kind !== "payment" && p.kind !== "refund") continue;
    const next = nextReceiptNumber(counters, data.settings.receiptPrefix, p.paidOn);
    p.receiptNumber = next.receiptNumber;
    counters = next.counters;
  }
  for (const p of ordered) if (p.kind === "reversal") ordered.find((x) => x.id === p.reversesPaymentId)!.reversedByPaymentId = p.id;

  // Attendance: members with a valid membership on open days, before today (BR-1…BR-4).
  const sessions: AttendanceSession[] = [];
  const attendanceAdjustments: AttendanceAdjustment[] = [];
  const habit = new Map(data.members.map((m) => [m.id, rng.next() * 0.5 + 0.25]));
  for (let back = ATTENDANCE_DAYS; back >= 1; back--) {
    const day = addDays(today, -back);
    const hours = dayHours(day, data.hours, data.overrides);
    if (hours.isClosed) continue;
    for (const member of data.members) {
      if (member.status !== "active" || member.joinedOn > day) continue;
      const v = memberValidity(mine(member.id), adjustments, day, DEMO_GRACE_DAYS);
      if (v.status !== "active" && v.status !== "grace") continue;
      if (!rng.chance(habit.get(member.id)!)) continue;
      const inMin = rng.int(6 * 60, 20 * 60 + 30);
      const forgot = rng.chance(0.04);
      const outMin = Math.min(inMin + rng.int(40, 110), 21 * 60 + 55);
      sessions.push(session(member, day, inMin, forgot ? null : outMin, hours.isClosed ? null : hours.closesAt));
      if (!forgot && outMin < 18 * 60 && rng.chance(0.04)) {
        const back2 = outMin + rng.int(90, 180);
        sessions.push(session(member, day, back2, Math.min(back2 + rng.int(30, 60), 21 * 60 + 55), hours.closesAt));
      }
    }
  }

  function session(member: MemberRecord, day: IsoDate, inMin: number, outMin: number | null, closesAt: string | null): AttendanceSession {
    const checkInAt = zonedInstant(day, hhmm(inMin));
    const auto = outMin === null;
    const checkOutAt = auto ? zonedInstant(day, closesAt ?? "23:59:59") : zonedInstant(day, hhmm(outMin));
    return {
      id: rng.uuid() as AttendanceSessionId,
      gymId: member.gymId,
      memberId: member.id,
      gymDate: day,
      checkInAt,
      checkInSource: rng.chance(0.9) ? "qr" : "manual_search",
      checkedInBy: rng.chance(0.7) ? staff.desk : staff.owner,
      admittedByOverride: false,
      overrideReason: null,
      checkOutAt,
      checkOutSource: auto ? "system_auto" : rng.chance(0.7) ? "scanner_staff" : "manual_staff",
      checkedOutBy: auto ? null : staff.desk,
      autoClosedAt: auto ? (new Date(Date.parse(checkOutAt) + rng.int(1, 5) * 60_000).toISOString() as IsoInstant) : null,
      status: auto ? "auto_closed" : "completed",
      durationSeconds: (Date.parse(checkOutAt) - Date.parse(checkInAt)) / 1000,
      voidReason: null,
    };
  }

  // One session voided by the owner as a mistaken scan (BR-14), with its before/after record.
  const toVoid = sessions.find((s) => s.gymDate < addDays(today, -2) && sessions.filter((x) => x.memberId === s.memberId && x.gymDate === s.gymDate).length > 1);
  if (toVoid) {
    const before = { ...toVoid };
    Object.assign(toVoid, { status: "voided", voidReason: "Scanned by mistake (demo)" });
    attendanceAdjustments.push({
      id: rng.uuid() as AttendanceAdjustmentId,
      sessionId: toVoid.id,
      kind: "void",
      before,
      after: { ...toVoid },
      reason: "Scanned by mistake (demo)",
      actorUserId: staff.owner,
      createdAt: zonedInstant(minDate(addDays(toVoid.gymDate, 1), today), "09:00"),
    });
  }

  const credits = new Map<string, ReturnType<typeof creditFor>>();
  for (const s of sessions) credits.set(`${s.memberId}|${s.gymDate}`, creditFor(sessions, s.memberId, s.gymDate));

  data.settings.graceDays = DEMO_GRACE_DAYS;
  data.memberships = memberships;
  data.membershipAdjustments = adjustments;
  data.payments = ordered;
  data.counters = counters;
  data.sessions = sessions;
  data.dailyCredits = [...credits.values()].filter((c) => c !== null);
  data.attendanceAdjustments = attendanceAdjustments;
}
