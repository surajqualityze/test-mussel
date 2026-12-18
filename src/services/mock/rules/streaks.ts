// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// The database version is `member_streaks(gym, member)`. Pure functions only: the Progress
// service stays contract-only in Phase 1A (C-49, C-52). Streaks are computed, never stored (SA-3),
// so corrections and edits change them automatically (SA-5).

import type { IsoDate, IsoInstant } from "@/types/primitives";
import { GYM_TZ, addDays, gymDate, isoWeekStart } from "./calendar";

export interface GymStreakInput {
  /** Gym dates with an attendance credit. */
  creditDates: Iterable<IsoDate>;
  today: IsoDate;
  /** True when the gym has no hours that day (weekday closed or a closed holiday override). */
  isClosed: (date: IsoDate) => boolean;
}

/**
 * SA-1, A-09: count back from the latest gym day ≤ today. A day with a credit extends the
 * streak; a closed day is skipped (neither breaks nor extends); an open day without a credit
 * breaks it. Today without a credit (yet) doesn't break it: "Check in today to keep it".
 */
export function gymStreak(input: GymStreakInput, onDay?: (date:IsoDate,run:number)=>void): { current: number; longest: number; checkInTodayToKeep: boolean } {
  const credits = new Set(input.creditDates);
  const earliest = [...credits].sort()[0];
  const todayPending = !credits.has(input.today) && !input.isClosed(input.today);
  if (!earliest) return { current: 0, longest: 0, checkInTodayToKeep: false };

  let current = 0;
  for (let day = input.today; day >= earliest; day = addDays(day, -1)) {
    if (input.isClosed(day)) continue;
    if (credits.has(day)) current++;
    else if (day !== input.today) break;
  }

  // SA-4: the longest run over the full history, by the same rule.
  let longest = 0;
  let run = 0;
  for (let day = earliest; day <= input.today; day = addDays(day, 1)) {
    if (input.isClosed(day)) continue;
    if (credits.has(day)) {
      longest = Math.max(longest, ++run);
      onDay?.(day,run);
    }
    else if (day !== input.today) run = 0;
  }
  return { current, longest, checkInTodayToKeep: todayPending && current > 0 };
}

export interface WorkoutStreakInput {
  /** When each completed workout finished. */
  completedAt: Iterable<IsoInstant>;
  /** Goal changes in time order; a change applies from the ISO week after it was made. */
  goalChanges: readonly { changedOn: IsoDate; goal: number }[];
  /** The goal before any change (A-10 default 3). */
  initialGoal?: number;
  today: IsoDate;
  timeZone?: string;
}

/** The weekly goal in effect for the ISO week starting `weekStart` (SA-2: changes apply next week). */
export function goalForWeek(weekStart: IsoDate, changes: WorkoutStreakInput["goalChanges"], initialGoal = 3): number {
  let goal = initialGoal;
  for (const c of changes) if (isoWeekStart(c.changedOn) < weekStart) goal = c.goal;
  return goal;
}

/**
 * SA-2, A-10: consecutive ISO weeks (Mon–Sun, gym time zone) where completed workouts ≥ the goal
 * in effect that week. The current week counts once its goal is met; while incomplete it doesn't
 * break the streak until it ends.
 */
export function workoutStreak(input: WorkoutStreakInput): { current: number; longest: number } {
  const tz = input.timeZone ?? GYM_TZ;
  const perWeek = new Map<IsoDate, number>();
  for (const at of input.completedAt) {
    const week = isoWeekStart(gymDate(at, tz));
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const thisWeek = isoWeekStart(input.today);
  const met = (week: IsoDate) => (perWeek.get(week) ?? 0) >= goalForWeek(week, input.goalChanges, input.initialGoal);
  const earliest = [...perWeek.keys()].sort()[0];
  if (!earliest) return { current: 0, longest: 0 };

  let current = 0;
  for (let w = thisWeek; w >= earliest; w = addDays(w, -7)) {
    if (met(w)) current++;
    else if (w !== thisWeek) break;
  }
  let longest = 0;
  let run = 0;
  for (let w = earliest; w <= thisWeek; w = addDays(w, 7)) {
    if (met(w)) longest = Math.max(longest, ++run);
    else if (w !== thisWeek) run = 0;
  }
  return { current, longest };
}
