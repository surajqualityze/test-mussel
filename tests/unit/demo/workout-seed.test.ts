import { describe, expect, it } from "vitest";
import catalogue from "@/services/fixtures/exercises.json";
import { personas } from "@/services/fixtures/people";
import { DEMO_EXERCISE_LABEL, EXERCISE_IDS, TEMPLATE_IDS, workoutCategories } from "@/services/fixtures/workouts";
import { generateDemoData } from "@/services/mock/seed/generate";
import { checkWorkoutInvariants } from "@/services/mock/store/workout-invariants";
import type { WorkoutSessionRecord } from "@/services/mock/store/records";
import { validateDemoData } from "@/services/mock/store/validate-import";
import { difficulties, equipmentTypes, exerciseMechanics, trackingTypes } from "@/types/enums";
import type { ClientId, ExerciseId, IsoDate, IsoInstant, WorkoutSessionId } from "@/types/primitives";

// C-65 (F4.2.2a), seed version 3: the demo workout library, two library templates, Member A's
// plan, and nothing invented about anyone's training (no history, records, weights or trainers).

const today = "2026-12-04" as IsoDate;
const data = generateDemoData(today);
const owner = personas.find((p) => p.key === "owner")!;
const memberOf = (key: "memberA" | "memberB") => data.members.find((m) => m.userId === personas.find((p) => p.key === key)!.userId)!;

/** WORKOUT-LIBRARY §6: the controlled muscle list (chest split into upper, mid and lower). */
const MUSCLES = new Set([
  "chest_upper", "chest_mid", "chest_lower", "front_delts", "side_delts", "rear_delts", "lats", "upper_back", "traps", "lower_back", "biceps", "brachialis",
  "triceps", "forearms", "quads", "hamstrings", "glutes", "adductors", "abductors", "calves", "abs", "obliques", "hip_flexors",
]);

/** EXERCISE-STARTER-CATALOG's table rows for these ten: level and sets × reps · rest. */
const CATALOGUE_DEFAULTS: Record<string, [string, number, number | null, number | null, number]> = {
  "goblet-squat": ["beginner", 3, 10, 12, 75],
  "dumbbell-bench-press": ["beginner", 3, 8, 12, 90],
  "lat-pulldown": ["beginner", 3, 8, 12, 90],
  "romanian-deadlift": ["intermediate", 3, 8, 10, 120],
  plank: ["beginner", 3, null, null, 45],
  "leg-press": ["beginner", 3, 10, 12, 120],
  "seated-dumbbell-shoulder-press": ["beginner", 3, 8, 12, 90],
  "seated-cable-row": ["beginner", 3, 10, 12, 75],
  "walking-lunge": ["beginner", 3, 10, 12, 90],
  "dead-bug": ["beginner", 3, 8, 10, 45],
};

describe("demo workout library (C-65, D3)", () => {
  it("has the nine categories in display order, all global", () => {
    expect(data.workoutCategories.map((c) => c.name)).toEqual(["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Legs", "Abs & Core", "Forearms", "Full Body"]);
    expect(data.workoutCategories.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(data.workoutCategories.every((c) => c.gymId === null)).toBe(true);
  });

  it("has the ten Full Body A and B exercises with the catalogue's defaults", () => {
    expect(data.exercises.map((e) => e.slug).sort()).toEqual(Object.keys(EXERCISE_IDS).sort());
    for (const e of data.exercises) {
      const [difficulty, sets, min, max, rest] = CATALOGUE_DEFAULTS[e.slug];
      expect([e.difficulty, e.defaultSets, e.defaultRepsMin, e.defaultRepsMax, e.defaultRestSeconds], e.slug).toEqual([difficulty, sets, min, max, rest]);
      expect(e.id, e.slug).toBe(EXERCISE_IDS[e.slug as keyof typeof EXERCISE_IDS]);
    }
  });

  it("is complete enough to publish in the demo, with no media and nothing outside the controlled lists", () => {
    for (const e of data.exercises) {
      expect(e.isPublished, e.slug).toBe(true);
      expect(e.gymId, e.slug).toBeNull();
      expect([e.imagePath, e.videoUrl], e.slug).toEqual([null, null]);
      expect(e.instructions.length, e.slug).toBeGreaterThanOrEqual(3);
      expect(e.breathing, e.slug).toBeTruthy();
      expect(e.commonMistakes.length, e.slug).toBeGreaterThan(0);
      expect(e.safetyNotes.length, e.slug).toBeGreaterThan(0);
      expect(e.name.length, e.slug).toBeGreaterThanOrEqual(3);
      expect(e.name.length, e.slug).toBeLessThanOrEqual(80);
      for (const m of [e.primaryMuscle, ...e.secondaryMuscles]) expect(MUSCLES.has(m), `${e.slug}: ${m}`).toBe(true);
      for (const q of e.equipment) expect(equipmentTypes, e.slug).toContain(q);
      expect(difficulties).toContain(e.difficulty);
      expect(exerciseMechanics).toContain(e.mechanics);
      expect(trackingTypes).toContain(e.trackingType);
      expect(workoutCategories.some((c) => c.id === e.categoryId), e.slug).toBe(true);
    }
  });

  it("gives no medical advice in the demo text, and carries the demo-content label", () => {
    const text = catalogue.flatMap((e) => [...e.instructions, e.breathing, ...e.common_mistakes, ...e.safety_notes]).join(" ");
    expect(text).not.toMatch(/doctor|physio|injur|medical|diagnos|prescri|treat/i);
    expect(DEMO_EXERCISE_LABEL).toBe("Demo content · not reviewed by a trainer");
  });
});

describe("library templates and plans (C-65)", () => {
  it("has Full Body A and B from the starter catalogue, with targets from the defaults and no weights", () => {
    const [a, b] = [TEMPLATE_IDS.fullBodyA, TEMPLATE_IDS.fullBodyB].map((id) => data.workoutTemplates.find((t) => t.id === id)!);
    const names = (t: typeof a) => t.exercises.map((x) => data.exercises.find((e) => e.id === x.exerciseId)!.name);
    expect(names(a)).toEqual(["Goblet Squat", "Dumbbell Bench Press", "Lat Pulldown", "Romanian Deadlift", "Plank"]);
    expect(names(b)).toEqual(["Leg Press", "Seated Dumbbell Shoulder Press", "Seated Cable Row", "Walking Lunge", "Dead Bug"]);
    for (const t of [a, b]) {
      expect(t).toMatchObject({ isLibrary: true, ownerMemberId: null, archivedAt: null, createdBy: owner.userId });
      expect(t.exercises.map((x) => x.position)).toEqual([1, 2, 3, 4, 5]);
      expect(t.exercises.every((x) => x.targetWeightKg === null)).toBe(true);
    }
    // The plank is timed: its target is in seconds, not reps.
    expect(a.exercises[4]).toMatchObject({ targetRepsMin: null, targetRepsMax: null, targetSeconds: 30 });
  });

  it("gives Member A one active rotation plan assigned by the gym, and nobody else a plan", () => {
    expect(data.workoutPlans).toHaveLength(1);
    const plan = data.workoutPlans[0];
    expect(plan).toMatchObject({ memberId: memberOf("memberA").id, assignedBy: owner.userId, isActive: true, startsOn: today, endsOn: null });
    expect(plan.days.map((d) => [d.dayIndex, d.weekday, d.label])).toEqual([
      [1, null, "Full Body A"],
      [2, null, "Full Body B"],
    ]);
    expect(data.workoutPlans.some((p) => p.memberId === memberOf("memberB").id)).toBe(false);
  });

  it("seeds no workouts, so no history, records or streak is invented", () => {
    expect(data.workoutSessions).toEqual([]);
  });

  it("is deterministic and passes every check an import would run", () => {
    expect(generateDemoData(today)).toEqual(data);
    expect(checkWorkoutInvariants(data)).toEqual([]);
    const check = validateDemoData(data);
    expect(check.ok ? [] : check.problems).toEqual([]);
  });
});

describe("workout invariants catch broken data (import validation)", () => {
  const T = "2026-12-04T05:00:00.000Z" as IsoInstant;
  const meera = memberOf("memberA");
  let n = 0;
  const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  const workout = (over: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord => ({
    id: id() as WorkoutSessionId,
    clientId: id() as ClientId,
    gymId: data.gym.id,
    memberId: meera.id,
    templateId: null,
    planDayId: null,
    gymDate: today,
    startedAt: T,
    completedAt: null,
    status: "in_progress",
    notes: null,
    exercises: [],
    lastActivityAt: T,
    ...over,
  });
  const withWorkouts = (...w: WorkoutSessionRecord[]) => ({ ...structuredClone(data), workoutSessions: w });

  it.each([
    ["two workouts in progress for one member", () => withWorkouts(workout(), workout()), /more than one workout in progress \(WT-1\)/],
    ["a gym date that isn't the local date of the start", () => withWorkouts(workout({ gymDate: "2026-12-05" as IsoDate })), /\(WT-2\)/],
    ["a completed workout without a working set", () => withWorkouts(workout({ status: "completed", completedAt: T })), /\(WT-3\)/],
    ["an abandoned workout with a completion time", () => withWorkouts(workout({ status: "abandoned", completedAt: T })), /abandoned but has a completion time/],
    ["two active plans for one member", () => ({ ...structuredClone(data), workoutPlans: [data.workoutPlans[0], { ...structuredClone(data.workoutPlans[0]), id: id(), days: data.workoutPlans[0].days.map((d) => ({ ...d, id: id() })) }] }), /more than one active workout plan/],
  ] as const)("reports %s", (_, make, message) => {
    const broken = make() as typeof data;
    expect(checkWorkoutInvariants(broken).some((p) => message.test(p))).toBe(true);
    expect(validateDemoData(broken).ok).toBe(false);
  });

  it("refuses a workout that logs an exercise that doesn't exist (integrity)", () => {
    const log = { id: id(), clientId: id(), exerciseId: id() as ExerciseId, position: 1, notes: null, sets: [] };
    const check = validateDemoData(withWorkouts(workout({ exercises: [log as never] })));
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.problems.some((p) => /exercise that doesn't exist/.test(p.message))).toBe(true);
  });
});
