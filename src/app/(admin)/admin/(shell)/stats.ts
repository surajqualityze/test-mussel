import type { Payment } from "@/types/domain/payments";

/** Cash basis by paid date. A linked reversal removes the original transaction. */
export const net = (payments: Payment[]) =>
  payments.reduce(
    (sum, p) => sum + (p.reversedByPaymentId ? 0 : p.kind === "payment" ? p.amount : p.kind === "refund" ? -p.amount : 0),
    0,
  );
