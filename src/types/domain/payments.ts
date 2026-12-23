// Offline payments ledger (DATABASE-SCHEMA §6, OFFLINE-PAYMENTS). There is no payment gateway
// [C-30]. In Phase 1A these records are browser demo data and are not financial records.
//
// Privacy: staff `notes` and `recordedBy` exist only on `Payment` (staff with
// `payments.view_member`). Members get `PaymentForMember`, which has neither [A-14].

import type { PaymentMethod, PaymentStatus } from "@/types/enums";
import type {
  DistributiveOmit,
  GymId,
  IsoDate,
  IsoInstant,
  MemberCode,
  MemberId,
  MembershipId,
  Paise,
  PaymentId,
  ReceiptNumber,
  UserId,
} from "@/types/primitives";

interface PaymentBase {
  id: PaymentId;
  gymId: GymId;
  memberId: MemberId;
  membershipId: MembershipId;
  /** Always > 0; the sign is carried by `kind`. */
  amount: Paise;
  /** Gym-local business date of the money movement. */
  paidOn: IsoDate;
  /** UPI ref / bank UTR / cheque number. */
  reference: string | null;
  /** Required for refund, reversal and waiver. */
  reason: string | null;
  /** Staff-only. */
  notes: string | null;
  recordedBy: UserId;
  createdAt: IsoInstant;
  /** Set on a payment that a later reversal cancelled (derived). */
  reversedByPaymentId: PaymentId | null;
}

/** Append-only. Corrections are new rows (reversal), never edits. */
export type Payment =
  | (PaymentBase & { kind: "payment" | "refund"; method: PaymentMethod; receiptNumber: ReceiptNumber; reversesPaymentId: null })
  | (PaymentBase & { kind: "reversal"; method: null; receiptNumber: null; reversesPaymentId: PaymentId })
  | (PaymentBase & { kind: "waiver"; method: null; receiptNumber: null; reversesPaymentId: null });

/** A payment in the staff ledger: what it was for and who recorded it. */
export type LedgerPayment = Payment & { planName: string; recordedByName: string };

/** A member's view of their own payments: no staff notes, no staff identities. */
export type PaymentForMember = DistributiveOmit<Payment, "notes" | "recordedBy">;

/** `membership_balances` (DATABASE-SCHEMA §6). */
export interface MembershipBalance {
  membershipId: MembershipId;
  finalPrice: Paise;
  /** Payments not reversed. */
  paid: Paise;
  refunded: Paise;
  waived: Paise;
  /** paid − refunded. */
  netPaid: Paise;
  /** max(finalPrice − netPaid − waived, 0); 0 for cancelled memberships. */
  outstanding: Paise;
  /** max(netPaid + waived − finalPrice, 0). */
  overpaid: Paise;
  paymentStatus: PaymentStatus;
}

/** `member_payments` (staff). */
export interface MemberPayments {
  payments: Payment[];
  balances: MembershipBalance[];
}

/** The member app's Payments page. */
export interface MyPayments {
  payments: PaymentForMember[];
  balances: MembershipBalance[];
}

/** `get_receipt`: everything a printed receipt shows (OFFLINE-PAYMENTS §4). */
export interface Receipt {
  paymentId: PaymentId;
  receiptNumber: ReceiptNumber;
  kind: "payment" | "refund";
  paidOn: IsoDate;
  amount: Paise;
  /** Indian numbering: "Rupees One Thousand Five Hundred Only". */
  amountInWords: string;
  method: PaymentMethod;
  reference: string | null;
  /** Reversed payments reprint as VOID. */
  isVoid: boolean;
  gym: { name: string; legalName: string | null; addressLines: string[]; footer: string | null };
  member: { fullName: string; memberCode: MemberCode };
  membership: { planName: string; startDate: IsoDate; effectiveEndDate: IsoDate };
  balanceAfter: Pick<MembershipBalance, "outstanding" | "paymentStatus">;
}
