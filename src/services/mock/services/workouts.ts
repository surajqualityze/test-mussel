// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// MockWorkoutsService, the member-facing part (C-65, F4.2.2a): exercise detail, templates, the
// active plan, and a workout from start to finish with its history. The library browse, favourites,
// plan assignment and personal records stay contract-only (D6). Checks protect nothing; they
// shape what screens show, like every demo service.
//
// - A member works out only as themselves; the owner (`workouts.view`) can read anyone's.
// - Logging is idempotent by client id (sessions, exercise logs, set logs).
// - WT-1 one workout in progress, WT-2 gym date, WT-3 finish-or-abandon, WT-4 six-hour
//   auto-abandon (run lazily before each read and command, standing in for the hourly job).
// - Ending a workout needs it in progress, so it can't be both completed and abandoned.
// - Workouts and gym attendance are separate: nothing here reads or changes visits (AC-WT-07).

import { memberIdSchema, pageRequestSchema, workoutSessionIdSchema, exerciseIdSchema } from "@/services/contracts/common";
import { weekSchema, finishWorkoutSchema, logSetsSchema, startWorkoutSchema, type WorkoutsService } from "@/services/contracts/workouts";
import type { ExerciseLog, WorkoutSession, WorkoutTemplate } from "@/types/domain/workouts";
import type { ClientId, ExerciseLogId, GymId, IsoInstant, MemberId, WorkoutSessionId } from "@/types/primitives";
import { gymDate } from "../rules/calendar";
import { fail } from "../rules/fail";
import { applyLogSets, clientIdOwners, finishWorkout, runAutoAbandon } from "../rules/workouts";
import { copy, type Actor, type Runtime } from "../runtime/context";
import { paginate } from "../runtime/mappers";
import type { DemoData, WorkoutSessionRecord } from "../store/records";
import { findMember } from "./members";

export type DemoWorkoutsService = Pick<
  WorkoutsService,
  "exercises" | "exercise" | "templates" | "schedule" | "choosePlan" | "saveSchedule" | "activePlan" | "startWorkout" | "logSets" | "completeWorkout" | "abandonWorkout" | "history" | "workout" | "currentWorkout"
>;

/** The contract's shape: the stored activity time stays inside the demo. */
function toSession(w: WorkoutSessionRecord): WorkoutSession {
  const session: Partial<WorkoutSessionRecord> = copy(w);
  delete session.lastActivityAt;
  return session as WorkoutSession;
}

/** A template the member may use: the gym's library, or their own personal one; never archived. */
const usableBy = (t: WorkoutTemplate, memberId: string, gymId: string) =>
  t.gymId === gymId && t.archivedAt === null && (t.isLibrary || t.ownerMemberId === memberId);

export function createMockWorkoutsService(rt: Runtime): DemoWorkoutsService {
  /** AU-3: an inactive member (no staff role) sees only their profile. */
  function signedIn(gymId: GymId): Actor {
    const a = rt.actor(gymId);
    if (a.roles.length === 0 && a.session.memberId === null) fail("MEMBER_INACTIVE");
    return a;
  }

  /** Commands: only the member themselves trains. Staff accounts without a member row can't. */
  async function trainee(gymId: GymId): Promise<{ a: Actor; memberId: MemberId }> {
    await rt.enter();
    const a = signedIn(gymId);
    if (a.session.memberId === null) fail("NOT_A_MEMBER");
    return { a, memberId: a.session.memberId };
  }

  /** Reads about a member: their own, or anyone's with one of `staffPermissions`. */
  async function reader(gymId: GymId, memberId: unknown, ...staffPermissions: Parameters<Runtime["need"]>[1][]): Promise<{ a: Actor; memberId: MemberId }> {
    await rt.enter();
    const a = signedIn(gymId);
    const id = rt.parse(memberIdSchema, memberId) as MemberId;
    if (a.session.memberId !== id) rt.need(a, ...staffPermissions);
    findMember(rt.data(), id);
    return { a, memberId: id };
  }

  /** WT-4 before every read and command: writes only when a workout is due. */
  function catchUp(now: IsoInstant) {
    if (runAutoAbandon(rt.data().workoutSessions, now).closed.length) rt.write((d) => void (d.workoutSessions = runAutoAbandon(d.workoutSessions, now).sessions));
  }

  /** The member's own workout, for a command. */
  function ownWorkout(d: DemoData, id: string, memberId: MemberId): { index: number; workout: WorkoutSessionRecord } {
    const index = d.workoutSessions.findIndex((w) => w.id === id);
    if (index < 0) fail("WORKOUT_NOT_FOUND");
    const workout = d.workoutSessions[index];
    if (workout.memberId !== memberId) fail("FORBIDDEN");
    return { index, workout };
  }

  async function end(gymId: GymId, input: unknown, how: "complete" | "abandon"): Promise<WorkoutSession> {
    const { a, memberId } = await trainee(gymId);
    const f = rt.parse(finishWorkoutSchema, input);
    catchUp(a.now);
    return rt.write((d) => {
      rt.sameGym(d, gymId);
      const { index, workout } = ownWorkout(d, f.workoutSessionId, memberId);
      const ended = finishWorkout(workout, how, f.notes, a.now);
      d.workoutSessions[index] = ended;
      return toSession(ended);
    });
  }

  return {
    async exercises(gymId, filter, page) {
      await trainee(gymId);
      const entries = rt.data().exercises.filter((e) =>
        e.isPublished && (!e.gymId || e.gymId === gymId) &&
        (!filter.query || e.name.toLowerCase().includes(filter.query.trim().toLowerCase())) &&
        (!filter.difficulty || e.difficulty === filter.difficulty) &&
        (!filter.equipment || e.equipment.includes(filter.equipment)) &&
        (!filter.categorySlug || rt.data().workoutCategories.some((c) => c.id === e.categoryId && c.slug === filter.categorySlug)) &&
        !filter.favoritesOnly);
      return paginate(copy(entries), rt.parse(pageRequestSchema, page));
    },

    async exercise(gymId, exerciseId) {
      await rt.enter();
      const a = signedIn(gymId);
      const id = rt.parse(exerciseIdSchema, exerciseId);
      const e = rt.data().exercises.find((x) => x.id === id && (x.gymId === null || x.gymId === gymId));
      // WL-2: unpublished exercises exist only for those who manage the library.
      if (!e || (!e.isPublished && !a.can("exercises.manage"))) fail("NOT_FOUND");
      return copy(e);
    },

    async templates(gymId) {
      await rt.enter();
      const a = signedIn(gymId);
      const all = rt.data().workoutTemplates.filter((t) => t.gymId === gymId);
      let list: WorkoutTemplate[];
      if (a.can("templates.manage")) list = all;
      else if (a.session.memberId !== null) list = all.filter((t) => usableBy(t, a.session.memberId!, gymId));
      else fail("FORBIDDEN", { permission: "templates.manage" });
      return copy([...list].sort((x, y) => x.name.localeCompare(y.name)));
    },

    async schedule(gymId) {
      const { a, memberId } = await trainee(gymId);
      const data = rt.data();
      const user = data.users.find(u => u.id === a.user.id && u.memberId === memberId);
      const plans = data.workoutPlans.filter(p => p.memberId === memberId && p.gymId === gymId && (!p.endsOn || p.endsOn >= a.today) && (p.isActive || p.startsOn <= a.today));
      const plan = plans.find(p => p.isActive);
      const week = user?.schedule;
      const monday = plan?.days.find(day => day.id === user?.monday)?.id ?? null;
      const valid = plan && week && !week.some(id => id && !plan.days.some(day => day.id === id));
      return copy({plans, monday, week:valid ? week : null});
    },

    async choosePlan(gymId,id) {
      const { a, memberId } = await trainee(gymId);
      return rt.write(d => {
        rt.sameGym(d,gymId);
        const plans = d.workoutPlans.filter(p => p.memberId === memberId && p.gymId === gymId);
        const selected = plans.find(p => p.id === id);
        if (!selected || selected.startsOn > a.today || (selected.endsOn && selected.endsOn < a.today)) fail("NOT_FOUND");
        for (const plan of plans) plan.isActive = plan.id === id;
      });
    },

    async saveSchedule(gymId, input) {
      const { a, memberId } = await trainee(gymId);
      const week = rt.parse(weekSchema.nullable(), input);
      return rt.write(d => {
        rt.sameGym(d, gymId);
        const user = d.users.find(u => u.id === a.user.id && u.memberId === memberId);
        const plan = d.workoutPlans.find(p => p.memberId === memberId && p.isActive);
        if (!user || !plan) fail("FORBIDDEN");
        delete user.monday;
        if (!week) delete user.schedule;
        else {
          if (week.some(id => id && !plan.days.some(day => day.id === id))) fail("VALIDATION");
          user.schedule = week;
        }
      });
    },

    async activePlan(gymId, memberId) {
      const { memberId: id } = await reader(gymId, memberId, "workouts.view", "workout_plans.assign");
      return copy(rt.data().workoutPlans.find((p) => p.memberId === id && p.isActive) ?? null);
    },

    async startWorkout(gymId, input) {
      const { a, memberId } = await trainee(gymId);
      const s = rt.parse(startWorkoutSchema, input);
      catchUp(a.now);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        // A retry with the same client id returns that workout, whatever happened to it since.
        const again = d.workoutSessions.find((w) => w.clientId === s.clientId);
        if (again) {
          const same = again.memberId === memberId && again.planDayId === s.planDayId && (s.templateId === null || s.templateId === again.templateId);
          if (!same) fail("IDEMPOTENCY_KEY_REUSED", { clientId: s.clientId });
          return toSession(again);
        }
        const current = d.workoutSessions.find((w) => w.memberId === memberId && w.status === "in_progress");
        if (current) fail("WORKOUT_IN_PROGRESS", { workoutSessionId: current.id });

        let template: WorkoutTemplate | null = null;
        if (s.planDayId !== null) {
          const plan = d.workoutPlans.find((p) => p.memberId === memberId && p.isActive);
          const day = plan?.days.find((x) => x.id === s.planDayId);
          if (!day) fail("NOT_FOUND");
          if (s.templateId !== null && s.templateId !== day.templateId) fail("VALIDATION", undefined, { templateId: "This isn't the workout planned for that day." });
          template = d.workoutTemplates.find((t) => t.id === day.templateId) ?? null;
          if (!template) fail("NOT_FOUND");
        } else if (s.templateId !== null) {
          template = d.workoutTemplates.find((t) => t.id === s.templateId && usableBy(t, memberId, gymId)) ?? null;
          if (!template) fail("NOT_FOUND");
        }

        // The planned exercises in order, with nothing logged yet; their client ids are the ones
        // `logSets` upserts by.
        const exercises: ExerciseLog[] = s.selection ? s.selection.map(({exerciseId, target}, index) => {
          if (!d.exercises.some(e => e.id === exerciseId && e.isPublished && (e.gymId === null || e.gymId === gymId))) fail("NOT_FOUND");
          return { id: rt.newId() as ExerciseLogId, clientId: rt.newId() as ClientId, exerciseId, position:index + 1, target, notes:null, sets:[] };
        }) : (template?.exercises ?? [])
          .slice()
          .sort((x, y) => x.position - y.position)
          .map((x) => ({ id: rt.newId() as ExerciseLogId, clientId: rt.newId() as ClientId, exerciseId: x.exerciseId, position: x.position, notes: null, sets: [] }));
        const workout: WorkoutSessionRecord = {
          id: rt.newId() as WorkoutSessionId,
          clientId: s.clientId,
          gymId: d.gym.id,
          memberId,
          templateId: template?.id ?? null,
          planDayId: s.planDayId,
          gymDate: gymDate(a.now), // WT-2
          startedAt: a.now,
          completedAt: null,
          status: "in_progress",
          notes: null,
          exercises,
          lastActivityAt: a.now,
        };
        d.workoutSessions.push(workout);
        return toSession(workout);
      });
    },

    async logSets(gymId, input) {
      const { a, memberId } = await trainee(gymId);
      const l = rt.parse(logSetsSchema, input);
      catchUp(a.now);
      return rt.write((d) => {
        rt.sameGym(d, gymId);
        const { index, workout } = ownWorkout(d, l.workoutSessionId, memberId);
        if (workout.status !== "in_progress") fail("WORKOUT_NOT_IN_PROGRESS", { status: workout.status });
        for (const x of l.exercises) if (!d.exercises.some((e) => e.id === x.exerciseId && (e.gymId === null || e.gymId === gymId))) fail("NOT_FOUND", { exerciseId: x.exerciseId });
        const updated = applyLogSets(workout, l.exercises, clientIdOwners(d.workoutSessions), a.now, rt.newId);
        d.workoutSessions[index] = updated;
        return toSession(updated);
      });
    },

    completeWorkout: (gymId, input) => end(gymId, input, "complete"),
    abandonWorkout: (gymId, input) => end(gymId, input, "abandon"),

    async history(gymId, memberId, page) {
      const { a, memberId: id } = await reader(gymId, memberId, "workouts.view");
      const p = rt.parse(pageRequestSchema, page);
      catchUp(a.now);
      const ended = rt
        .data()
        .workoutSessions.filter((w) => w.memberId === id && w.status !== "in_progress")
        .sort((x, y) => Date.parse(y.startedAt) - Date.parse(x.startedAt));
      const result = paginate(ended, p);
      return { items: result.items.map(toSession), nextCursor: result.nextCursor };
    },

    async workout(gymId, workoutSessionId) {
      await rt.enter();
      const a = signedIn(gymId);
      const id = rt.parse(workoutSessionIdSchema, workoutSessionId);
      catchUp(a.now);
      const w = rt.data().workoutSessions.find((x) => x.id === id);
      // Someone else's workout is "not found", so ids don't reveal other members' workouts.
      if (!w || (w.memberId !== a.session.memberId && !a.can("workouts.view"))) fail("WORKOUT_NOT_FOUND");
      return toSession(w);
    },

    async currentWorkout(gymId, memberId) {
      const { a, memberId: id } = await reader(gymId, memberId, "workouts.view");
      catchUp(a.now);
      const w = rt.data().workoutSessions.find((x) => x.memberId === id && x.status === "in_progress");
      return w ? toSession(w) : null;
    },
  };
}
