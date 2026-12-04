// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo payments are not financial records.
//
// Offline payments ledger (OFFLINE-PAYMENTS PY-1…PY-11, DATABASE-SCHEMA §6): balances, payment
// status and the checks for recording a payment, refund, reversal or waiver. All money is
// integer paise; rows are append-only and corrections are new rows (PY-1).

import type { Membership } from "@/types/domain/memberships";
import type { MembershipBalance, Payment } from "@/types/domain/payments";
import type { PaymentKind, PaymentStatus } from "@/types/enums";
import type { IsoDate, Paise } from "@/types/primitives";
import { daysBetween } from "./calendar";
import { fail, requireReason } from "./fail";

/** PY-11: ₹10,00,000 per transaction, in paise. */
export const MAX_AMOUNT = 100_000_000 as Paise;
export const PAID_ON_BACKDATE_DAYS = 7;
/** PY-5: payments and refunds can be reversed (if mis-entered). */
export const REVERSIBLE_KINDS: readonly PaymentKind[] = ["payment", "refund"];

/** Ids of rows a reversal has cancelled. Reversed rows count as if never recorded (PY-10). */
export const reversedIds = (payments: readonly Payment[]) =>
  new Set(payments.filter((p) => p.kind === "reversal").map((p) => p.reversesPaymentId as string));

const sum = (rows: readonly Payment[]) => rows.reduce((s, p) => s + p.amount, 0) as Paise;

/** `membership_balances` (PY-8). */
export function membershipBalance(m: Pick<Membership, "id" | "finalPrice" | "cancelledAt">, payments: readonly Payment[]): MembershipBalance {
  const own = payments.filter((p) => p.membershipId === m.id);
  const reversed = reversedIds(own);
  const live = (kind: PaymentKind) => own.filter((p) => p.kind === kind && !reversed.has(p.id));
  const paid = sum(live("payment"));
  const refunded = sum(live("refund"));
  const waived = sum(live("waiver"));
  const netPaid = (paid - refunded) as Paise;
  const outstanding = (m.cancelledAt !== null ? 0 : Math.max(m.finalPrice - netPaid - waived, 0)) as Paise;
  const overpaid = Math.max(netPaid + waived - m.finalPrice, 0) as Paise;
  return { membershipId: m.id, finalPrice: m.finalPrice, paid, refunded, waived, netPaid, outstanding, overpaid, paymentStatus: paymentStatusOf(outstanding, overpaid, netPaid) };
}

/** Paid if nothing is owed or over; overpaid; unpaid if nothing net was paid; else partial. */
export function paymentStatusOf(outstanding: number, overpaid: number, netPaid: number): PaymentStatus {
  if (outstanding === 0 && overpaid === 0) return "paid";
  if (overpaid > 0) return "overpaid";
  if (netPaid === 0) return "unpaid";
  return "partial";
}

/** PY-11: a whole number of paise, > 0 and ≤ ₹10,00,000. */
export function checkAmount(amount: number) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_AMOUNT) fail("VALIDATION", { amount, max: MAX_AMOUNT });
}

/** PY-6: not in the future; more than 7 days back needs `payments.backdate`. */
export function checkPaidOn(paidOn: IsoDate, today: IsoDate, can: { backdate: boolean }) {
  if (paidOn > today) fail("PAID_ON_FUTURE");
  if (daysBetween(paidOn, today) > PAID_ON_BACKDATE_DAYS && !can.backdate) fail("PAID_ON_BACKDATED");
}

export interface LedgerPermissions {
  /** `payments.backdate` (PY-6). */
  backdate: boolean;
  /** `payments.overpay` (PY-3, owner). */
  overpay: boolean;
  /** Refunds, reversals and waivers are owner-only (OFFLINE-PAYMENTS §2). */
  correct: boolean;
}

interface Entry {
  amount: number;
  paidOn: IsoDate;
  today: IsoDate;
  can: LedgerPermissions;
}

/** PY-3: amount ≤ outstanding unless the owner accepts an overpayment with a reason. */
export function checkPayment(m: Pick<Membership, "id" | "finalPrice" | "cancelledAt">, ledger: readonly Payment[], e: Entry & { overpayReason?: string | null }) {
  checkAmount(e.amount);
  checkPaidOn(e.paidOn, e.today, e.can);
  const { outstanding } = membershipBalance(m, ledger);
  if (e.amount > outstanding) {
    if (!e.can.overpay) fail("AMOUNT_EXCEEDS_OUTSTANDING", { outstanding });
    requireReason(e.overpayReason);
  }
}

/** PY-4: a refund is at most the net paid on that membership. */
export function checkRefund(m: Pick<Membership, "id" | "finalPrice" | "cancelledAt">, ledger: readonly Payment[], e: Entry & { reason: string | null }) {
  if (!e.can.correct) fail("FORBIDDEN");
  checkAmount(e.amount);
  checkPaidOn(e.paidOn, e.today, e.can);
  requireReason(e.reason);
  const { netPaid } = membershipBalance(m, ledger);
  if (e.amount > netPaid) fail("REFUND_EXCEEDS_NET_PAID", { netPaid });
}

/** A waiver reduces outstanding; it is never revenue (PY-10). */
export function checkWaiver(m: Pick<Membership, "id" | "finalPrice" | "cancelledAt">, ledger: readonly Payment[], e: Entry & { reason: string | null }) {
  if (!e.can.correct) fail("FORBIDDEN");
  checkAmount(e.amount);
  checkPaidOn(e.paidOn, e.today, e.can);
  requireReason(e.reason);
  const { outstanding } = membershipBalance(m, ledger);
  if (e.amount > outstanding) fail("WAIVER_EXCEEDS_OUTSTANDING", { outstanding });
}

/**
 * PY-5: a reversal repeats the original amount, once; reversals can't be reversed; payments and
 * refunds can. Waivers are not listed as reversible in PY-5, so they are refused (NOT_REVERSIBLE)
 * until the spec says otherwise. Returns the amount the reversal row must carry.
 */
export function checkReversal(original: Payment, ledger: readonly Payment[], e: { reason: string | null; can: LedgerPermissions }): Paise {
  if (!e.can.correct) fail("FORBIDDEN");
  requireReason(e.reason);
  if (!REVERSIBLE_KINDS.includes(original.kind)) fail("NOT_REVERSIBLE");
  if (reversedIds(ledger).has(original.id)) fail("ALREADY_REVERSED");
  return original.amount;
}
