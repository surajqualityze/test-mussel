// Calendar arithmetic on gym-local `YYYY-MM-DD` dates, independent of the machine's time zone.
// "Today" is never read here: callers pass it in (the server clock in Phase 1B, the mock clock in
// Phase 1A), so validation stays deterministic and testable.

import type { IsoDate } from "@/types/primitives";

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date in `YYYY-MM-DD` form (rejects 2026-02-30). */
export function isIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

const toUtc = (date: IsoDate) => Date.parse(`${date}T00:00:00Z`);

export const addDays = (date: IsoDate, days: number): IsoDate =>
  new Date(toUtc(date) + days * DAY_MS).toISOString().slice(0, 10) as IsoDate;

/** Whole days from `a` to `b` (positive when b is later). */
export const daysBetween = (a: IsoDate, b: IsoDate): number => Math.round((toUtc(b) - toUtc(a)) / DAY_MS);

/** Days in a month (month 1–12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** ISO weekday of a calendar date: Monday = 1 … Sunday = 7. */
export function isoWeekday(date: IsoDate): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (dow === 0 ? 7 : dow) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/** Monday of the ISO week (Mon–Sun) containing the date. */
export const isoWeekStart = (date: IsoDate): IsoDate => addDays(date, 1 - isoWeekday(date));

/** First day of the month containing the date, and the last. */
export const monthStart = (date: IsoDate): IsoDate => `${date.slice(0, 8)}01` as IsoDate;
export const monthEnd = (date: IsoDate): IsoDate =>
  `${date.slice(0, 8)}${String(daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)))).padStart(2, "0")}` as IsoDate;
