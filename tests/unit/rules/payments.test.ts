import { describe, expect, it } from "vitest";
import { canonicalJson, runIdempotent } from "@/services/mock/rules/idempotency";
import { checkAmount, checkPaidOn, checkPayment, checkRefund, checkReversal, checkWaiver, MAX_AMOUNT, membershipBalance } from "@/services/mock/rules/payments";
import { amountInWords, isVoid, nextReceiptNumber, receiptGaps } from "@/services/mock/rules/receipts";
import { cashRevenue } from "@/services/mock/rules/revenue";
import type { Payment } from "@/types/domain/payments";
import type { IdempotencyRecord } from "@/services/mock/store/records";
import type { MembershipId, Paise } from "@/types/primitives";
import { amountInWordsExamples, balanceExamples } from "../../fixtures/rule-examples/payments";
import { d, expectMock, payment, t } from "./helpers";

const M = { id: "m-x" as MembershipId, finalPrice: 300_000 as Paise, cancelledAt: null };
const desk = { backdate: false, overpay: false, correct: false };
const owner = { backdate: true, overpay: true, correct: true };
const today = d("2027-01-20");

function ledgerOf(rows: (typeof balanceExamples)[number]["rows"]): Payment[] {
  const out: Payment[] = [];
  for (const [kind, amount, reverses] of rows) out.push(payment({ kind, amount, reverses: reverses === undefined ? undefined : out[reverses].id }));
  return out;
}

describe("PY-8 balances and payment status", () => {
  it.each(balanceExamples)("$source", ({ finalPrice, cancelled, rows, expect: want }) => {
    const m = { ...M, finalPrice: finalPrice as Paise, cancelledAt: cancelled ? t("2027-01-21T00:00:00Z") : null };
    expect(membershipBalance(m, ledgerOf(rows))).toMatchObject(want);
  });
  it("only counts rows of that membership", () => {
    expect(membershipBalance(M, [payment({ amount: 100, membershipId: "other" as MembershipId })]).paid).toBe(0);
  });
});

describe("PY-3 recording a payment", () => {
  it("AC-PAY-02: overpay blocked for the receptionist, allowed for the owner with a reason", () => {
    const ledger = [payment({ amount: 250_000 })];
    expect(() => checkPayment(M, ledger, { amount: 50_000, paidOn: today, today, can: desk })).not.toThrow();
    const err = expectMock(() => checkPayment(M, ledger, { amount: 50_001, paidOn: today, today, can: desk }), "AMOUNT_EXCEEDS_OUTSTANDING");
    expect(err.details).toEqual({ outstanding: 50_000 });
    expectMock(() => checkPayment(M, ledger, { amount: 60_000, paidOn: today, today, can: owner }), "REASON_REQUIRED");
    expect(() => checkPayment(M, ledger, { amount: 60_000, paidOn: today, today, can: owner, overpayReason: "Advance for next month" })).not.toThrow();
  });
  it("PY-11: whole paise, > 0, at most ₹10,00,000", () => {
    expect(() => checkAmount(MAX_AMOUNT)).not.toThrow();
    for (const a of [0, -1, 0.5, MAX_AMOUNT + 1]) expectMock(() => checkAmount(a), "VALIDATION");
  });
  it("PY-6: paid_on not in the future; 7 days back allowed, 8 needs permission", () => {
    expectMock(() => checkPaidOn(d("2027-01-21"), today, desk), "PAID_ON_FUTURE");
    expect(() => checkPaidOn(d("2027-01-13"), today, desk)).not.toThrow();
    expectMock(() => checkPaidOn(d("2027-01-12"), today, desk), "PAID_ON_BACKDATED");
    expect(() => checkPaidOn(d("2027-01-12"), today, owner)).not.toThrow();
  });
  it("a cancelled membership has nothing outstanding", () => {
    expectMock(() => checkPayment({ ...M, cancelledAt: t("2027-01-19T00:00:00Z") }, [], { amount: 100, paidOn: today, today, can: desk }), "AMOUNT_EXCEEDS_OUTSTANDING");
  });
});

describe("PY-4/PY-5 corrections (owner only)", () => {
  const paid = payment({ amount: 200_000 });
  it("refund ≤ net paid", () => {
    expect(() => checkRefund(M, [paid], { amount: 200_000, paidOn: today, today, can: owner, reason: "Moving city" })).not.toThrow();
    expectMock(() => checkRefund(M, [paid], { amount: 200_001, paidOn: today, today, can: owner, reason: "Moving city" }), "REFUND_EXCEEDS_NET_PAID");
    expectMock(() => checkRefund(M, [paid], { amount: 100, paidOn: today, today, can: desk, reason: "x" }), "FORBIDDEN");
    expectMock(() => checkRefund(M, [paid], { amount: 100, paidOn: today, today, can: owner, reason: "" }), "REASON_REQUIRED");
  });
  it("reversal repeats the original amount, once; reversals can't be reversed; refunds can", () => {
    expect(checkReversal(paid, [paid], { reason: "Wrong member", can: owner })).toBe(200_000);
    const rev = payment({ kind: "reversal", amount: 200_000, reverses: paid.id });
    expectMock(() => checkReversal(paid, [paid, rev], { reason: "again", can: owner }), "ALREADY_REVERSED");
    expectMock(() => checkReversal(rev, [paid, rev], { reason: "undo", can: owner }), "NOT_REVERSIBLE");
    const refund = payment({ kind: "refund", amount: 50_000 });
    expect(checkReversal(refund, [paid, refund], { reason: "Mis-entered", can: owner })).toBe(50_000);
    expectMock(() => checkReversal(paid, [paid], { reason: "x", can: desk }), "FORBIDDEN");
  });
  it("waiver ≤ outstanding; waivers are not reversible (PY-5 lists payments and refunds only)", () => {
    expect(() => checkWaiver(M, [paid], { amount: 100_000, paidOn: today, today, can: owner, reason: "Loyalty" })).not.toThrow();
    expectMock(() => checkWaiver(M, [paid], { amount: 100_001, paidOn: today, today, can: owner, reason: "Loyalty" }), "WAIVER_EXCEEDS_OUTSTANDING");
    expectMock(() => checkReversal(payment({ kind: "waiver", amount: 100 }), [], { reason: "x", can: owner }), "NOT_REVERSIBLE");
  });
});

describe("PY-7 receipt numbers (A-15)", () => {
  it("AC-PAY-01: the first receipt of FY 2026-27 is RCP/2026-27/00001", () => {
    expect(nextReceiptNumber({}, "RCP", d("2026-12-04")).receiptNumber).toBe("RCP/2026-27/00001");
  });
  it("AC-PAY-06: gap-free, restarting at 00001 on 1 April, refunds sharing the series", () => {
    let counters: Record<string, number> = { member: 40 };
    const issued: string[] = [];
    for (const day of ["2027-03-30", "2027-03-31", "2027-03-31", "2027-04-01", "2027-04-02"]) {
      const next = nextReceiptNumber(counters, "RCP", d(day));
      issued.push(next.receiptNumber);
      counters = next.counters;
    }
    expect(issued).toEqual(["RCP/2026-27/00001", "RCP/2026-27/00002", "RCP/2026-27/00003", "RCP/2027-28/00001", "RCP/2027-28/00002"]);
    expect(counters).toEqual({ member: 40, "receipt:2026-27": 3, "receipt:2027-28": 2 });
  });
  it("does not mutate the counters it is given", () => {
    const counters = Object.freeze({ "receipt:2026-27": 4 });
    expect(nextReceiptNumber(counters, "RCP", d("2026-12-04")).receiptNumber).toBe("RCP/2026-27/00005");
  });
  it("detects gaps and wrong-year numbers", () => {
    const ok = [payment({ amount: 1, receipt: "RCP/2026-27/00001" }), payment({ kind: "refund", amount: 1, receipt: "RCP/2026-27/00002" })];
    expect(receiptGaps(ok, "RCP")).toEqual([]);
    expect(receiptGaps([payment({ amount: 1, receipt: "RCP/2026-27/00002" })], "RCP")).toHaveLength(1);
    expect(receiptGaps([payment({ amount: 1, paidOn: "2027-04-01", receipt: "RCP/2026-27/00001" })], "RCP").length).toBeGreaterThan(0);
  });
  it("reprints reversed payments as VOID", () => {
    const p = payment({ amount: 100 });
    expect(isVoid(p, [p])).toBe(false);
    expect(isVoid(p, [p, payment({ kind: "reversal", amount: 100, reverses: p.id })])).toBe(true);
  });
});

describe("amount in words (AC-PAY-08, Indian numbering)", () => {
  it.each(amountInWordsExamples)("$paise paise → $words", ({ paise, words }) => expect(amountInWords(paise)).toBe(words));
});

describe("PY-10 cash-basis revenue (AC-PAY-05)", () => {
  it("counts payments minus refunds by paid_on; waivers aren't revenue; reversed rows vanish", () => {
    const jan = payment({ amount: 300_000, paidOn: "2027-01-10" });
    const reversed = payment({ amount: 99_900, paidOn: "2027-01-11" });
    const ledger = [
      jan,
      reversed,
      payment({ kind: "reversal", amount: 99_900, paidOn: "2027-02-02", reverses: reversed.id }),
      payment({ kind: "waiver", amount: 10_000, paidOn: "2027-01-12" }),
      payment({ kind: "refund", amount: 50_000, paidOn: "2027-02-05" }),
    ];
    expect(cashRevenue(ledger, d("2027-01-01"), d("2027-01-31"))).toEqual({ collections: 300_000, refunds: 0, net: 300_000 });
    // A refund in a later month reduces that later month.
    expect(cashRevenue(ledger, d("2027-02-01"), d("2027-02-28"))).toEqual({ collections: 0, refunds: 50_000, net: -50_000 });
  });
});

describe("idempotency (AC-PAY-09, C-52)", () => {
  const now = t("2027-01-20T05:00:00.000Z");
  it("same key and same request: returns the first result, runs nothing again", () => {
    let runs = 0;
    const first = runIdempotent([], { key: "k1", command: "record_payment", request: { amount: 100, membershipId: "m" }, now }, () => ({ id: ++runs }));
    expect(first.replayed).toBe(false);
    const records: IdempotencyRecord[] = first.replayed ? [] : [first.record];
    const again = runIdempotent(records, { key: "k1", command: "record_payment", request: { membershipId: "m", amount: 100 }, now }, () => ({ id: ++runs }));
    expect(again).toEqual({ replayed: true, result: { id: 1 } });
    expect(runs).toBe(1);
  });
  it("same key and a different request: IDEMPOTENCY_KEY_REUSED", () => {
    const first = runIdempotent([], { key: "k1", command: "record_payment", request: { amount: 100 }, now }, () => 1);
    const records = first.replayed ? [] : [first.record];
    expectMock(() => runIdempotent(records, { key: "k1", command: "record_payment", request: { amount: 101 }, now }, () => 2), "IDEMPOTENCY_KEY_REUSED");
    expectMock(() => runIdempotent(records, { key: "k1", command: "record_refund", request: { amount: 100 }, now }, () => 2), "IDEMPOTENCY_KEY_REUSED");
  });
  it("canonical JSON ignores key order, including nested objects", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 2 }] } })).toBe('{"a":{"c":[3,{"e":2,"f":1}],"d":2},"b":1}');
  });
});
