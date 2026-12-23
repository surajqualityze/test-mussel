// MOCK RUNTIME: UI emulation only. Demo payments and receipts are not financial records.
//
// PaymentsService on browser demo state (OFFLINE-PAYMENTS). The ledger is append-only: a mistake
// is corrected with a linked reversal, never an edit (PY-1, PY-5). Receipts are gap-free per
// financial year from the gym counter, shared by payments and refunds (PY-7, A-15). Members never
// see staff notes or who recorded a payment (A-14).

import { memberIdSchema, paymentIdSchema } from "@/services/contracts/common";
import { recordPaymentSchema, recordRefundSchema, recordWaiverSchema, reversePaymentSchema, type PaymentsService } from "@/services/contracts/payments";
import type { LedgerPayment, Payment, Receipt } from "@/types/domain/payments";
import type { MembershipId, PaymentId, ReceiptNumber } from "@/types/primitives";
import { fail } from "../rules/fail";
import { checkRefund, checkReversal, checkWaiver, membershipBalance, type LedgerPermissions } from "../rules/payments";
import { amountInWords, isVoid, nextReceiptNumber } from "../rules/receipts";
import { copy, type Actor, type Runtime } from "../runtime/context";
import { ledgerPermissions, recordPaymentIn } from "../runtime/ledger";
import { balancesOf, paymentsOf, toPaymentForMember } from "../runtime/mappers";
import type { DemoData } from "../store/records";
import { findMember } from "./members";

/** Refunds, reversals and waivers: each permission is checked before the rules run. */
const corrections = (a: Actor): LedgerPermissions => ({ ...ledgerPermissions(a), correct: true });

function findMembership(d: DemoData, id: MembershipId) {
  const m = d.memberships.find((x) => x.id === id);
  if (!m) fail("NOT_FOUND");
  return m;
}

function receiptOf(d: DemoData, p: Payment): Receipt {
  if (p.kind !== "payment" && p.kind !== "refund") fail("NOT_FOUND");
  const m = findMembership(d, p.membershipId);
  const member = findMember(d, p.memberId);
  // The balance as it stood once this entry was recorded.
  const upTo = d.payments.slice(0, d.payments.findIndex((x) => x.id === p.id) + 1);
  const after = membershipBalance(m, upTo);
  const a = d.gym.address;
  return {
    paymentId: p.id,
    receiptNumber: p.receiptNumber as ReceiptNumber,
    kind: p.kind,
    paidOn: p.paidOn,
    amount: p.amount,
    amountInWords: amountInWords(p.amount),
    method: p.method,
    reference: p.reference,
    isVoid: isVoid(p, d.payments),
    gym: {
      name: d.gym.name,
      legalName: d.settings.receiptShowLegalName ? d.gym.legalName : null,
      addressLines: d.settings.receiptShowAddress ? [a.line1, a.line2, [a.locality, a.city].filter(Boolean).join(", "), [a.state, a.postalCode].filter(Boolean).join(" ")].filter((x): x is string => !!x) : [],
      footer: d.settings.receiptFooter,
    },
    member: { fullName: member.fullName, memberCode: member.memberCode },
    membership: { planName: m.planSnapshot.name, startDate: m.startDate, effectiveEndDate: m.effectiveEndDate },
    balanceAfter: { outstanding: after.outstanding, paymentStatus: after.paymentStatus },
  };
}

/** Every payment, newest first, with the names the staff ledger shows. */
function ledger(d: DemoData): LedgerPayment[] {
  const plans = new Map(d.memberships.map((m) => [m.id, m.planSnapshot.name]));
  const staff = new Map(d.users.map((u) => [u.id, u.fullName ?? u.email]));
  return d.members
    .flatMap((member) => paymentsOf(d, member.id))
    .map((p) => ({ ...p, planName: plans.get(p.membershipId) ?? "Membership", recordedByName: staff.get(p.recordedBy) ?? "Former staff" }))
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.createdAt.localeCompare(a.createdAt));
}

export function createMockPaymentsService(rt: Runtime): PaymentsService {
  async function staff(gymId: Parameters<PaymentsService["record"]>[0], ...anyOf: Parameters<Runtime["need"]>[1][]) {
    await rt.enter();
    const a = rt.actor(gymId);
    rt.need(a, ...anyOf);
    return a;
  }

  return {
    async record(gymId, input) {
      const a = await staff(gymId, "payments.create");
      const p = rt.parse(recordPaymentSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = p;
        return rt.idempotent(d, { key: idempotencyKey, command: "payments.record", request, now: a.now }, () =>
          copy(recordPaymentIn(rt, d, findMembership(d, p.membershipId), p, a, p.overpayReason)),
        );
      });
    },

    async refund(gymId, input) {
      const a = await staff(gymId, "payments.refund");
      const r = rt.parse(recordRefundSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = r;
        return rt.idempotent(d, { key: idempotencyKey, command: "payments.refund", request, now: a.now }, () => {
          const m = findMembership(d, r.membershipId);
          checkRefund(m, d.payments, { amount: r.amount, paidOn: r.paidOn, today: a.today, can: corrections(a), reason: r.reason });
          const issued = nextReceiptNumber(d.counters, d.settings.receiptPrefix, r.paidOn);
          d.counters = issued.counters;
          const row: Payment = {
            id: rt.newId() as PaymentId,
            gymId: m.gymId,
            memberId: m.memberId,
            membershipId: m.id,
            amount: r.amount,
            paidOn: r.paidOn,
            reference: r.reference,
            reason: r.reason,
            notes: r.notes,
            recordedBy: a.user.id,
            createdAt: a.now,
            reversedByPaymentId: null,
            kind: "refund",
            method: r.method,
            receiptNumber: issued.receiptNumber,
            reversesPaymentId: null,
          };
          d.payments.push(row);
          return copy(row);
        });
      });
    },

    async reverse(gymId, input) {
      const a = await staff(gymId, "payments.reverse");
      const r = rt.parse(reversePaymentSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = r;
        return rt.idempotent(d, { key: idempotencyKey, command: "payments.reverse", request, now: a.now }, () => {
          const original = d.payments.find((p) => p.id === r.paymentId);
          if (!original) fail("NOT_FOUND");
          const amount = checkReversal(original, d.payments, { reason: r.reason, can: corrections(a) });
          const row: Payment = {
            id: rt.newId() as PaymentId,
            gymId: original.gymId,
            memberId: original.memberId,
            membershipId: original.membershipId,
            amount,
            paidOn: a.today,
            reference: null,
            reason: r.reason,
            notes: null,
            recordedBy: a.user.id,
            createdAt: a.now,
            reversedByPaymentId: null,
            kind: "reversal",
            method: null,
            receiptNumber: null,
            reversesPaymentId: original.id,
          };
          d.payments.push(row);
          // The derived link the ledger view shows; the original's money fields never change.
          original.reversedByPaymentId = row.id;
          return copy(row);
        });
      });
    },

    async waive(gymId, input) {
      const a = await staff(gymId, "payments.waive");
      const w = rt.parse(recordWaiverSchema, input);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { idempotencyKey, ...request } = w;
        return rt.idempotent(d, { key: idempotencyKey, command: "payments.waive", request, now: a.now }, () => {
          const m = findMembership(d, w.membershipId);
          checkWaiver(m, d.payments, { amount: w.amount, paidOn: a.today, today: a.today, can: corrections(a), reason: w.reason });
          const row: Payment = {
            id: rt.newId() as PaymentId,
            gymId: m.gymId,
            memberId: m.memberId,
            membershipId: m.id,
            amount: w.amount,
            paidOn: a.today,
            reference: null,
            reason: w.reason,
            notes: null,
            recordedBy: a.user.id,
            createdAt: a.now,
            reversedByPaymentId: null,
            kind: "waiver",
            method: null,
            receiptNumber: null,
            reversesPaymentId: null,
          };
          d.payments.push(row);
          return copy(row);
        });
      });
    },

    async receipt(gymId, paymentId) {
      await rt.enter();
      const a = rt.actor(gymId);
      const id = rt.parse(paymentIdSchema, paymentId);
      const d = rt.data();
      const p = d.payments.find((x) => x.id === id);
      if (!p) fail("NOT_FOUND");
      // Staff with the permission, or the member for their own payment (S).
      if (!a.can("payments.print_receipt") && !(a.session.memberId && p.memberId === a.session.memberId)) fail("FORBIDDEN");
      return copy(receiptOf(d, p));
    },

    async history(gymId) {
      await staff(gymId, "payments.view_all");
      const d = rt.data();
      return copy(ledger(d));
    },

    async recordedByMe(gymId) {
      const a = await staff(gymId, "payments.create");
      return copy(ledger(rt.data()).filter((p) => p.recordedBy === a.user.id && p.paidOn === a.today));
    },

    async memberPayments(gymId, memberId) {
      await staff(gymId, "payments.view_member");
      const id = rt.parse(memberIdSchema, memberId);
      const d = rt.data();
      findMember(d, id);
      return copy({ payments: paymentsOf(d, id), balances: balancesOf(d, id) });
    },

    async myPayments(gymId) {
      await rt.enter();
      const a = rt.actor(gymId);
      if (!a.member) fail("NOT_A_MEMBER");
      if (a.member.status !== "active") fail("MEMBER_INACTIVE");
      const d = rt.data();
      // A-14: no staff notes, no staff identities.
      return { payments: paymentsOf(d, a.member.id).map(toPaymentForMember), balances: copy(balancesOf(d, a.member.id)) };
    },
  };
}
