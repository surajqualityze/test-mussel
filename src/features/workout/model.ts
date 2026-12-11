// Pure helpers for the member's workout screens (F4.2.2b, C-65): which plan day is "today"
// (WT-7) and the labels the screens show. No data access here; data.ts reads, this decides.

import { isoWeekday } from "@/lib/iso-date";
import type { Difficulty, Equipment } from "@/types/enums";
import type { MemberWorkoutPlan, TemplateExercise, WorkoutPlanDay, WorkoutSession } from "@/types/domain/workouts";
import type { IsoDate } from "@/types/primitives";

export type TodayPlan =
  /** A rotation (or today's weekday) day to train. `next` is true when it follows a completed day. */
  | { kind: "day"; day: WorkoutPlanDay; schedule: "rotation" | "weekday" }
  /** A weekday schedule with nothing on today's weekday. */
  | { kind: "rest" };

/** The plan's days in rotation order. */
export const orderedDays = (plan: Pick<MemberWorkoutPlan, "days">): WorkoutPlanDay[] => [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex);

/** A weekday schedule needs every day pinned to a weekday; anything else rotates. */
export const isWeekdaySchedule = (plan: Pick<MemberWorkoutPlan, "days">): boolean => plan.days.length > 0 && plan.days.every((d) => d.weekday !== null);

/**
 * WT-7: rotation → the day after the last **completed** day of this plan (after the last day, the
 * first again); with none completed, the first day. Weekday schedule → today's weekday's day, or a
 * rest day. `history` is the member's ended workouts in any order; abandoned ones don't count.
 * Null for a plan without days.
 */
export function todayPlanDay(plan: Pick<MemberWorkoutPlan, "days">, history: readonly Pick<WorkoutSession, "status" | "planDayId" | "startedAt">[], today: IsoDate): TodayPlan | null {
  const days = orderedDays(plan);
  if (days.length === 0) return null;
  if (isWeekdaySchedule(plan)) {
    const weekday = isoWeekday(today);
    const day = days.find((d) => d.weekday === weekday);
    return day ? { kind: "day", day, schedule: "weekday" } : { kind: "rest" };
  }
  const last = history
    .filter((w) => w.status === "completed" && w.planDayId !== null && days.some((d) => d.id === w.planDayId))
    .reduce<(typeof history)[number] | null>((latest, w) => (!latest || Date.parse(w.startedAt) > Date.parse(latest.startedAt) ? w : latest), null);
  if (!last) return { kind: "day", day: days[0]!, schedule: "rotation" };
  const at = days.findIndex((d) => d.id === last.planDayId);
  return { kind: "day", day: days[(at + 1) % days.length]!, schedule: "rotation" };
}

/** "3 × 8–12", "3 × 10", "3 × 8+", "3 × 30 s", or "3 sets" when there's no rep or time target. */
export function targetLabel(t: Pick<TemplateExercise, "targetSets" | "targetRepsMin" | "targetRepsMax" | "targetSeconds">): string {
  const sets = t.targetSets;
  if (t.targetSeconds !== null) return `${sets} × ${durationLabel(t.targetSeconds)}`;
  const { targetRepsMin: min, targetRepsMax: max } = t;
  if (min !== null && max !== null) return `${sets} × ${min === max ? min : `${min}–${max}`}`;
  if (min !== null) return `${sets} × ${min}+`;
  if (max !== null) return `${sets} × up to ${max}`;
  return sets === 1 ? "1 set" : `${sets} sets`;
}

/** 45 → "45 s", 90 → "90 s", 120 → "2 min", 150 → "2 min 30 s". */
export function durationLabel(seconds: number): string {
  if (seconds < 120) return `${seconds} s`;
  const min = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${min} min ${s} s` : `${min} min`;
}

/** "Rest 90 s", or null without a rest target. */
export const restLabel = (seconds: number | null): string | null => (seconds === null ? null : `Rest ${durationLabel(seconds)}`);

/** The working sets a template asks for. */
export const totalSets = (exercises: readonly Pick<TemplateExercise, "targetSets">[]): number => exercises.reduce((n, x) => n + x.targetSets, 0);

/** Template exercises in workout order. */
export const inOrder = <T extends Pick<TemplateExercise, "position">>(exercises: readonly T[]): T[] => [...exercises].sort((a, b) => a.position - b.position);

const MUSCLES: Record<string, string> = {
  chest_upper: "Upper chest",
  chest_mid: "Mid chest",
  chest_lower: "Lower chest",
  front_delts: "Front delts",
  side_delts: "Side delts",
  rear_delts: "Rear delts",
  lats: "Lats",
  upper_back: "Upper back",
  traps: "Traps",
  lower_back: "Lower back",
  biceps: "Biceps",
  brachialis: "Brachialis",
  triceps: "Triceps",
  forearms: "Forearms",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  adductors: "Adductors",
  abductors: "Abductors",
  calves: "Calves",
  abs: "Abs",
  obliques: "Obliques",
  hip_flexors: "Hip flexors",
};

const sentenceCase = (raw: string) => {
  const words = raw.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The controlled muscle list (WORKOUT-LIBRARY §6) in words; an unknown value is shown readably. */
export const muscleLabel = (muscle: string): string => MUSCLES[muscle] ?? sentenceCase(muscle);

const EQUIPMENT: Record<Equipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  kettlebell: "Kettlebell",
  cable: "Cable",
  machine: "Machine",
  smith_machine: "Smith machine",
  bodyweight: "Bodyweight",
  band: "Band",
  bench: "Bench",
  pull_up_bar: "Pull-up bar",
  ez_bar: "EZ bar",
  trap_bar: "Trap bar",
  medicine_ball: "Medicine ball",
  other: "Other",
};

export const equipmentLabel = (equipment: Equipment): string => EQUIPMENT[equipment];

export const difficultyLabel = (difficulty: Difficulty): string => sentenceCase(difficulty);

/** "45 min", or null without an estimate. */
export const minutesLabel = (minutes: number | null): string | null => (minutes === null ? null : `${minutes} min`);
