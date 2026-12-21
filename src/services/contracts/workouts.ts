// WorkoutsService (library, templates, plans, logging, PRs; WORKOUT-LIBRARY, WORKOUT-TRACKING).
// Contract only in F2 (C-49). C-65 (F4.2.2a): a demo implementation of the member-facing part,
// and two reads added for the workout screen (`workout`, `currentWorkout`). The F2 methods are
// unchanged.

import { z } from "zod";
import { difficulties, equipmentTypes } from "@/types/enums";
import type { Exercise, MemberWorkoutPlan, PersonalRecord, WorkoutCategory, WorkoutSession, WorkoutTemplate } from "@/types/domain/workouts";
import type { ExerciseId, GymId, MemberId, WorkoutSessionId } from "@/types/primitives";
import {
  clientIdSchema,
  exerciseIdSchema,
  isoDateSchema,
  memberIdSchema,
  optionalTextSchema,
  textSchema,
  workoutPlanDayIdSchema,
  workoutSessionIdSchema,
  workoutTemplateIdSchema,
  type Page,
  type PageRequest,
} from "./common";

export const weekSchema = z.array(workoutPlanDayIdSchema.nullable()).length(7);
export type TrainingWeek = z.infer<typeof weekSchema>;

const stepOf = (step: number) => (v: number) => Math.abs(v / step - Math.round(v / step)) < 1e-9;

/** WORKOUT-TRACKING §8. Each set is upserted by its client id, so offline retries are safe. */
export const setLogSchema = z.object({
  clientId: clientIdSchema,
  setNumber: z.number().int().min(1),
  weightKg: z.number().min(0).max(500).refine(stepOf(0.25), { error: "Use steps of 0.25 kg." }).nullable(),
  reps: z.number().int().min(0).max(200).nullable(),
  durationSeconds: z.number().int().min(1).max(3 * 60 * 60).nullable(),
  distanceM: z.number().int().min(1).max(50_000).nullable(),
  rpe: z.number().min(1).max(10).refine(stepOf(0.5), { error: "Use steps of 0.5." }).nullable(),
  isWarmup: z.boolean().default(false),
  completed: z.boolean(),
});

export const logSetsSchema = z.object({
  workoutSessionId: workoutSessionIdSchema,
  exercises: z
    .array(
      z.object({
        clientId: clientIdSchema,
        exerciseId: exerciseIdSchema,
        target: z.object({count:z.number().int().min(1).max(50), reps:z.number().int().min(1).max(10800), weight:z.number().min(0).max(500).refine(stepOf(0.25)), rest:z.number().int().min(0).max(3600)}).optional(),
        removed: z.boolean().optional(),
        position: z.number().int().min(0),
        notes: optionalTextSchema(500, "Notes"),
        sets: z.array(setLogSchema).max(50),
      }),
    )
    .max(40),
});
export type LogSetsInput = z.output<typeof logSetsSchema>;

export const startWorkoutSchema = z.object({
  selection: z.array(logSetsSchema.shape.exercises.element.pick({exerciseId:true, target:true})).min(1).max(40).optional(),
  clientId: clientIdSchema,
  templateId: workoutTemplateIdSchema.nullish().transform((v) => v ?? null),
  planDayId: workoutPlanDayIdSchema.nullish().transform((v) => v ?? null),
});
export type StartWorkoutInput = z.output<typeof startWorkoutSchema>;

export const finishWorkoutSchema = z.object({ workoutSessionId: workoutSessionIdSchema, notes: optionalTextSchema(1000, "Notes") });
export type FinishWorkoutInput = z.output<typeof finishWorkoutSchema>;

export const assignWorkoutPlanSchema = z.object({
  memberId: memberIdSchema,
  name: textSchema(2, 80, "Plan name"),
  startsOn: isoDateSchema,
  endsOn: isoDateSchema.nullable(),
  days: z
    .array(
      z.object({
        dayIndex: z.number().int().min(0),
        weekday: z.number().int().min(1).max(7).nullable(),
        label: textSchema(1, 40, "Day label"),
        templateId: workoutTemplateIdSchema,
      }),
    )
    .min(1)
    .max(14),
});
export type AssignWorkoutPlanInput = z.output<typeof assignWorkoutPlanSchema>;

export const exerciseFilterSchema = z.object({
  query: z.string().trim().max(80).optional(),
  categorySlug: z.string().max(60).optional(),
  equipment: z.enum(equipmentTypes).optional(),
  difficulty: z.enum(difficulties).optional(),
  favoritesOnly: z.boolean().default(false),
});
export type ExerciseFilter = z.output<typeof exerciseFilterSchema>;

export interface WorkoutsService {
  categories(gymId: GymId): Promise<WorkoutCategory[]>;
  exercises(gymId: GymId, filter: ExerciseFilter, page: PageRequest): Promise<Page<Exercise>>;
  exercise(gymId: GymId, exerciseId: ExerciseId): Promise<Exercise>;
  toggleFavorite(gymId: GymId, exerciseId: ExerciseId): Promise<{ isFavorite: boolean }>;
  templates(gymId: GymId): Promise<WorkoutTemplate[]>;
  assignPlan(gymId: GymId, input: AssignWorkoutPlanInput): Promise<MemberWorkoutPlan>;
  schedule(gymId: GymId): Promise<{week: TrainingWeek | null; monday: TrainingWeek[number]; plans: MemberWorkoutPlan[]}>;
  choosePlan(gymId: GymId, id: MemberWorkoutPlan["id"]): Promise<void>;
  saveSchedule(gymId: GymId, week: TrainingWeek | null): Promise<void>;
  activePlan(gymId: GymId, memberId: MemberId): Promise<MemberWorkoutPlan | null>;
  startWorkout(gymId: GymId, input: StartWorkoutInput): Promise<WorkoutSession>;
  logSets(gymId: GymId, input: LogSetsInput): Promise<WorkoutSession>;
  completeWorkout(gymId: GymId, input: FinishWorkoutInput): Promise<WorkoutSession>;
  abandonWorkout(gymId: GymId, input: FinishWorkoutInput): Promise<WorkoutSession>;
  history(gymId: GymId, memberId: MemberId, page: PageRequest): Promise<Page<WorkoutSession>>;
  personalRecords(gymId: GymId, memberId: MemberId): Promise<PersonalRecord[]>;
  /** One workout with all its sets (C-65). `WORKOUT_NOT_FOUND` if there is no such workout. */
  workout(gymId: GymId, workoutSessionId: WorkoutSessionId): Promise<WorkoutSession>;
  /** The member's workout in progress, or null: there is at most one (WT-1, C-65). */
  currentWorkout(gymId: GymId, memberId: MemberId): Promise<WorkoutSession | null>;
}
