import { describe, expect, it } from "vitest";
import type { FinishWorkoutInput, LogSetsInput, StartWorkoutInput } from "@/services/contracts/workouts";
import { EXERCISE_IDS, TEMPLATE_IDS } from "@/services/fixtures/workouts";
import { personas } from "@/services/fixtures/people";
import { AUTO_ABANDON_AFTER_MS } from "@/services/mock/rules/workouts";
import type { ClientId, ExerciseId, MemberId, WorkoutPlanDayId, WorkoutSessionId } from "@/types/primitives";
import { demo, gymId, key, rejects, type Demo } from "./helpers";

// C-65 (F4.2.2a): the demo WorkoutsService, member-facing part. Every test's data is also checked
// against the record schemas, integrity and the business-rule invariants afterwards (helpers.ts).

const MINUTE = 60 * 1000;
const cid = () => crypto.randomUUID() as ClientId;
const BENCH = EXERCISE_IDS["dumbbell-bench-press"] as ExerciseId;
/** Contract inputs are the parsed shapes; these fill in the optional fields. */
const start = (s: Partial<StartWorkoutInput> & Pick<StartWorkoutInput, "clientId">): StartWorkoutInput => ({ templateId: null, planDayId: null, ...s });
const fin = (f: { workoutSessionId: WorkoutSessionId; notes?: string | null }): FinishWorkoutInput => ({ notes: null, ...f });

async function as(persona: "memberA" | "memberB" | "owner" | "receptionist", d: Demo = demo()) {
  await d.signIn(persona);
  const memberId = (await d.services.auth.getSession())!.memberId as MemberId;
  return { d, memberId, w: d.services.workouts };
}

/** Meera's active plan and its first day (Full Body A). */
async function meeraDayA(d: Demo, memberId: MemberId) {
  const plan = (await d.services.workouts.activePlan(gymId, memberId))!;
  return { plan, dayA: plan.days.find((x) => x.dayIndex === 1)!, dayB: plan.days.find((x) => x.dayIndex === 2)! };
}

type SetIn = LogSetsInput["exercises"][number]["sets"][number];
const set = (setNumber: number, weightKg: number | null, reps: number | null, more: Partial<SetIn> = {}): SetIn => ({
  clientId: cid(),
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

describe("plans and library (members)", () => {
  it("gives Meera her active plan, assigned by the gym (the owner persona, no trainer: D2)", async () => {
    const { d, memberId } = await as("memberA");
    const { plan, dayA, dayB } = await meeraDayA(d, memberId);
    expect(plan).toMatchObject({ memberId, name: "Beginner full body", isActive: true, endsOn: null, assignedBy: personas.find((p) => p.key === "owner")!.userId });
    expect([dayA, dayB].map((x) => [x.label, x.weekday, x.templateId])).toEqual([
      ["Full Body A", null, TEMPLATE_IDS.fullBodyA],
      ["Full Body B", null, TEMPLATE_IDS.fullBodyB],
    ]);
  });

  it("gives Rahul no plan and no workouts: the empty state", async () => {
    const { memberId, w } = await as("memberB");
    expect(await w.activePlan(gymId, memberId)).toBeNull();
    expect(await w.currentWorkout(gymId, memberId)).toBeNull();
    expect(await w.history(gymId, memberId, {})).toEqual({ items: [], nextCursor: null });
  });

  it("lists the library templates to a member, and shows an exercise's full detail", async () => {
    const { w } = await as("memberA");
    const templates = await w.templates(gymId);
    expect(templates.map((t) => t.name)).toEqual(["Full Body A", "Full Body B"]);
    expect(templates[0].exercises.map((x) => x.position)).toEqual([1, 2, 3, 4, 5]);
    const e = await w.exercise(gymId, BENCH);
    expect(e).toMatchObject({ name: "Dumbbell Bench Press", isPublished: true, defaultSets: 3, defaultRepsMin: 8, defaultRepsMax: 12, defaultRestSeconds: 90 });
    expect(e.instructions.length).toBeGreaterThanOrEqual(3);
  });

  it("hides an unpublished exercise from members but not from the owner (WL-2)", async () => {
    const { d, w } = await as("memberA");
    d.store.write((data) => void (data.exercises.find((e) => e.id === BENCH)!.isPublished = false));
    await rejects(w.exercise(gymId, BENCH), "NOT_FOUND");
    await d.signIn("owner");
    await expect(w.exercise(gymId, BENCH)).resolves.toMatchObject({ isPublished: false });
  });
});

describe("a workout from start to history (AC-WT-01)", () => {
  it("starts from a plan day with its exercises in order, logs three sets, completes, and history shows them exactly", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const started = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    expect(started).toMatchObject({ memberId, status: "in_progress", templateId: TEMPLATE_IDS.fullBodyA, planDayId: dayA.id, gymDate: "2026-12-04", completedAt: null });
    expect(started.exercises.map((l) => l.exerciseId)).toEqual(["goblet-squat", "dumbbell-bench-press", "lat-pulldown", "romanian-deadlift", "plank"].map((s) => EXERCISE_IDS[s as keyof typeof EXERCISE_IDS]));
    expect(started.exercises.every((l) => l.sets.length === 0)).toBe(true);
    expect(started).not.toHaveProperty("lastActivityAt");
    expect(await w.currentWorkout(gymId, memberId)).toEqual(started);

    const benchLog = started.exercises[1];
    d.clock.advance(10 * MINUTE);
    const logged = await w.logSets(gymId, {
      workoutSessionId: started.id,
      exercises: [{ clientId: benchLog.clientId, exerciseId: BENCH, position: benchLog.position, notes: null, sets: [set(1, 40, 12), set(2, 45, 10), set(3, 50, 8)] }],
    });
    expect(logged.exercises[1].sets.map((s) => [s.setNumber, s.weightKg, s.reps])).toEqual([
      [1, 40, 12],
      [2, 45, 10],
      [3, 50, 8],
    ]);

    d.clock.advance(30 * MINUTE);
    const done = await w.completeWorkout(gymId, fin({ workoutSessionId: started.id, notes: "Good session" }));
    expect(done).toMatchObject({ status: "completed", completedAt: d.clock.now, notes: "Good session" });
    expect(await w.currentWorkout(gymId, memberId)).toBeNull();

    const history = await w.history(gymId, memberId, {});
    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toEqual(done);
    expect(await w.workout(gymId, started.id)).toEqual(done);
  });

  it("starts from a library template, or empty, without a plan", async () => {
    const { memberId, w } = await as("memberB");
    const fromTemplate = await w.startWorkout(gymId, start({ clientId: cid(), templateId: TEMPLATE_IDS.fullBodyB }));
    expect(fromTemplate.exercises).toHaveLength(5);
    await w.abandonWorkout(gymId, fin({ workoutSessionId: fromTemplate.id }));
    const empty = await w.startWorkout(gymId, start({ clientId: cid() }));
    expect(empty).toMatchObject({ memberId, templateId: null, planDayId: null, exercises: [] });
  });

  it("dates a workout by the gym's local date of its start, also just after midnight in India (WT-2)", async () => {
    // 18:45 UTC on 4 Dec is 00:15 on 5 Dec in Asia/Kolkata, whatever the machine's zone.
    const { d, memberId, w } = await as("memberA", demo({ now: "2026-12-04T18:45:00.000Z" }));
    const { dayA } = await meeraDayA(d, memberId);
    expect((await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }))).gymDate).toBe("2026-12-05");
  });
});

describe("one workout at a time and idempotency (WT-1)", () => {
  it("refuses a second workout while one is in progress, naming the one to resume", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA, dayB } = await meeraDayA(d, memberId);
    const first = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    const error = await rejects(w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayB.id })), "WORKOUT_IN_PROGRESS");
    expect(error.details).toEqual({ workoutSessionId: first.id });
  });

  it("returns the same workout when a start is retried with the same client id, and never duplicates it", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA, dayB } = await meeraDayA(d, memberId);
    const clientId = cid();
    const first = await w.startWorkout(gymId, start({ clientId, planDayId: dayA.id }));
    expect(await w.startWorkout(gymId, start({ clientId, planDayId: dayA.id }))).toEqual(first);
    expect(d.store.getSnapshot().data.workoutSessions).toHaveLength(1);
    // The same client id for a different start is a reused key, not a retry.
    await rejects(w.startWorkout(gymId, start({ clientId, planDayId: dayB.id })), "IDEMPOTENCY_KEY_REUSED");
  });

  it("makes resent set batches change nothing, keeping when each set was first completed", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const started = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    const log = started.exercises[1];
    const batch = { workoutSessionId: started.id, exercises: [{ clientId: log.clientId, exerciseId: BENCH, position: log.position, notes: null, sets: [set(1, 40, 12)] }] };
    const first = await w.logSets(gymId, batch);
    d.clock.advance(5 * MINUTE);
    const again = await w.logSets(gymId, batch);
    expect(again.exercises[1].sets).toEqual(first.exercises[1].sets);
  });

  it("refuses a plan day that isn't the member's, and a template that doesn't match the day", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    await rejects(w.startWorkout(gymId, start({ clientId: cid(), planDayId: crypto.randomUUID() as WorkoutPlanDayId })), "NOT_FOUND");
    await rejects(w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id, templateId: TEMPLATE_IDS.fullBodyB })), "VALIDATION");
    // Rahul has no plan, so Meera's plan day is not found for him.
    await d.signIn("memberB");
    await rejects(w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id })), "NOT_FOUND");
  });
});

describe("ending a workout (WT-3)", () => {
  async function started() {
    const ctx = await as("memberA");
    const { dayA } = await meeraDayA(ctx.d, ctx.memberId);
    const workout = await ctx.w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    const log = workout.exercises[1];
    const logSet = (s: SetIn) => ctx.w.logSets(gymId, { workoutSessionId: workout.id, exercises: [{ clientId: log.clientId, exerciseId: BENCH, position: log.position, notes: null, sets: [s] }] });
    return { ...ctx, workout, logSet };
  }

  it("lets completion or abandonment succeed once, never both, in either order", async () => {
    const a = await started();
    await a.logSet(set(1, 40, 12));
    await a.w.completeWorkout(gymId, fin({ workoutSessionId: a.workout.id }));
    await rejects(a.w.abandonWorkout(gymId, fin({ workoutSessionId: a.workout.id })), "WORKOUT_NOT_IN_PROGRESS");
    await rejects(a.w.completeWorkout(gymId, fin({ workoutSessionId: a.workout.id })), "WORKOUT_NOT_IN_PROGRESS");

    const b = await started();
    await b.w.abandonWorkout(gymId, fin({ workoutSessionId: b.workout.id }));
    await rejects(b.w.completeWorkout(gymId, fin({ workoutSessionId: b.workout.id })), "WORKOUT_NOT_IN_PROGRESS");
    expect((await b.w.workout(gymId, b.workout.id)).status).toBe("abandoned");
  });

  it("treats Finish with only warm-up sets as abandon (no completed working set)", async () => {
    const a = await started();
    await a.logSet(set(1, 20, 10, { isWarmup: true }));
    const done = await a.w.completeWorkout(gymId, fin({ workoutSessionId: a.workout.id }));
    expect(done).toMatchObject({ status: "abandoned", completedAt: null });
    expect(done.exercises[1].sets).toHaveLength(1);
  });

  it("refuses sets after a workout has ended", async () => {
    const a = await started();
    await a.w.abandonWorkout(gymId, fin({ workoutSessionId: a.workout.id }));
    await rejects(a.logSet(set(1, 40, 12)), "WORKOUT_NOT_IN_PROGRESS");
  });

  it("refuses an unknown workout", async () => {
    const { w } = await as("memberA");
    const missing = crypto.randomUUID() as WorkoutSessionId;
    await rejects(w.completeWorkout(gymId, fin({ workoutSessionId: missing })), "WORKOUT_NOT_FOUND");
    await rejects(w.workout(gymId, missing), "WORKOUT_NOT_FOUND");
  });
});

describe("six-hour auto-abandon, run lazily before reads and commands (WT-4)", () => {
  it("leaves a workout in progress until it has been untouched for six hours, then completes it if it has a working set", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    d.clock.advance(20 * MINUTE);
    const log = workout.exercises[1];
    await w.logSets(gymId, { workoutSessionId: workout.id, exercises: [{ clientId: log.clientId, exerciseId: BENCH, position: log.position, notes: null, sets: [set(1, 40, 12)] }] });
    const lastSetAt = d.clock.now;

    d.clock.advance(AUTO_ABANDON_AFTER_MS - 1000);
    expect((await w.currentWorkout(gymId, memberId))?.id).toBe(workout.id);
    d.clock.advance(1000);
    expect(await w.currentWorkout(gymId, memberId)).toBeNull();
    expect(await w.workout(gymId, workout.id)).toMatchObject({ status: "completed", completedAt: lastSetAt });
    expect((await w.history(gymId, memberId, {})).items.map((x) => x.id)).toEqual([workout.id]);
  });

  it("counts logging warm-up sets as activity, but not viewing the workout", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    const log = workout.exercises[1];
    d.clock.advance(5 * 60 * MINUTE);
    // Viewing at 5 h doesn't move the clock: it is still due 6 h after the start.
    await w.workout(gymId, workout.id);
    await w.currentWorkout(gymId, memberId);
    d.clock.advance(60 * MINUTE);
    expect(await w.currentWorkout(gymId, memberId)).toBeNull();
    expect((await w.workout(gymId, workout.id)).status).toBe("abandoned");

    // A warm-up set logged at 5 h does move it, so the next workout is still open at 6 h.
    const second = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    d.clock.advance(5 * 60 * MINUTE);
    await w.logSets(gymId, { workoutSessionId: second.id, exercises: [{ clientId: second.exercises[1].clientId, exerciseId: BENCH, position: log.position, notes: null, sets: [set(1, 20, 10, { isWarmup: true })] }] });
    d.clock.advance(60 * MINUTE);
    expect((await w.currentWorkout(gymId, memberId))?.id).toBe(second.id);
    // Warm-ups alone aren't working sets: when it's finally due, it is abandoned, sets kept.
    d.clock.advance(5 * 60 * MINUTE);
    expect(await w.workout(gymId, second.id)).toMatchObject({ status: "abandoned", completedAt: null });
    expect((await w.workout(gymId, second.id)).exercises[1].sets).toHaveLength(1);
  });

  it("abandons an untouched workout with no working set, and then a new one can start", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA, dayB } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    d.clock.advance(AUTO_ABANDON_AFTER_MS);
    const next = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayB.id }));
    expect(next.status).toBe("in_progress");
    expect(await w.workout(gymId, workout.id)).toMatchObject({ status: "abandoned", completedAt: null });
  });
});

describe("ownership and permissions", () => {
  it("keeps a member's workouts their own: another member can't read, log or end them", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    await d.signIn("memberB");
    await rejects(w.workout(gymId, workout.id), "WORKOUT_NOT_FOUND");
    await rejects(w.history(gymId, memberId, {}), "FORBIDDEN");
    await rejects(w.currentWorkout(gymId, memberId), "FORBIDDEN");
    await rejects(w.activePlan(gymId, memberId), "FORBIDDEN");
    await rejects(w.logSets(gymId, { workoutSessionId: workout.id, exercises: [] }), "FORBIDDEN");
    await rejects(w.completeWorkout(gymId, fin({ workoutSessionId: workout.id })), "FORBIDDEN");
    await rejects(w.abandonWorkout(gymId, fin({ workoutSessionId: workout.id })), "FORBIDDEN");
  });

  it("lets the owner read any member's plan and workouts, but not train as them", async () => {
    const { d, memberId, w } = await as("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));
    await d.signIn("owner");
    expect((await w.workout(gymId, workout.id)).id).toBe(workout.id);
    expect((await w.currentWorkout(gymId, memberId))?.id).toBe(workout.id);
    expect(await w.activePlan(gymId, memberId)).not.toBeNull();
    await rejects(w.startWorkout(gymId, start({ clientId: cid() })), "NOT_A_MEMBER");
    await rejects(w.completeWorkout(gymId, fin({ workoutSessionId: workout.id })), "NOT_A_MEMBER");
  });

  it("gives the receptionist no workout access", async () => {
    const { d, memberId } = await as("memberA");
    await d.signIn("receptionist");
    await rejects(d.services.workouts.history(gymId, memberId, {}), "FORBIDDEN");
    await rejects(d.services.workouts.templates(gymId), "FORBIDDEN");
  });

  it("shows an inactive member only their profile (AU-3)", async () => {
    const { d, memberId, w } = await as("memberA");
    d.store.write((data) => void (data.members.find((m) => m.id === memberId)!.status = "inactive"));
    await rejects(w.activePlan(gymId, memberId), "MEMBER_INACTIVE");
    await rejects(w.startWorkout(gymId, start({ clientId: cid() })), "MEMBER_INACTIVE");
  });

  it("needs a sign-in", async () => {
    const d = demo();
    await rejects(d.services.workouts.templates(gymId), "UNAUTHENTICATED");
  });
});

describe("workouts and gym attendance stay separate (AC-WT-07)", () => {
  it("checking out of the gym doesn't end or change a workout, and finishing a workout doesn't check anyone out", async () => {
    const { d, memberId, w } = await as("memberA");
    await d.signIn("receptionist");
    const visit = await d.services.attendance.checkIn(gymId, { memberId, requestId: key() } as never);
    expect(visit.result).toBe("checked_in");

    await d.signIn("memberA");
    const { dayA } = await meeraDayA(d, memberId);
    const workout = await w.startWorkout(gymId, start({ clientId: cid(), planDayId: dayA.id }));

    await d.signIn("receptionist");
    const sessionId = visit.session!.id;
    await d.services.attendance.checkOut(gymId, { sessionId, source: "manual_staff" });
    await d.signIn("memberA");
    expect(await w.workout(gymId, workout.id)).toEqual(workout);

    // And the other way round: a second visit stays open when a workout ends.
    d.clock.advance(5 * MINUTE);
    await d.signIn("receptionist");
    const second = await d.services.attendance.checkIn(gymId, { memberId, requestId: key() } as never);
    expect(second.result).toBe("checked_in");
    await d.signIn("memberA");
    await w.abandonWorkout(gymId, fin({ workoutSessionId: workout.id }));
    expect(d.store.getSnapshot().data.sessions.find((s) => s.id === second.session!.id)?.status).toBe("open");
  });
});
