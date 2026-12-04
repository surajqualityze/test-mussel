// MOCK RUNTIME: UI emulation only. Demo payments and receipts are not financial records.
//
// Recording a payment inside a write: the F2c ledger checks (PY-3, PY-6, PY-11), then the next
// gap-free receipt number from the gym counter (PY-7, A-15). Shared by PaymentsService.record
// and a sale's first payment, so both take the same path.

import type { Membership } from "@/types/domain/memberships";
import type { Payment } from "@/types/domain/payments";
import type { PaymentMethod } from "@/types/enums";
import type { IsoDate, Paise, PaymentId } from "@/types/primitives";
import { fail } from "../rules/fail";
import { checkPayment, membershipBalance, type LedgerPermissions } from "../rules/payments";
import { nextReceiptNumber } from "../rules/receipts";
import type { DemoData } from "../store/records";
import type { Actor, Runtime } from "./context";

export interface PaymentDetails {
  amount: Paise;
  method: PaymentMethod;
  paidOn: IsoDate;
  reference: string | null;
  notes: string | null;
}

export const ledgerPermissions = (a: Actor): LedgerPermissions => ({
  backdate: a.can("payments.backdate"),
  overpay: a.can("payments.overpay"),
  correct: false,
});

export function recordPaymentIn(rt: Runtime, d: DemoData, m: Membership, details: PaymentDetails, a: Actor, overpayReason: string | null): Payment {
  if ((details.method === "upi" || details.method === "bank_transfer") && !details.reference) fail("REFERENCE_REQUIRED");
  const overpaying = details.amount > membershipBalance(m, d.payments).outstanding;
  checkPayment(m, d.payments, { amount: details.amount, paidOn: details.paidOn, today: a.today, can: ledgerPermissions(a), overpayReason });
  const issued = nextReceiptNumber(d.counters, d.settings.receiptPrefix, details.paidOn);
  d.counters = issued.counters;
  const payment: Payment = {
    id: rt.newId() as PaymentId,
    gymId: m.gymId,
    memberId: m.memberId,
    membershipId: m.id,
    amount: details.amount,
    paidOn: details.paidOn,
    reference: details.reference,
    // The owner's reason for accepting more than was owed (PY-3, C-53 D5).
    reason: overpaying ? overpayReason : null,
    notes: details.notes,
    recordedBy: a.user.id,
    createdAt: a.now,
    reversedByPaymentId: null,
    kind: "payment",
    method: details.method,
    receiptNumber: issued.receiptNumber,
    reversesPaymentId: null,
  };
  d.payments.push(payment);
  return payment;
}
