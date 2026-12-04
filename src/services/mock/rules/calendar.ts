// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Calendar arithmetic for business rules. Every date is a gym-local `YYYY-MM-DD`; every instant
// is converted with an explicit time zone. Nothing here reads the machine's time zone or the
// current time, so results are the same on any computer (tested under several TZ values).

import { addDays, daysBetween } from "@/lib/iso-date";
import type { DurationUnit } from "@/types/enums";
import type { IsoDate, IsoInstant } from "@/types/primitives";
import { fail } from "./fail";

export { addDays, daysBetween };

export const GYM_TZ = "Asia/Kolkata";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const iso = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}` as IsoDate;

function parts(date: IsoDate): [number, number, number] {
  return [Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))];
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export const minDate = (a: IsoDate, b: IsoDate): IsoDate => (a < b ? a : b);
export const maxDate = (a: IsoDate, b: IsoDate): IsoDate => (a > b ? a : b);
/** Inclusive ranges [a1, a2] and [b1, b2] share at least one day. */
export const rangesOverlap = (a1: IsoDate, a2: IsoDate, b1: IsoDate, b2: IsoDate) => a1 <= b2 && b1 <= a2;
/** Inclusive day count of [from, to]. */
export const inclusiveDays = (from: IsoDate, to: IsoDate) => daysBetween(from, to) + 1;

function positiveWhole(value: number, what: string) {
  if (!Number.isInteger(value) || value < 1) fail("VALIDATION", { [what]: value });
}

/**
 * MS-1 / A-01, calendar months: end = anniversary − 1 day, where anniversary = start + N months.
 * If the start day doesn't exist in the target month, the end is the last day of that month.
 */
export function endDateForMonths(start: IsoDate, months: number): IsoDate {
  positiveWhole(months, "months");
  const [y, m, d] = parts(start);
  const index = y * 12 + (m - 1) + months;
  const ty = Math.floor(index / 12);
  const tm = (index % 12) + 1;
  const last = daysInMonth(ty, tm);
  return d > last ? iso(ty, tm, last) : addDays(iso(ty, tm, d), -1);
}

/** MS-1, days: end = start + N − 1 (so a 1-day plan ends on its start date). */
export function endDateForDays(start: IsoDate, days: number): IsoDate {
  positiveWhole(days, "days");
  return addDays(start, days - 1);
}

/** `membership_end_date(start, unit, value)`. Month and day plans use separate rules. */
export function membershipEndDate(start: IsoDate, unit: DurationUnit, value: number): IsoDate {
  return unit === "month" ? endDateForMonths(start, value) : endDateForDays(start, value);
}

/** ISO weekday of a calendar date: Monday = 1 … Sunday = 7. */
export function isoWeekday(date: IsoDate): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (dow === 0 ? 7 : dow) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/** Monday of the ISO week (Mon–Sun) containing the date. */
export const isoWeekStart = (date: IsoDate): IsoDate => addDays(date, 1 - isoWeekday(date));

/** ISO week label, e.g. `2026-W53` (the year is the ISO week-numbering year). */
export function isoWeekLabel(date: IsoDate): string {
  const thursday = addDays(isoWeekStart(date), 3);
  const year = Number(thursday.slice(0, 4));
  const week = Math.floor(daysBetween(iso(year, 1, 1), thursday) / 7) + 1;
  return `${year}-W${pad(week)}`;
}

/** Indian financial year (April–March) of a date, e.g. 2027-03-31 → `2026-27` (PY-7, A-15). */
export function financialYear(date: IsoDate): string {
  const [y, m] = parts(date);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${pad((start + 1) % 100)}`;
}

/** First day of the month containing the date, and the last. */
export const monthStart = (date: IsoDate): IsoDate => `${date.slice(0, 8)}01` as IsoDate;
export function monthEnd(date: IsoDate): IsoDate {
  const [y, m] = parts(date);
  return iso(y, m, daysInMonth(y, m));
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();
function zoneFormatter(timeZone: string) {
  let f = zoneFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    zoneFormatters.set(timeZone, f);
  }
  return f;
}

/** Gym-local date and seconds since local midnight of an instant (BR-1). */
export function localParts(instant: IsoInstant | string, timeZone = GYM_TZ): { date: IsoDate; seconds: number } {
  const p = Object.fromEntries(zoneFormatter(timeZone).formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}` as IsoDate, seconds: Number(p.hour) * 3600 + Number(p.minute) * 60 + Number(p.second) };
}

export const gymDate = (instant: IsoInstant | string, timeZone = GYM_TZ): IsoDate => localParts(instant, timeZone).date;

/** `HH:MM` or `HH:MM:SS` as seconds since midnight. */
export function timeToSeconds(time: string): number {
  const [h, m, s = "0"] = time.split(":");
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

/**
 * The instant of a gym-local wall-clock time. Uses the zone's offset at that moment, so it stays
 * right for zones with daylight saving (none in Asia/Kolkata, but future gyms may have it).
 */
export function zonedInstant(date: IsoDate, time: string, timeZone = GYM_TZ): IsoInstant {
  const target = Date.parse(`${date}T00:00:00Z`) + timeToSeconds(time) * 1000;
  let guess = target;
  for (let i = 0; i < 2; i++) {
    const lp = localParts(new Date(guess).toISOString(), timeZone);
    const shown = Date.parse(`${lp.date}T00:00:00Z`) + lp.seconds * 1000;
    guess += target - shown;
  }
  return new Date(guess).toISOString() as IsoInstant;
}

/** Instant order by time, not by string (inputs may differ in format, e.g. with or without ms). */
export const isBefore = (a: IsoInstant | string, b: IsoInstant | string) => Date.parse(a) < Date.parse(b);

/** Whole seconds from `a` to `b`. */
export const secondsBetween = (a: IsoInstant | string, b: IsoInstant | string) => (Date.parse(b) - Date.parse(a)) / 1000;
