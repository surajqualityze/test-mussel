// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B),
// where these are unique indexes, check constraints and the workout RPCs.
//
// Business-rule invariants of the demo's workout records (C-65, F4.2.2a), kept apart from the
// approved F2c `checkDemoInvariants`, which is unchanged. The seed must pass them; import
// validation runs both. Returns readable messages ending in the rule; empty means consistent.

import type { DemoData } from "./records";
import { gymDate } from "../rules/calendar";
import { hasCompletedWorkingSet, MAX_EXERCISES_PER_WORKOUT, MAX_SETS_PER_EXERCISE } from "../rules/workouts";

/** WORKOUT-LIBRARY §8: what a published exercise needs. */
export const MIN_INSTRUCTION_STEPS = 3;

export function checkWorkoutInvariants(data: DemoData): string[] {
  const problems: string[] = [];
  const say = (msg: string) => problems.push(msg);
  const isBefore = (a: string, b: string) => Date.parse(a) < Date.parse(b);

  // Library: a published exercise is complete enough to show (WL validation, WL-2).
  for (const e of data.exercises) {
    if (e.defaultRepsMin !== null && e.defaultRepsMax !== null && e.defaultRepsMin > e.defaultRepsMax) say(`exercise ${e.slug}: default reps min is above max (WL-5)`);
    if (e.isPublished && e.instructions.length < MIN_INSTRUCTION_STEPS) say(`exercise ${e.slug}: published with fewer than ${MIN_INSTRUCTION_STEPS} instruction steps (WL-2)`);
  }

  // Templates: one exercise per position (unique (template_id, position)), reps min ≤ max.
  for (const t of data.workoutTemplates) {
    const positions = t.exercises.map((x) => x.position);
    if (new Set(positions).size !== positions.length) say(`template ${t.id}: two exercises share a position`);
    for (const x of t.exercises) if (x.targetRepsMin !== null && x.targetRepsMax !== null && x.targetRepsMin > x.targetRepsMax) say(`template ${t.id}: target reps min is above max (WL-5)`);
  }

  // Plans: one active plan per member (unique (member_id) where is_active); days in order.
  const activePlans = new Map<string, number>();
  for (const p of data.workoutPlans) {
    if (p.isActive) activePlans.set(p.memberId, (activePlans.get(p.memberId) ?? 0) + 1);
    if (p.days.length < 1 || p.days.length > 14) say(`plan ${p.id}: needs 1 to 14 days`);
    const indexes = p.days.map((d) => d.dayIndex);
    if (new Set(indexes).size !== indexes.length) say(`plan ${p.id}: two days share a day index (WT-7)`);
    if (p.endsOn !== null && p.endsOn < p.startsOn) say(`plan ${p.id}: ends before it starts`);
  }
  for (const [member, n] of activePlans) if (n > 1) say(`member ${member}: more than one active workout plan`);

  // Workouts: one in progress per member (WT-1), the gym date (WT-2), how each one ended (WT-3).
  const inProgress = new Map<string, number>();
  for (const w of data.workoutSessions) {
    if (w.status === "in_progress") inProgress.set(w.memberId, (inProgress.get(w.memberId) ?? 0) + 1);
    if (gymDate(w.startedAt) !== w.gymDate) say(`workout ${w.id}: gym date isn't the local date of its start (WT-2)`);
    if (isBefore(w.lastActivityAt, w.startedAt)) say(`workout ${w.id}: last activity before its start`);
    if (w.status === "completed") {
      if (w.completedAt === null || isBefore(w.completedAt, w.startedAt)) say(`workout ${w.id}: completed without a completion time after its start`);
      if (!hasCompletedWorkingSet(w)) say(`workout ${w.id}: completed without a completed working set (WT-3)`);
    } else if (w.completedAt !== null) say(`workout ${w.id}: ${w.status.replace("_", " ")} but has a completion time`);
    if (w.exercises.length > MAX_EXERCISES_PER_WORKOUT) say(`workout ${w.id}: more than ${MAX_EXERCISES_PER_WORKOUT} exercises`);
    for (const log of w.exercises) {
      if (log.sets.length > MAX_SETS_PER_EXERCISE) say(`workout ${w.id}: more than ${MAX_SETS_PER_EXERCISE} sets for one exercise`);
      if (!log.sets.every((s, n) => s.setNumber === n + 1)) say(`workout ${w.id}: set numbers aren't 1, 2, 3… in order`);
    }
  }
  for (const [member, n] of inProgress) if (n > 1) say(`member ${member}: more than one workout in progress (WT-1)`);

  return problems;
}
