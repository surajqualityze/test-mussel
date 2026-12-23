// PaymentsService (`record_payment`, `record_refund`, `reverse_payment`, `record_waiver`,
// `get_receipt`, `member_payments`; OFFLINE-PAYMENTS, API-ARCHITECTURE §1 Payments).
// No payment gateway [C-30]. In Phase 1A every entry is browser demo data: not a financial
// record, not a real receipt, and the balance rules are UI emulation only.

import { z } from "zod";
import { paymentMethods } from "@/types/enums";
import type { MemberPayments, MyPayments, LedgerPayment, Payment, Receipt } from "@/types/domain/payments";
import type { GymId, IsoDate, MemberId, PaymentId } from "@/types/primitives";
import {
  idempotencyKeySchema,
  isoDateSchema,
  membershipIdSchema,
  optionalTextSchema,
  paiseSchema,
  paymentIdSchema,
  reasonSchema,
} from "./common";

/** OFFLINE-PAYMENTS §8: amount > 0 and ≤ ₹10,00,000, in paise. */
export const MAX_PAYMENT_RUPEES = 1_000_000;
const REFERENCE = /^[A-Za-z0-9\-/ ]{6,35}$/;

const referenceSchema = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || REFERENCE.test(v), { error: "Use 6–35 letters, digits, spaces, - or /." });

/** The money fields shared by a payment, a refund and a sale's first payment. */
export const paymentDetailsSchema = z
  .object({
    amount: paiseSchema(MAX_PAYMENT_RUPEES),
    method: z.enum(paymentMethods),
    paidOn: isoDateSchema,
    reference: referenceSchema,
    notes: optionalTextSchema(500, "Notes"),
  })
  .refine((p) => !(p.method === "upi" || p.method === "bank_transfer") || p.reference !== null, {
    error: "Add the UPI or bank reference.",
    path: ["reference"],
  });

/** `recordPaymentSchema` (OFFLINE-PAYMENTS §8), shared by the form, data layer, demo service and server action. */
export const recordPaymentSchema = z.intersection(
  z.object({
    membershipId: membershipIdSchema,
    idempotencyKey: idempotencyKeySchema,
    /**
     * Why the owner accepts more than the outstanding amount (PY-3, `payments.overpay`). The
     * service requires it only when the amount exceeds the outstanding balance (C-53 D5).
     */
    overpayReason: reasonSchema().nullish().transform((v) => v ?? null),
  }),
  paymentDetailsSchema,
);
export type RecordPaymentInput = z.output<typeof recordPaymentSchema>;

export const recordRefundSchema = z.intersection(
  z.object({ membershipId: membershipIdSchema, reason: reasonSchema(), idempotencyKey: idempotencyKeySchema }),
  paymentDetailsSchema,
);
export type RecordRefundInput = z.output<typeof recordRefundSchema>;

export const reversePaymentSchema = z.object({
  paymentId: paymentIdSchema,
  reason: reasonSchema(),
  idempotencyKey: idempotencyKeySchema,
});
export type ReversePaymentInput = z.output<typeof reversePaymentSchema>;

export const recordWaiverSchema = z.object({
  membershipId: membershipIdSchema,
  amount: paiseSchema(MAX_PAYMENT_RUPEES),
  reason: reasonSchema(),
  idempotencyKey: idempotencyKeySchema,
});
export type RecordWaiverInput = z.output<typeof recordWaiverSchema>;

/**
 * Adds the date rule that depends on today: `paidOn` ≤ today (PAID_ON_FUTURE). Backdating more
 * than 7 days is a permission question, so the service answers it (PAID_ON_BACKDATED).
 */
export const paidOnNotInFuture = <S extends z.ZodType<{ paidOn: IsoDate }>>(schema: S, today: IsoDate) =>
  schema.refine((v) => v.paidOn <= today, { error: "The payment date can't be in the future.", path: ["paidOn"] });

export interface PaymentsService {
  /** Owner-only payment history, including reversal links. */
  history(gymId: GymId): Promise<LedgerPayment[]>;
  /** What the caller recorded today, to check the drawer. `payments.create`. */
  recordedByMe(gymId: GymId): Promise<LedgerPayment[]>;
  /** AMOUNT_EXCEEDS_OUTSTANDING (without `payments.overpay`; with it, REASON_REQUIRED unless `overpayReason`), PAID_ON_FUTURE, PAID_ON_BACKDATED, REFERENCE_REQUIRED. Issues a receipt number. */
  record(gymId: GymId, input: RecordPaymentInput): Promise<Payment>;
  /** REFUND_EXCEEDS_NET_PAID. Refunds share the receipt series (A-15). */
  refund(gymId: GymId, input: RecordRefundInput): Promise<Payment>;
  /** ALREADY_REVERSED, NOT_REVERSIBLE. Creates a linked reversal; nothing is edited or deleted. */
  reverse(gymId: GymId, input: ReversePaymentInput): Promise<Payment>;
  /** WAIVER_EXCEEDS_OUTSTANDING. */
  waive(gymId: GymId, input: RecordWaiverInput): Promise<Payment>;
  /** `payments.print_receipt`, or the member's own payment. */
  receipt(gymId: GymId, paymentId: PaymentId): Promise<Receipt>;
  /** Staff (`payments.view_member`): includes staff notes. */
  memberPayments(gymId: GymId, memberId: MemberId): Promise<MemberPayments>;
  /** The signed-in member's own payments, without staff notes (A-14). */
  myPayments(gymId: GymId): Promise<MyPayments>;
}
