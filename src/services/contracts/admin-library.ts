import { z } from "zod";
import { difficulties, equipmentTypes, exerciseMechanics, trackingTypes } from "@/types/enums";
import { exerciseIdSchema, optionalTextSchema, textSchema, workoutTemplateIdSchema } from "./common";
import type { Exercise, WorkoutTemplate, WorkoutCategory } from "@/types/domain/workouts";
import type { GymId } from "@/types/primitives";

export const exerciseInput = z.object({
  id: exerciseIdSchema.optional(),
  categoryId: z.guid().brand<"WorkoutCategoryId">(),
  name: textSchema(2, 80, "Name"),
  primaryMuscle: textSchema(2, 60, "Primary muscle"),
  difficulty: z.enum(difficulties),
  mechanics: z.enum(exerciseMechanics),
  equipment: z.array(z.enum(equipmentTypes)).min(1),
  instructions: z
    .array(textSchema(1, 500, "Instruction"))
    .min(1)
    .max(30),
  safetyNotes: z.array(textSchema(1, 500, "Safety note")).max(20),
  trackingType: z.enum(trackingTypes),
  videoUrl: z.url({ protocol: /^https$/ }).nullable(),
  isPublished: z.boolean(),
});
export const templateInput = z.object({
  id: workoutTemplateIdSchema.optional(),
  name: textSchema(2, 80, "Plan name"),
  description: optionalTextSchema(500, "Description"),
  goal: optionalTextSchema(120, "Goal"),
  estMinutes: z.int().min(1).max(600),
  isLibrary: z.boolean(),
  exercises: z
    .array(
      z.object({
        exerciseId: exerciseIdSchema,
        targetSets: z.int().min(1).max(20),
        reps: z.int().min(1).max(200).nullable(),
        seconds: z.int().min(1).max(10800).nullable(),
        restSeconds: z.int().min(0).max(600),
      }),
    )
    .min(1)
    .max(50),
});
export interface LibraryService {
  list(gym: GymId): Promise<{ categories: WorkoutCategory[]; exercises: Exercise[]; plans: WorkoutTemplate[] }>;
  exercise(gym: GymId, input: z.output<typeof exerciseInput>): Promise<Exercise>;
  template(gym: GymId, input: z.output<typeof templateInput>): Promise<WorkoutTemplate>;
}
