// Worked examples for membership rules, kept as data so the F2d contract tests and the Phase 1B
// database tests can check the same answers (TESTING; FRONTEND-DATA-STRATEGY §9).
// `source` says where each answer comes from: a spec example/acceptance criterion, or a boundary
// case derived from the rule text (listed in the approved F2c plan, C-52).

type Example<T> = T & { source: string };

/** MS-1 / A-01, calendar months. */
export const monthEndExamples: Example<{ start: string; months: number; end: string }>[] = [
  { start: "2027-01-15", months: 1, end: "2027-02-14", source: "MS-1 example, A-01" },
  { start: "2027-01-31", months: 1, end: "2027-02-28", source: "MS-1 example, A-01" },
  { start: "2028-01-31", months: 1, end: "2028-02-29", source: "MS-1 example (leap year), A-01" },
  { start: "2026-11-30", months: 3, end: "2027-02-28", source: "MS-1 example, A-01" },
  { start: "2027-03-01", months: 12, end: "2028-02-29", source: "MS-1 example" },
  { start: "2028-02-29", months: 12, end: "2029-02-28", source: "boundary: leap-day start, target month has no 29th" },
  { start: "2028-02-29", months: 1, end: "2028-03-28", source: "boundary: leap-day start" },
  { start: "2028-01-30", months: 1, end: "2028-02-29", source: "boundary: 30th into leap February" },
  { start: "2028-01-29", months: 1, end: "2028-02-28", source: "boundary: 29th exists in leap February" },
  { start: "2027-01-29", months: 1, end: "2027-02-28", source: "boundary: 29th missing in February" },
  { start: "2027-03-31", months: 1, end: "2027-04-30", source: "boundary: 31st into a 30-day month" },
  { start: "2026-12-31", months: 2, end: "2027-02-28", source: "boundary: year rollover, month end" },
  { start: "2026-08-31", months: 6, end: "2027-02-28", source: "boundary: month end, 6 months" },
  { start: "2026-11-15", months: 3, end: "2027-02-14", source: "boundary: year rollover" },
];

/** MS-1, day-based plans. */
export const dayEndExamples: Example<{ start: string; days: number; end: string }>[] = [
  { start: "2026-12-10", days: 30, end: "2027-01-08", source: "MS-1 example" },
  { start: "2026-12-10", days: 1, end: "2026-12-10", source: "boundary: 1-day plan ends on its start" },
  { start: "2028-02-15", days: 30, end: "2028-03-15", source: "boundary: crosses leap February" },
  { start: "2027-02-15", days: 30, end: "2027-03-16", source: "boundary: crosses common February" },
  { start: "2027-03-01", days: 365, end: "2028-02-28", source: "boundary: 365 days vs 12 months" },
];

/** Renewal after a 14 Feb end starts 15 Feb (MS-5, C-10, AC-MSH-02). */
export const renewalExamples: Example<{ effectiveEnd: string; today: string; chosen: string | null; start: string }>[] = [
  { effectiveEnd: "2027-02-14", today: "2027-02-01", chosen: null, start: "2027-02-15", source: "AC-MSH-02 (renewed early)" },
  { effectiveEnd: "2027-02-14", today: "2027-01-16", chosen: null, start: "2027-02-15", source: "AC-MSH-02 (regardless of renewal date)" },
  { effectiveEnd: "2027-02-14", today: "2027-02-14", chosen: null, start: "2027-02-15", source: "boundary: renewed on the end date" },
  { effectiveEnd: "2027-02-14", today: "2027-02-24", chosen: null, start: "2027-02-24", source: "AC-MSH-03 (10-day lapse → today)" },
  { effectiveEnd: "2027-02-14", today: "2027-02-24", chosen: "2027-02-26", start: "2027-02-26", source: "A-02 (lapsed: staff-chosen date)" },
];

/** AC-MSH-07: status on boundary dates of a 15 Jan – 14 Feb 2027 membership. */
export const statusBoundaryExamples: Example<{ on: string; graceDays: number; status: string }>[] = [
  { on: "2027-01-14", graceDays: 3, status: "upcoming", source: "AC-MSH-07 (day before start)" },
  { on: "2027-01-15", graceDays: 3, status: "active", source: "AC-MSH-07 (start)" },
  { on: "2027-02-14", graceDays: 3, status: "active", source: "AC-MSH-07 (end)" },
  { on: "2027-02-15", graceDays: 3, status: "grace", source: "AC-MSH-07 (end + 1)" },
  { on: "2027-02-17", graceDays: 3, status: "grace", source: "AC-MSH-07 (end + grace)" },
  { on: "2027-02-18", graceDays: 3, status: "expired", source: "AC-MSH-07 (end + grace + 1)" },
  { on: "2027-02-15", graceDays: 0, status: "expired", source: "C-07 (grace 0, end + 1)" },
];

/** MS-10 with half-up rounding to whole paise (C-52). */
export const discountExamples: Example<{ list: number; percent: number; discount: number }>[] = [
  { list: 800_000, percent: 10, discount: 80_000, source: "demo preset: 10% off ₹8,000" },
  { list: 100_005, percent: 10, discount: 10_001, source: "C-52: 10_000.5 paise rounds half up" },
  { list: 100_004, percent: 10, discount: 10_000, source: "C-52: 10_000.4 paise rounds down" },
  { list: 99_999, percent: 12.5, discount: 12_500, source: "C-52: 12_499.875 rounds up" },
  { list: 300_000, percent: 100, discount: 300_000, source: "MS-10: 100% → final ₹0" },
  { list: 300_000, percent: 0, discount: 0, source: "MS-10: 0%" },
];
