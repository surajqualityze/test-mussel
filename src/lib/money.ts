// Rupees typed by a person ↔ integer paise (FRONTEND-DATA-STRATEGY §3: money is never a float).
// String arithmetic only, so "1500.10" is exactly 150010 paise.

import type { Paise } from "@/types/primitives";

/** "1,500.5" → 150050. Null for anything that isn't a non-negative amount with ≤ 2 decimals. */
export function parseRupees(input: string): Paise | null {
  const m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/[,₹\s]/g, ""));
  if (!m) return null;
  return (Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"))) as Paise;
}

/** 150050 → "₹1,500.50"; whole rupees drop the decimals ("₹1,500"). */
export function formatPaise(paise: Paise | number): string {
  const sign = paise < 0 ? "−" : "";
  const abs = Math.abs(paise);
  const rupees = Math.trunc(abs / 100).toLocaleString("en-IN");
  const rest = abs % 100;
  return `${sign}₹${rupees}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}
