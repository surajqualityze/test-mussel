// Worked examples for streaks (STREAKS-AND-ACHIEVEMENTS) and renewal/churn (BUSINESS-ANALYTICS
// A-13), shared with later contract tests. Gym closed on Sundays. `source`: spec item or derived.

type Example<T> = T & { source: string };

export const gymStreakExamples: Example<{ credits: string[]; today: string; closedHolidays?: string[]; current: number; keep: boolean }>[] = [
  { credits: ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-07"], today: "2026-12-07", current: 7, keep: false, source: "AC-SA-01: Mon–Sat, Sunday closed, Monday → 7" },
  { credits: ["2026-11-30", "2026-12-01", "2026-12-02"], today: "2026-12-04", current: 0, keep: false, source: "AC-SA-02: a missed open day (Thu) resets it the next day" },
  { credits: ["2026-11-30", "2026-12-01", "2026-12-02"], today: "2026-12-03", current: 3, keep: true, source: "SA-1: today without a credit yet doesn't break it" },
  { credits: ["2026-12-01", "2026-12-01", "2026-12-02"], today: "2026-12-02", current: 2, keep: false, source: "AC-SA-04: two sessions in a day count once" },
  { credits: ["2026-12-01", "2026-12-03"], today: "2026-12-03", closedHolidays: ["2026-12-02"], current: 2, keep: false, source: "§10: a closed holiday override is skipped" },
  { credits: [], today: "2026-12-03", current: 0, keep: false, source: "boundary: no history" },
];

/** AC-SA-03: goal 3 a week; weeks start Mon 2 Nov 2026. Workouts per week, then the date asked. */
export const workoutStreakExamples: Example<{ perWeek: number[]; today: string; current: number }>[] = [
  { perWeek: [3, 3, 4, 3], today: "2026-11-29", current: 4, source: "AC-SA-03: 4 weeks met → 4" },
  { perWeek: [3, 3, 4, 3, 2], today: "2026-12-06", current: 4, source: "AC-SA-03: week 5 incomplete doesn't break it before Sunday ends" },
  { perWeek: [3, 3, 4, 3, 2], today: "2026-12-07", current: 0, source: "AC-SA-03: resets after Sunday ends" },
  { perWeek: [3, 3, 4, 3, 3], today: "2026-12-03", current: 5, source: "SA-2: the current week counts once met" },
];

/** A-13 with a 30-day window; previous membership ends 14 Feb 2027 (C-52: day 30 included). */
export const renewalWindowExamples: Example<{ nextStart: string; renewed: boolean }>[] = [
  { nextStart: "2027-02-15", renewed: true, source: "C-10: the day after" },
  { nextStart: "2027-03-16", renewed: true, source: "C-52: exactly 30 days after counts" },
  { nextStart: "2027-03-17", renewed: false, source: "boundary: 31 days after is churn" },
];
