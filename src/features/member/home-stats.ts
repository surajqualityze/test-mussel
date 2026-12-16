// Member Home figures (F5, Figma 142:5641): pure shaping of the member's completed workouts and
// membership for the Home cards. No business rules: the weekly target comes from
// `progress.memberStreaks` (A-10), workouts from `workouts.history`, membership from
// `memberships.validity`. Every card reads the same inputs, so the figures agree with each other.

import { addDays, daysBetween, isoWeekStart } from "@/lib/iso-date";
import type { MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { WorkoutSession } from "@/types/domain/workouts";
import type { IsoDate } from "@/types/primitives";

/** Workouts per week and fitness progress look back 8 ISO weeks, this one included. */
export const HOME_WEEKS = 8;

type Done = Pick<WorkoutSession, "gymDate" | "startedAt" | "completedAt" | "status" | "exercises" | "templateId">;

const completed = <T extends Done>(sessions: readonly T[]): T[] => sessions.filter((w) => w.status === "completed");

/** Whole minutes a workout lasted, or 0 when it has no end. */
export const workoutMinutes = (w: Pick<WorkoutSession, "startedAt" | "completedAt">): number =>
  w.completedAt ? Math.max(0, Math.round((Date.parse(w.completedAt) - Date.parse(w.startedAt)) / 60_000)) : 0;

/** Kilograms lifted: weight × reps over completed working sets (warm-ups never count, A-23). */
export const workoutVolume = (w: Pick<WorkoutSession, "exercises">): number =>
  w.exercises.reduce((sum, e) => sum + e.sets.reduce((s, x) => s + (!x.isWarmup && x.completedAt && x.weightKg && x.reps ? x.weightKg * x.reps : 0), 0), 0);

export interface WeekSummary {
  /** Completed workouts this ISO week (any workout counts, planned or your own). */
  count: number;
  target: number;
  /** Mon…Sun of this week: whether a workout was completed that day. */
  days: { date: IsoDate; done: boolean; isToday: boolean; isFuture: boolean }[];
  minutes: number;
  /** The latest completed workout this week. */
  last: Done | null;
}

export function weekSummary<T extends Done>(sessions: readonly T[], today: IsoDate, target: number): WeekSummary {
  const start = isoWeekStart(today);
  const week = completed(sessions).filter((w) => w.gymDate >= start && w.gymDate <= addDays(start, 6));
  const doneOn = new Set(week.map((w) => w.gymDate));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return { date, done: doneOn.has(date), isToday: date === today, isFuture: date > today };
  });
  const last = [...week].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0] ?? null;
  return { count: week.length, target, days, minutes: week.reduce((m, w) => m + workoutMinutes(w), 0), last };
}

export interface WeekBar {
  weekStart: IsoDate;
  count: number;
  isCurrent: boolean;
}

/** Workouts per ISO week for the last `weeks` weeks, oldest first; the last is this week. */
export function weeklyBars(sessions: readonly Done[], today: IsoDate, weeks = HOME_WEEKS): WeekBar[] {
  const current = isoWeekStart(today);
  const done = completed(sessions);
  return Array.from({ length: weeks }, (_, i) => {
    const weekStart = addDays(current, -7 * (weeks - 1 - i));
    const end = addDays(weekStart, 6);
    return { weekStart, count: done.filter((w) => w.gymDate >= weekStart && w.gymDate <= end).length, isCurrent: weekStart === current };
  });
}

/** Full weeks (this week excluded) that met the target, for "Target met in 6 of the last 7 full weeks". */
export function targetMet(bars: readonly WeekBar[], target: number): { met: number; of: number } {
  const full = bars.filter((b) => !b.isCurrent);
  return { met: full.filter((b) => b.count >= target).length, of: full.length };
}

export interface FitnessProgress {
  /** Average workout length over the last 4 weeks, and the change from the 4 before (null when either has none). */
  avgMinutes: number | null;
  avgDelta: number | null;
  /** Kilograms lifted in the last 4 weeks, the % change from the 4 before, and per week (oldest first). */
  volumeKg: number;
  volumeDeltaPct: number | null;
  volumeByWeek: number[];
  /** Average workout minutes per week (0 for a week without one), oldest first: the sparkline. */
  minutesByWeek: number[];
  /** The heaviest working set in the last 4 weeks. */
  best: { weightKg: number; reps: number; exerciseId: string; date: IsoDate } | null;
}

/** "Last 4 weeks vs the 4 before" (Figma 142:5804), counted in whole ISO weeks ending this week. */
export function fitnessProgress(sessions: readonly Done[], today: IsoDate): FitnessProgress {
  const current = isoWeekStart(today);
  const recentFrom = addDays(current, -21);
  const priorFrom = addDays(current, -49);
  const done = completed(sessions);
  const recent = done.filter((w) => w.gymDate >= recentFrom && w.gymDate <= today);
  const prior = done.filter((w) => w.gymDate >= priorFrom && w.gymDate < recentFrom);
  const avg = (list: Done[]) => (list.length ? Math.round(list.reduce((m, w) => m + workoutMinutes(w), 0) / list.length) : null);
  const volume = (list: Done[]) => list.reduce((v, w) => v + workoutVolume(w), 0);
  const avgMinutes = avg(recent);
  const priorAvg = avg(prior);
  const volumeKg = volume(recent);
  const priorVolume = volume(prior);
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const from = addDays(recentFrom, 7 * i);
    return recent.filter((w) => w.gymDate >= from && w.gymDate <= addDays(from, 6));
  });
  let best: FitnessProgress["best"] = null;
  for (const w of recent)
    for (const e of w.exercises)
      for (const x of e.sets)
        if (!x.isWarmup && x.completedAt && x.weightKg && x.reps && (!best || x.weightKg > best.weightKg || (x.weightKg === best.weightKg && x.reps > best.reps)))
          best = { weightKg: x.weightKg, reps: x.reps, exerciseId: e.exerciseId, date: w.gymDate };
  return {
    avgMinutes,
    avgDelta: avgMinutes !== null && priorAvg !== null ? avgMinutes - priorAvg : null,
    volumeKg,
    volumeDeltaPct: priorVolume > 0 ? Math.round(((volumeKg - priorVolume) / priorVolume) * 100) : null,
    volumeByWeek: weeks.map((list) => volume(list)),
    minutesByWeek: weeks.map((list) => avg(list) ?? 0),
    best,
  };
}

/** How much of the current term has passed (0–1), for the "68 days left on Pro" meter; null without an active term. */
export function termUsed(validity: MemberValidity, memberships: readonly Pick<MembershipView, "id" | "startDate">[], today: IsoDate): number | null {
  if (validity.status !== "active") return null;
  const term = memberships.find((m) => m.id === validity.membershipId);
  if (!term) return null;
  const length = daysBetween(term.startDate, validity.effectiveEndDate) + 1;
  return length > 0 ? Math.min(1, Math.max(0, daysBetween(term.startDate, today) / length)) : null;
}

/** "1.2 t" from kilograms, one decimal place, as Figma's "26.4 t". */
export const tonnes = (kg: number): string => (kg / 1000).toFixed(1);
