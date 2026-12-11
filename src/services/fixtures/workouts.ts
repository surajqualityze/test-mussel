// Workout library seed data (EXERCISE-STARTER-CATALOG, C-65). Server-safe and deterministic.
//
// DEMO CONTENT (C-65, D3): ten exercises from the starter catalogue's Full Body A and B templates,
// written once in `exercises.json` in the catalogue's content format (C-37: kept for the Phase 1B
// seed). The text is general technique guidance, not reviewed by a trainer. It is published only
// in the browser demo, where screens label it "Demo content · not reviewed by a trainer". The
// production rule is unchanged: real exercises stay unpublished until a certified trainer at the
// gym reviews them, and this exception doesn't apply to them.
//
// No starting weights, records, workout history or trainers are seeded.

import type { Exercise, TemplateExercise, WorkoutCategory, WorkoutTemplate } from "@/types/domain/workouts";
import type { Difficulty, Equipment, ExerciseMechanics, TrackingType } from "@/types/enums";
import type { ExerciseId, TemplateExerciseId, UserId, WorkoutCategoryId, WorkoutTemplateId } from "@/types/primitives";
import catalogue from "./exercises.json";
import { GYM_ID } from "./gym";

/** The label every screen shows on demo exercise content (C-65, D3). */
export const DEMO_EXERCISE_LABEL = "Demo content · not reviewed by a trainer";

const categoryId = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}` as WorkoutCategoryId;

/** WORKOUT-LIBRARY §3: the nine member-facing categories, in display order. Global (no gym). */
export const workoutCategories: readonly WorkoutCategory[] = [
  ["chest", "Chest"],
  ["back", "Back"],
  ["shoulders", "Shoulders"],
  ["biceps", "Biceps"],
  ["triceps", "Triceps"],
  ["legs", "Legs"],
  ["abs-core", "Abs & Core"],
  ["forearms", "Forearms"],
  ["full-body", "Full Body"],
].map(([slug, name], i) => ({ id: categoryId(i + 1), gymId: null, slug, name, description: null, imagePath: null, sortOrder: i + 1 }));

/** Fixed ids, so plans and logs keep pointing at the same exercise across reseeds. */
export const EXERCISE_IDS = {
  "goblet-squat": "e0000000-0000-4000-8000-000000000001",
  "dumbbell-bench-press": "e0000000-0000-4000-8000-000000000002",
  "lat-pulldown": "e0000000-0000-4000-8000-000000000003",
  "romanian-deadlift": "e0000000-0000-4000-8000-000000000004",
  plank: "e0000000-0000-4000-8000-000000000005",
  "leg-press": "e0000000-0000-4000-8000-000000000006",
  "seated-dumbbell-shoulder-press": "e0000000-0000-4000-8000-000000000007",
  "seated-cable-row": "e0000000-0000-4000-8000-000000000008",
  "walking-lunge": "e0000000-0000-4000-8000-000000000009",
  "dead-bug": "e0000000-0000-4000-8000-000000000010",
} as const satisfies Record<string, string>;
export type DemoExerciseSlug = keyof typeof EXERCISE_IDS;

const exerciseId = (slug: DemoExerciseSlug) => EXERCISE_IDS[slug] as ExerciseId;

/** One catalogue entry (EXERCISE-STARTER-CATALOG's content template). */
type CatalogueEntry = (typeof catalogue)[number];

function toExercise(e: CatalogueEntry): Exercise {
  const category = workoutCategories.find((c) => c.slug === e.category);
  if (!category) throw new Error(`exercises.json: unknown category "${e.category}" for ${e.slug}`);
  if (!(e.slug in EXERCISE_IDS)) throw new Error(`exercises.json: no fixed id for ${e.slug}`);
  return {
    id: exerciseId(e.slug as DemoExerciseSlug),
    gymId: null,
    slug: e.slug,
    name: e.name,
    categoryId: category.id,
    primaryMuscle: e.primary_muscle,
    secondaryMuscles: [...e.secondary_muscles],
    equipment: e.equipment as Equipment[],
    difficulty: e.difficulty as Difficulty,
    mechanics: e.mechanics as ExerciseMechanics,
    imagePath: e.image_path,
    videoUrl: e.video_url,
    instructions: [...e.instructions],
    defaultSets: e.default_sets,
    defaultRepsMin: e.default_reps_min,
    defaultRepsMax: e.default_reps_max,
    defaultRestSeconds: e.default_rest_seconds,
    breathing: e.breathing,
    commonMistakes: [...e.common_mistakes],
    safetyNotes: [...e.safety_notes],
    trackingType: e.tracking_type as TrackingType,
    // Demo only (D3): published so the mock can show it, under the demo-content label.
    isPublished: true,
  };
}

/** The demo exercise library, a fresh copy each call. */
export const demoExercises = (): Exercise[] => catalogue.map(toExercise);

export const TEMPLATE_IDS = {
  fullBodyA: "d0000000-0000-4000-8000-000000000001" as WorkoutTemplateId,
  fullBodyB: "d0000000-0000-4000-8000-000000000002" as WorkoutTemplateId,
} as const;

/**
 * A template row from the exercise's catalogue defaults (WL-5). No target weights: those would be
 * invented. Time-based exercises carry their target in `targetSeconds` (the lower end of the
 * catalogue's range), because `Exercise` has no default duration field.
 */
function row(template: number, position: number, slug: DemoExerciseSlug, extra: { targetSeconds?: number; notes?: string } = {}): TemplateExercise {
  const e = catalogue.find((x) => x.slug === slug)!;
  return {
    id: `d0000000-0001-4000-8000-${String(template * 100 + position).padStart(12, "0")}` as TemplateExerciseId,
    exerciseId: exerciseId(slug),
    position,
    targetSets: e.default_sets,
    targetRepsMin: e.default_reps_min,
    targetRepsMax: e.default_reps_max,
    targetWeightKg: null,
    targetSeconds: extra.targetSeconds ?? null,
    restSeconds: e.default_rest_seconds,
    notes: extra.notes ?? null,
  };
}

/** EXERCISE-STARTER-CATALOG "Starter workout templates": Full Body A and B (beginner). */
export function demoWorkoutTemplates(createdBy: UserId): WorkoutTemplate[] {
  const base = { gymId: GYM_ID, goal: null, estMinutes: 45, createdBy, ownerMemberId: null, isLibrary: true, archivedAt: null };
  return [
    {
      ...base,
      id: TEMPLATE_IDS.fullBodyA,
      name: "Full Body A",
      description: "Beginner full-body session from the starter library.",
      exercises: [
        row(1, 1, "goblet-squat"),
        row(1, 2, "dumbbell-bench-press"),
        row(1, 3, "lat-pulldown"),
        row(1, 4, "romanian-deadlift"),
        row(1, 5, "plank", { targetSeconds: 30 }),
      ],
    },
    {
      ...base,
      id: TEMPLATE_IDS.fullBodyB,
      name: "Full Body B",
      description: "Beginner full-body session from the starter library.",
      exercises: [
        row(2, 1, "leg-press"),
        row(2, 2, "seated-dumbbell-shoulder-press"),
        row(2, 3, "seated-cable-row"),
        row(2, 4, "walking-lunge", { notes: "Reps per leg." }),
        row(2, 5, "dead-bug", { notes: "Reps per side." }),
      ],
    },
  ];
}

/** Meera's plan (Member A): the two templates as a rotation, no fixed weekdays (WT-7). */
export const demoPlanDays = [
  { dayIndex: 1, weekday: null, label: "Full Body A", templateId: TEMPLATE_IDS.fullBodyA },
  { dayIndex: 2, weekday: null, label: "Full Body B", templateId: TEMPLATE_IDS.fullBodyB },
] as const;
export const DEMO_PLAN_NAME = "Beginner full body";
