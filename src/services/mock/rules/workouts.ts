// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).
// There: `start_workout`, `log_sets`, `complete_workout`, the hourly `auto_abandon_workouts` job
// and the unique indexes of DATABASE-SCHEMA §8. Pure functions over workout records (C-65).

import type { LogSetsInput } from "@/services/contracts/workouts";
import type { ExerciseLog, SetLog, WorkoutSession } from "@/types/domain/workouts";
import type { ClientId, ExerciseLogId, IsoInstant, SetLogId } from "@/types/primitives";
import type { WorkoutSessionRecord } from "../store/records";
import { fail } from "./fail";

/** WT-4: an in-progress workout untouched this long is closed by the job. */
export const AUTO_ABANDON_AFTER_MS = 6 * 60 * 60 * 1000;

/** WORKOUT-TRACKING §8 and the contract's limits per workout. */
export const MAX_EXERCISES_PER_WORKOUT = 40;
export const MAX_SETS_PER_EXERCISE = 50;

/** A working set counts once it's done: completed, and not a warm-up (WT-3, WT-5, WT-6, A-23). */
export const isCompletedWorkingSet = (set: Pick<SetLog, "completedAt" | "isWarmup">) => set.completedAt !== null && !set.isWarmup;

export const hasCompletedWorkingSet = (session: Pick<WorkoutSession, "exercises">) =>
  session.exercises.some((log) => log.sets.some(isCompletedWorkingSet));

/** WT-6: Σ weight × reps of completed working sets, in kg. Sets without a weight or reps add 0. */
export function workoutVolume(session: Pick<WorkoutSession, "exercises">): number {
  let total = 0;
  for (const log of session.exercises) for (const set of log.sets) if (isCompletedWorkingSet(set)) total += (set.weightKg ?? 0) * (set.reps ?? 0);
  return Math.round(total * 100) / 100;
}

/**
 * WT-4: due when untouched for six hours or more (exactly six hours is due). "Untouched" counts
 * from `lastActivityAt`: the start, or the last time sets were logged.
 */
export const isAutoAbandonDue = (session: Pick<WorkoutSessionRecord, "status" | "lastActivityAt">, now: IsoInstant) =>
  session.status === "in_progress" && Date.parse(now) - Date.parse(session.lastActivityAt) >= AUTO_ABANDON_AFTER_MS;

/**
 * WT-4, the `auto_abandon_workouts` job: each due workout keeps its logged sets and is marked
 * abandoned, or **completed** if it has at least one completed working set, so the effort still
 * counts. A completed one ends at its last activity, so its duration stays what was trained.
 * Idempotent: only in-progress workouts change.
 */
export function runAutoAbandon(sessions: readonly WorkoutSessionRecord[], now: IsoInstant): { sessions: WorkoutSessionRecord[]; closed: WorkoutSessionRecord[] } {
  const closed: WorkoutSessionRecord[] = [];
  const next = sessions.map((s) => {
    if (!isAutoAbandonDue(s, now)) return s;
    const done: WorkoutSessionRecord = hasCompletedWorkingSet(s) ? { ...s, status: "completed", completedAt: s.lastActivityAt } : { ...s, status: "abandoned", completedAt: null };
    closed.push(done);
    return done;
  });
  return { sessions: next, closed };
}

/**
 * WT-3: Finish completes a workout with at least one completed working set; otherwise it acts as
 * abandon. Abandon keeps the logged sets. Only an in-progress workout can end, so a workout can't
 * be both completed and abandoned, and ending it twice fails (WORKOUT_NOT_IN_PROGRESS).
 */
export function finishWorkout(session: WorkoutSessionRecord, how: "complete" | "abandon", notes: string | null, now: IsoInstant): WorkoutSessionRecord {
  if (session.status !== "in_progress") fail("WORKOUT_NOT_IN_PROGRESS", { status: session.status });
  const completes = how === "complete" && hasCompletedWorkingSet(session);
  return {
    ...session,
    status: completes ? "completed" : "abandoned",
    completedAt: completes ? now : null,
    notes: notes ?? session.notes,
    lastActivityAt: now,
  };
}

/** Who already uses a client id, across every workout (they're unique per table, DATABASE-SCHEMA §8). */
export interface ClientIdOwners {
  /** Exercise-log client id → the workout it belongs to. */
  logs: ReadonlyMap<string, string>;
  /** Set-log client id → the exercise log it belongs to. */
  sets: ReadonlyMap<string, string>;
}

export function clientIdOwners(sessions: readonly WorkoutSession[]): ClientIdOwners {
  const logs = new Map<string, string>();
  const sets = new Map<string, string>();
  for (const s of sessions)
    for (const log of s.exercises) {
      logs.set(log.clientId, s.id);
      for (const set of log.sets) sets.set(set.clientId, log.id);
    }
  return { logs, sets };
}

/**
 * `log_sets` (WORKOUT-TRACKING §7): exercise logs and sets are upserted by client id, so a retry
 * changes nothing and offline batches can be resent. A set keeps the time it was first completed.
 * Sets not in the batch are kept. A client id already used by another workout, exercise or set,
 * or an exercise log resent for a different exercise, is IDEMPOTENCY_KEY_REUSED. Set numbers must
 * run 1, 2, 3… without gaps per exercise (§8). The caller checks ownership and status first.
 */
export function applyLogSets(
  session: WorkoutSessionRecord,
  input: LogSetsInput["exercises"],
  owners: ClientIdOwners,
  now: IsoInstant,
  newId: () => string,
): WorkoutSessionRecord {
  const exercises: ExerciseLog[] = session.exercises.map((log) => ({ ...log, sets: [...log.sets] }));
  const fieldErrors: Record<string, string> = {};

  input.forEach((entry, i) => {
    const owner = owners.logs.get(entry.clientId);
    if (owner !== undefined && owner !== session.id) fail("IDEMPOTENCY_KEY_REUSED", { clientId: entry.clientId });
    let log = exercises.find((l) => l.clientId === entry.clientId);
    if (log && log.exerciseId !== entry.exerciseId) fail("IDEMPOTENCY_KEY_REUSED", { clientId: entry.clientId });
    if (!log) {
      log = { id: newId() as ExerciseLogId, clientId: entry.clientId as ClientId, exerciseId: entry.exerciseId, position: entry.position, notes: null, sets: [] };
      exercises.push(log);
    }
    log.position = entry.position;
    log.notes = entry.notes;
    if (entry.target) log.target = { ...entry.target };
    if (entry.removed !== undefined) log.removed = entry.removed;

    for (const set of entry.sets) {
      const setOwner = owners.sets.get(set.clientId);
      if (setOwner !== undefined && setOwner !== log.id) fail("IDEMPOTENCY_KEY_REUSED", { clientId: set.clientId });
      const at = log.sets.findIndex((x) => x.clientId === set.clientId);
      const before = at >= 0 ? log.sets[at] : null;
      const next: SetLog = {
        id: before?.id ?? (newId() as SetLogId),
        clientId: set.clientId as ClientId,
        setNumber: set.setNumber,
        weightKg: set.weightKg,
        reps: set.reps,
        durationSeconds: set.durationSeconds,
        distanceM: set.distanceM,
        rpe: set.rpe,
        isWarmup: set.isWarmup,
        completedAt: set.completed ? (before?.completedAt ?? now) : null,
      };
      if (at >= 0) log.sets[at] = next;
      else log.sets.push(next);
    }

    log.sets.sort((a, b) => a.setNumber - b.setNumber);
    if (log.sets.length > MAX_SETS_PER_EXERCISE) fieldErrors[`exercises.${i}.sets`] = `An exercise can have at most ${MAX_SETS_PER_EXERCISE} sets.`;
    else if (!log.sets.every((s, n) => s.setNumber === n + 1)) fieldErrors[`exercises.${i}.sets`] = "Set numbers must run 1, 2, 3… without gaps.";
  });

  if (exercises.length > MAX_EXERCISES_PER_WORKOUT) fieldErrors.exercises = `A workout can have at most ${MAX_EXERCISES_PER_WORKOUT} exercises.`;
  if (Object.keys(fieldErrors).length > 0) fail("VALIDATION", undefined, fieldErrors);

  exercises.sort((a, b) => a.position - b.position);
  return { ...session, exercises, lastActivityAt: now };
}
