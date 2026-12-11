import { describe, expect, it } from "vitest";
import { ServiceError } from "@/lib/errors";
import type { LogSetsInput } from "@/services/contracts/workouts";
import {
  AUTO_ABANDON_AFTER_MS,
  applyLogSets,
  clientIdOwners,
  finishWorkout,
  hasCompletedWorkingSet,
  isAutoAbandonDue,
  runAutoAbandon,
  workoutVolume,
} from "@/services/mock/rules/workouts";
import type { WorkoutSessionRecord } from "@/services/mock/store/records";
import type { ClientId, ExerciseId, GymId, IsoDate, IsoInstant, MemberId, WorkoutSessionId } from "@/types/primitives";

// C-65 (F4.2.2a): the workout rules, WORKOUT-TRACKING WT-1…WT-6 and §7–§8. UI emulation only.

const T0 = "2026-12-04T05:00:00.000Z" as IsoInstant;
const at = (ms: number) => new Date(Date.parse(T0) + ms).toISOString() as IsoInstant;
const HOUR = 60 * 60 * 1000;
const BENCH = "e0000000-0000-4000-8000-000000000002" as ExerciseId;
const SQUAT = "e0000000-0000-4000-8000-000000000001" as ExerciseId;

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const cid = (k: string) => `0000000c-0000-4000-8000-${k.padStart(12, "0")}` as ClientId;

function workout(over: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord {
  return {
    id: "00000000-0000-4000-8000-0000000000aa" as WorkoutSessionId,
    clientId: cid("a0"),
    gymId: "00000000-0000-4000-8000-0000000000bb" as GymId,
    memberId: "00000000-0000-4000-8000-0000000000cc" as MemberId,
    templateId: null,
    planDayId: null,
    gymDate: "2026-12-04" as IsoDate,
    startedAt: T0,
    completedAt: null,
    status: "in_progress",
    notes: null,
    exercises: [],
    lastActivityAt: T0,
    ...over,
  };
}

type Entry = LogSetsInput["exercises"][number];
type SetIn = Entry["sets"][number];
const set = (clientId: string, setNumber: number, weightKg: number | null, reps: number | null, more: Partial<SetIn> = {}): SetIn => ({
  clientId: cid(clientId) as SetIn["clientId"],
  setNumber,
  weightKg,
  reps,
  durationSeconds: null,
  distanceM: null,
  rpe: null,
  isWarmup: false,
  completed: true,
  ...more,
});
const entry = (clientId: string, exerciseId: ExerciseId, sets: SetIn[], position = 1): Entry => ({ clientId: cid(clientId) as Entry["clientId"], exerciseId, position, notes: null, sets });

const code = (run: () => unknown) => {
  try {
    run();
  } catch (e) {
    return e instanceof ServiceError ? e.code : String(e);
  }
  return null;
};

/** AC-WT-01: Barbell Bench Press 40×12, 45×10, 50×8 (the demo logs it on the dumbbell press). */
const bench = () => entry("e1", BENCH, [set("s1", 1, 40, 12), set("s2", 2, 45, 10), set("s3", 3, 50, 8)]);
const logged = (w = workout(), input: Entry[] = [bench()], now = at(10 * 60 * 1000)) => applyLogSets(w, input, clientIdOwners([w]), now, uuid);

describe("logging sets (log_sets, WORKOUT-TRACKING §7–§8)", () => {
  it("stores three sets exactly as logged, in set order, and marks the workout touched (AC-WT-01)", () => {
    const w = logged();
    expect(w.exercises).toHaveLength(1);
    expect(w.exercises[0].sets.map((s) => [s.setNumber, s.weightKg, s.reps])).toEqual([
      [1, 40, 12],
      [2, 45, 10],
      [3, 50, 8],
    ]);
    expect(w.exercises[0].sets.every((s) => s.completedAt === at(10 * 60 * 1000))).toBe(true);
    expect(w.lastActivityAt).toBe(at(10 * 60 * 1000));
  });

  it("is idempotent by client id: resending the batch changes no row and keeps when a set was first completed", () => {
    const once = logged();
    const twice = applyLogSets(once, [bench()], clientIdOwners([once]), at(20 * 60 * 1000), uuid);
    expect(twice.exercises).toHaveLength(1);
    expect(twice.exercises[0].sets).toEqual(once.exercises[0].sets);
  });

  it("updates a set by its client id, and un-completing it clears its completion time", () => {
    const once = logged();
    const edited = applyLogSets(once, [entry("e1", BENCH, [set("s3", 3, 52.5, 6), set("s2", 2, 45, 10, { completed: false })])], clientIdOwners([once]), at(HOUR), uuid);
    const sets = edited.exercises[0].sets;
    expect(sets.map((s) => [s.setNumber, s.weightKg, s.reps])).toEqual([
      [1, 40, 12],
      [2, 45, 10],
      [3, 52.5, 6],
    ]);
    expect(sets[1].completedAt).toBeNull();
    expect(sets[2].id).toBe(once.exercises[0].sets[2].id);
  });

  it("keeps sets that aren't in the batch, and adds new exercises in position order", () => {
    const once = logged();
    const more = applyLogSets(once, [entry("e0", SQUAT, [set("s9", 1, 20, 12)], 0)], clientIdOwners([once]), at(HOUR), uuid);
    expect(more.exercises.map((l) => l.exerciseId)).toEqual([SQUAT, BENCH]);
    expect(more.exercises[1].sets).toHaveLength(3);
  });

  it("refuses set numbers with a gap or a repeat (set numbers run 1, 2, 3…)", () => {
    expect(code(() => logged(workout(), [entry("e1", BENCH, [set("s1", 1, 40, 12), set("s2", 3, 45, 10)])]))).toBe("VALIDATION");
    expect(code(() => logged(workout(), [entry("e1", BENCH, [set("s1", 1, 40, 12), set("s2", 1, 45, 10)])]))).toBe("VALIDATION");
  });

  it("refuses more than 50 sets for one exercise", () => {
    const sets = Array.from({ length: 51 }, (_, i) => set(`x${i}`, i + 1, 20, 10));
    expect(code(() => logged(workout(), [entry("e1", BENCH, sets)]))).toBe("VALIDATION");
  });

  it("refuses a client id another workout, exercise or set already uses (IDEMPOTENCY_KEY_REUSED)", () => {
    const other = logged(workout({ id: "00000000-0000-4000-8000-0000000000dd" as WorkoutSessionId, clientId: cid("d0") }));
    const mine = workout();
    const owners = clientIdOwners([other, mine]);
    // The exercise log's client id belongs to the other workout.
    expect(code(() => applyLogSets(mine, [bench()], owners, at(HOUR), uuid))).toBe("IDEMPOTENCY_KEY_REUSED");
    // A set's client id belongs to the other workout's exercise.
    expect(code(() => applyLogSets(mine, [entry("e7", BENCH, [set("s1", 1, 40, 12)])], owners, at(HOUR), uuid))).toBe("IDEMPOTENCY_KEY_REUSED");
    // An exercise log resent for another exercise.
    const once = logged();
    expect(code(() => applyLogSets(once, [entry("e1", SQUAT, [])], clientIdOwners([once]), at(HOUR), uuid))).toBe("IDEMPOTENCY_KEY_REUSED");
  });
});

describe("volume and working sets (WT-3, WT-6)", () => {
  it("adds weight × reps of completed working sets only: warm-ups and unfinished sets don't count", () => {
    expect(workoutVolume(logged())).toBe(40 * 12 + 45 * 10 + 50 * 8);
    const mixed = logged(workout(), [entry("e1", BENCH, [set("s1", 1, 20, 10, { isWarmup: true }), set("s2", 2, 40, 12), set("s3", 3, 45, 10, { completed: false })])]);
    expect(workoutVolume(mixed)).toBe(480);
    expect(hasCompletedWorkingSet(mixed)).toBe(true);
  });

  it("counts a set without a weight (bodyweight) as 0 kg", () => {
    expect(workoutVolume(logged(workout(), [entry("e1", BENCH, [set("s1", 1, null, 12)])]))).toBe(0);
  });
});

describe("finishing (WT-3)", () => {
  it("completes a workout with at least one completed working set, and keeps the note", () => {
    const done = finishWorkout(logged(), "complete", "Felt strong", at(HOUR));
    expect(done).toMatchObject({ status: "completed", completedAt: at(HOUR), notes: "Felt strong" });
  });

  it("treats Finish without a completed working set as abandon, keeping logged sets", () => {
    const warmupsOnly = logged(workout(), [entry("e1", BENCH, [set("s1", 1, 20, 10, { isWarmup: true })])]);
    const done = finishWorkout(warmupsOnly, "complete", null, at(HOUR));
    expect(done).toMatchObject({ status: "abandoned", completedAt: null });
    expect(done.exercises[0].sets).toHaveLength(1);
  });

  it("abandons with the sets kept", () => {
    const done = finishWorkout(logged(), "abandon", null, at(HOUR));
    expect(done).toMatchObject({ status: "abandoned", completedAt: null });
    expect(done.exercises[0].sets).toHaveLength(3);
  });

  it("ends a workout only once: completing and abandoning can't both succeed", () => {
    const completed = finishWorkout(logged(), "complete", null, at(HOUR));
    expect(code(() => finishWorkout(completed, "abandon", null, at(HOUR)))).toBe("WORKOUT_NOT_IN_PROGRESS");
    expect(code(() => finishWorkout(completed, "complete", null, at(HOUR)))).toBe("WORKOUT_NOT_IN_PROGRESS");
    const abandoned = finishWorkout(logged(), "abandon", null, at(HOUR));
    expect(code(() => finishWorkout(abandoned, "complete", null, at(HOUR)))).toBe("WORKOUT_NOT_IN_PROGRESS");
  });
});

describe("six-hour auto-abandon (WT-4)", () => {
  it("is due once untouched for six hours, counted from the last activity, not the start", () => {
    const w = logged(workout(), [bench()], at(2 * HOUR));
    expect(isAutoAbandonDue(w, at(2 * HOUR + AUTO_ABANDON_AFTER_MS - 1000))).toBe(false);
    expect(isAutoAbandonDue(w, at(2 * HOUR + AUTO_ABANDON_AFTER_MS))).toBe(true);
    expect(isAutoAbandonDue(workout(), at(AUTO_ABANDON_AFTER_MS - 1))).toBe(false);
    expect(isAutoAbandonDue(workout(), at(AUTO_ABANDON_AFTER_MS))).toBe(true);
  });

  it("marks a due workout with a completed working set completed at its last activity, so the effort counts", () => {
    const w = logged(workout(), [bench()], at(HOUR));
    const { sessions, closed } = runAutoAbandon([w], at(HOUR + AUTO_ABANDON_AFTER_MS));
    expect(closed).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ status: "completed", completedAt: at(HOUR) });
    expect(sessions[0].exercises[0].sets).toHaveLength(3);
  });

  it("marks a due workout without a completed working set abandoned, keeping its sets", () => {
    const w = logged(workout(), [entry("e1", BENCH, [set("s1", 1, 40, 12, { completed: false })])], at(HOUR));
    const { sessions } = runAutoAbandon([w], at(HOUR + AUTO_ABANDON_AFTER_MS));
    expect(sessions[0]).toMatchObject({ status: "abandoned", completedAt: null });
    expect(sessions[0].exercises[0].sets).toHaveLength(1);
  });

  it("is idempotent and leaves ended workouts alone", () => {
    const first = runAutoAbandon([workout()], at(7 * HOUR));
    const again = runAutoAbandon(first.sessions, at(30 * HOUR));
    expect(again.closed).toEqual([]);
    expect(again.sessions).toEqual(first.sessions);
  });
});
