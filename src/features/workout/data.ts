"use client";

// The member's workout data layer (F4.2.2b, C-65): the only route from the Workout screens to
// WorkoutsService. Runs as the signed-in member; the service keeps its own checks. Built on
// the member app's query hook, so these refresh with demo changes and load the demo runtime on
// demand (C-63). Phase 1B swaps the implementation behind the services; screens don't change.

import { toActionResult } from "@/lib/result";
import { isoWeekday } from "@/lib/iso-date";
import type { TrainingWeek, LogSetsInput } from "@/services/contracts/workouts";
import type { ClientId, WorkoutPlanDayId } from "@/types/primitives";
import { ServiceError } from "@/lib/errors";
import { services, useQuery, type Query } from "@/features/member/data";
import type { Exercise, MemberWorkoutPlan, TemplateExercise, WorkoutPlanDay, WorkoutSession, WorkoutTemplate } from "@/types/domain/workouts";
import type { ExerciseId, GymId, IsoDate, MemberId } from "@/types/primitives";
import { inOrder, todayPlanDay, type TodayPlan } from "./model";

export type { Query } from "@/features/member/data";

/** How many ended workouts to look through for the last completed plan day (WT-7). */
const HISTORY_PAGES = 5;

export interface WorkoutOverview {
  plan: MemberWorkoutPlan;
  /** The plan's templates by id (one per day). */
  templates: ReadonlyMap<string, WorkoutTemplate>;
  plans: MemberWorkoutPlan[];
  monday: TrainingWeek[number];
  week: TrainingWeek | null;
  today: TodayPlan | null;
}

/** "Not found" reads (a stale link, an id from another member) become null, not an error. */
async function orNull<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof ServiceError && (error.code === "NOT_FOUND" || error.code === "VALIDATION")) return null;
    throw error;
  }
}

/** The member's ended workouts, newest first, enough pages to find the last completed plan day. */
async function recentHistory(gymId: GymId, memberId: MemberId, planDayIds: ReadonlySet<string>): Promise<WorkoutSession[]> {
  const { workouts } = await services();
  const items: WorkoutSession[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < HISTORY_PAGES; page++) {
    const result = await workouts.history(gymId, memberId, { cursor, limit: 100 });
    items.push(...result.items);
    if (result.items.some((w) => w.status === "completed" && w.planDayId !== null && planDayIds.has(w.planDayId))) break;
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return items;
}

async function readPlan(gymId: GymId, memberId: MemberId): Promise<{ plan: MemberWorkoutPlan; templates: Map<string, WorkoutTemplate> } | null> {
  const { workouts } = await services();
  const [plan, templates] = await Promise.all([workouts.activePlan(gymId, memberId), workouts.templates(gymId)]);
  if (!plan) return null;
  return { plan, templates: new Map(templates.map((t) => [t.id, t])) };
}

/** The active plan, its templates and today's plan day (WT-7); null when the gym hasn't assigned one. */
export function useWorkoutOverview(gymId: GymId, memberId: MemberId, today: IsoDate | null): Query<WorkoutOverview | null> {
  return useQuery(today && `workout-overview:${memberId}:${today}`, async () => {
    const { workouts } = await services();
    const [read, { week, monday, plans }] = await Promise.all([
      readPlan(gymId, memberId),
      workouts.schedule(gymId),
    ]);
    if (!read) return null;
    if (week || (monday && isoWeekday(today!) === 1)) {
      const weekday = isoWeekday(today!);
      const day = read.plan.days.find(d => d.id === (week ? week[weekday - 1] : monday));
      const selected: TodayPlan = day ? { kind: "day", day: { ...day, weekday }, schedule: "weekday" } : { kind: "rest" };
      return { ...read, week, monday, plans, today: selected };
    }
    const history = await recentHistory(gymId, memberId, new Set(read.plan.days.map((d) => d.id)));
    return { ...read, week, monday, plans, today: todayPlanDay(read.plan, history, today!) };
  });
}

/** The member's workout in progress, or null (WT-1: at most one). */
export function useCurrentWorkout(gymId: GymId, memberId: MemberId): Query<WorkoutSession | null> {
  return useQuery(`current-workout:${memberId}`, async () => (await services()).workouts.currentWorkout(gymId, memberId));
}

export interface PlanDayView {
  plan: MemberWorkoutPlan;
  day: WorkoutPlanDay;
  template: WorkoutTemplate;
  /** The template's exercises in order, each with its library entry (null if it's gone). */
  exercises: { target: TemplateExercise; exercise: Exercise | null }[];
}

/** One day of the member's own active plan, or null if it isn't in it. */
export function usePlanDay(gymId: GymId, memberId: MemberId, planDayId: string): Query<PlanDayView | null> {
  return useQuery(`plan-day:${memberId}:${planDayId}`, async () => {
    const read = await readPlan(gymId, memberId);
    const day = read?.plan.days.find((d) => d.id === planDayId);
    const template = day && read?.templates.get(day.templateId);
    if (!read || !day || !template) return null;
    const { workouts } = await services();
    const targets = inOrder(template.exercises);
    const exercises = await Promise.all(targets.map((t) => orNull(() => workouts.exercise(gymId, t.exerciseId))));
    return { plan: read.plan, day, template, exercises: targets.map((target, i) => ({ target, exercise: exercises[i] ?? null })) };
  });
}

export interface PlannedExerciseView {
  day: WorkoutPlanDay;
  /** This exercise's target in the day's template; null if the template doesn't have it. */
  target: TemplateExercise | null;
  exercise: Exercise;
  /** Shown with demo exercise text that no trainer has reviewed (C-65 D3); null for reviewed content. */
  contentLabel: string | null;
}

/** An exercise as planned for one of the member's plan days; null if either isn't found. */
export function usePlannedExercise(gymId: GymId, memberId: MemberId, planDayId: string, exerciseId: string): Query<PlannedExerciseView | null> {
  return useQuery(`planned-exercise:${memberId}:${planDayId}:${exerciseId}`, async () => {
    const { workouts } = await services();
    const [read, exercise] = await Promise.all([readPlan(gymId, memberId), orNull(() => workouts.exercise(gymId, exerciseId as ExerciseId))]);
    const day = read?.plan.days.find((d) => d.id === planDayId);
    if (!read || !day || !exercise) return null;
    const target = read.templates.get(day.templateId)?.exercises.find((x) => x.exerciseId === exercise.id) ?? null;
    // Phase 1A: every exercise is demo text (C-65 D3). The label is read with the runtime, so the
    // catalogue never lands in the app's first JavaScript.
    const { DEMO_EXERCISE_LABEL } = await import("@/services/fixtures/workouts");
    return { day, target, exercise, contentLabel: DEMO_EXERCISE_LABEL };
  });
}

export function startDay(gymId: GymId, memberId: MemberId, planDayId: WorkoutPlanDayId | null) {
  return toActionResult(async () => {
    const { workouts } = await services();
    return await workouts.currentWorkout(gymId, memberId) ?? workouts.startWorkout(gymId, { planDayId, templateId: null, clientId: crypto.randomUUID() as ClientId });
  }, "mock");
}

export function saveSets(workout: WorkoutSession, exercises: LogSetsInput["exercises"]) {
  return toActionResult(async () => (await services()).workouts.logSets(workout.gymId, { workoutSessionId: workout.id, exercises }), "mock");
}

export function finish(workout: WorkoutSession, notes: string) {
  return toActionResult(async () => (await services()).workouts.completeWorkout(workout.gymId, { workoutSessionId: workout.id, notes: notes.trim() || null }), "mock");
}

export function useTraining(gymId: GymId, memberId: MemberId) {
  return useQuery("training:" + memberId, async () => {
    const { workouts } = await services();
    const [active, templates, catalogue] = await Promise.all([
      workouts.currentWorkout(gymId, memberId), workouts.templates(gymId),
      workouts.exercises(gymId, { favoritesOnly: false }, { cursor: null, limit: 100 }),
    ]);
    const history: WorkoutSession[] = [];
    let cursor: string | null = null;
    do {
      const page = await workouts.history(gymId, memberId, { cursor, limit: 100 });
      history.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return { active, templates, catalogue: catalogue.items, history };
  });
}

export function addSelection(gymId: GymId, memberId: MemberId, active: WorkoutSession | null, choices: Pick<LogSetsInput["exercises"][number],"exerciseId" | "target">[], planDayId: WorkoutPlanDayId | null = null) {
  return toActionResult(async () => {
    const { workouts } = await services();
    const current = await workouts.currentWorkout(gymId,memberId);
    if (current?.id !== active?.id) throw new ServiceError("WORKOUT_NOT_IN_PROGRESS", "mock");
    if (!current) return workouts.startWorkout(gymId,{clientId:crypto.randomUUID() as ClientId, planDayId, templateId:null, selection:choices});
    const session = current;
    const last = Math.max(0,...session.exercises.map(e => e.position));
    return workouts.logSets(gymId, { workoutSessionId:session.id, exercises:choices.map((choice,i) => ({
      ...choice, position:last+i+1, sets:[], notes:null, clientId:crypto.randomUUID() as ClientId,
    })) });
  }, "mock");
}

export function saveSchedule(gymId: GymId, week: TrainingWeek | null) {
  return toActionResult(async () => (await services()).workouts.saveSchedule(gymId, week), "mock");
}

export function choosePlan(gymId: GymId, id: MemberWorkoutPlan["id"]) {
  return toActionResult(async () => (await services()).workouts.choosePlan(gymId,id), "mock");
}
