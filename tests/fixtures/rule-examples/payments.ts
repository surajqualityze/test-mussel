// Worked examples for payment rules (OFFLINE-PAYMENTS), shared with later contract tests.
// Amounts are paise. `source`: spec example/acceptance criterion or derived boundary case.

type Example<T> = T & { source: string };

/** AC-PAY-08, plus boundaries. */
export const amountInWordsExamples: Example<{ paise: number; words: string }>[] = [
  { paise: 100, words: "Rupees One Only", source: "AC-PAY-08 ₹1" },
  { paise: 150_000, words: "Rupees One Thousand Five Hundred Only", source: "AC-PAY-08 ₹1,500 (wording from OFFLINE-PAYMENTS §4)" },
  { paise: 10_000_000, words: "Rupees One Lakh Only", source: "AC-PAY-08 ₹1,00,000" },
  { paise: 123_456_750, words: "Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Fifty Paise Only", source: "AC-PAY-08 ₹12,34,567.50" },
  { paise: 50, words: "Fifty Paise Only", source: "boundary: paise only" },
  { paise: 1_000_000_000, words: "Rupees One Crore Only", source: "boundary: ₹1,00,00,000" },
  { paise: 100_000_000, words: "Rupees Ten Lakh Only", source: "boundary: PY-11 maximum" },
  { paise: 1_101, words: "Rupees Eleven and One Paise Only", source: "boundary: teens and one paisa" },
];

/** Balances (PY-8). Ledger rows: [kind, amount, reverses-index?]. */
export const balanceExamples: Example<{
  finalPrice: number;
  cancelled: boolean;
  rows: [kind: "payment" | "refund" | "reversal" | "waiver", amount: number, reverses?: number][];
  expect: { paid: number; refunded: number; waived: number; netPaid: number; outstanding: number; overpaid: number; paymentStatus: string };
}>[] = [
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 100_000]], expect: { paid: 100_000, refunded: 0, waived: 0, netPaid: 100_000, outstanding: 200_000, overpaid: 0, paymentStatus: "partial" }, source: "AC-PAY-01: ₹1,000 of ₹3,000" },
  { finalPrice: 300_000, cancelled: false, rows: [], expect: { paid: 0, refunded: 0, waived: 0, netPaid: 0, outstanding: 300_000, overpaid: 0, paymentStatus: "unpaid" }, source: "PY-8 unpaid" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 300_000]], expect: { paid: 300_000, refunded: 0, waived: 0, netPaid: 300_000, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "PY-8 paid" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 350_000]], expect: { paid: 350_000, refunded: 0, waived: 0, netPaid: 350_000, outstanding: 0, overpaid: 50_000, paymentStatus: "overpaid" }, source: "AC-PAY-02 owner overpay" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 200_000], ["waiver", 100_000]], expect: { paid: 200_000, refunded: 0, waived: 100_000, netPaid: 200_000, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "AC-PAY-05 waiver settles, not revenue" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 300_000], ["reversal", 300_000, 0], ["payment", 300_000]], expect: { paid: 300_000, refunded: 0, waived: 0, netPaid: 300_000, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "AC-PAY-04 reverse then re-record" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 300_000], ["refund", 50_000]], expect: { paid: 300_000, refunded: 50_000, waived: 0, netPaid: 250_000, outstanding: 50_000, overpaid: 0, paymentStatus: "partial" }, source: "PY-4 refund" },
  { finalPrice: 300_000, cancelled: false, rows: [["payment", 300_000], ["refund", 50_000], ["reversal", 50_000, 1]], expect: { paid: 300_000, refunded: 0, waived: 0, netPaid: 300_000, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "PY-5 a reversed refund no longer counts" },
  { finalPrice: 300_000, cancelled: true, rows: [["payment", 100_000]], expect: { paid: 100_000, refunded: 0, waived: 0, netPaid: 100_000, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "MS-13 cancelled after part-payment: outstanding 0" },
  { finalPrice: 0, cancelled: false, rows: [], expect: { paid: 0, refunded: 0, waived: 0, netPaid: 0, outstanding: 0, overpaid: 0, paymentStatus: "paid" }, source: "boundary: 100% discount" },
];
