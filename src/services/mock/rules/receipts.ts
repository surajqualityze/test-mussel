// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// Demo receipts are not financial records.
//
// Receipt numbers (PY-7, A-15): `{prefix}/{FY}/{seq:05}`, FY April–March by `paid_on`, gap-free
// per gym per FY, shared by payments and refunds. Amount in words with Indian numbering.

import type { Payment } from "@/types/domain/payments";
import type { IsoDate, ReceiptNumber } from "@/types/primitives";
import { financialYear } from "./calendar";
import { reversedIds } from "./payments";

/** Kinds that get a receipt number (refunds share the series, PY-7). */
export const RECEIPTED_KINDS = ["payment", "refund"] as const;

export const receiptCounterKey = (paidOn: IsoDate) => `receipt:${financialYear(paidOn)}`;

export const formatReceiptNumber = (prefix: string, fy: string, seq: number) => `${prefix}/${fy}/${String(seq).padStart(5, "0")}` as ReceiptNumber;

/**
 * Issues the next number from the gym counters (`gym_counters` in Phase 1B) and returns the
 * updated counters; inputs are not mutated. A new FY starts at 00001.
 */
export function nextReceiptNumber(counters: Readonly<Record<string, number>>, prefix: string, paidOn: IsoDate) {
  const key = receiptCounterKey(paidOn);
  const seq = (counters[key] ?? 0) + 1;
  return { receiptNumber: formatReceiptNumber(prefix, financialYear(paidOn), seq), counters: { ...counters, [key]: seq } };
}

/** Reversed payments reprint as VOID (OFFLINE-PAYMENTS §10). */
export const isVoid = (p: Payment, ledger: readonly Payment[]) => reversedIds(ledger).has(p.id);

/** Checks receipts of a ledger are gap-free from 00001 in each FY and in the right FY. */
export function receiptGaps(ledger: readonly Payment[], prefix: string): string[] {
  const problems: string[] = [];
  const byFy = new Map<string, number[]>();
  for (const p of ledger) {
    if (p.kind !== "payment" && p.kind !== "refund") continue;
    const [pre, fy, seq] = p.receiptNumber.split("/");
    if (pre !== prefix || fy !== financialYear(p.paidOn)) problems.push(`${p.receiptNumber} doesn't match ${prefix}/${financialYear(p.paidOn)}`);
    byFy.set(fy, [...(byFy.get(fy) ?? []), Number(seq)]);
  }
  for (const [fy, seqs] of byFy) {
    seqs.sort((a, b) => a - b);
    seqs.forEach((s, i) => {
      if (s !== i + 1) problems.push(`${fy}: expected ${i + 1}, found ${s}`);
    });
  }
  return problems;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number): string {
  if (n < 20) return ONES[n];
  return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(" ");
}

function belowThousand(n: number): string {
  const h = Math.floor(n / 100);
  return [h ? `${ONES[h]} Hundred` : "", belowHundred(n % 100)].filter(Boolean).join(" ");
}

/** Whole number in Indian words: crore, lakh, thousand, hundred. */
export function indianWords(n: number): string {
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  return [crore ? `${indianWords(crore)} Crore` : "", lakh ? `${belowHundred(lakh)} Lakh` : "", thousand ? `${belowHundred(thousand)} Thousand` : "", belowThousand(rest)]
    .filter(Boolean)
    .join(" ");
}

/** "Rupees One Thousand Five Hundred Only" (OFFLINE-PAYMENTS §4); paise as "and Fifty Paise". */
export function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const p = paise % 100;
  if (rupees === 0) return `${belowHundred(p)} Paise Only`;
  return `Rupees ${indianWords(rupees)}${p ? ` and ${belowHundred(p)} Paise` : ""} Only`;
}
