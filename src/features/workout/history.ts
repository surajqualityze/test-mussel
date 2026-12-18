import type { SetLog, WorkoutSession } from "@/types/domain/workouts";

export function setLabel(set?: SetLog) {
  if (!set) return "—";
  if (set.durationSeconds !== null) return (set.distanceM ? set.distanceM + " m · " : "") + set.durationSeconds + " s";
  return set.weightKg === null ? set.reps + " reps" : set.weightKg + " × " + set.reps;
}

export function totals(sessions: WorkoutSession[]) {
  let minutes = 0, volume = 0, exercises = 0, sets = 0;
  for (const w of sessions) {
    if (w.completedAt) minutes += Math.max(0, Date.parse(w.completedAt) - Date.parse(w.startedAt)) / 60000;
    for (const log of w.exercises) {
      const done = log.sets.filter(s => s.completedAt && !s.isWarmup);
      if (done.length) exercises++;
      sets += done.length;
      for (const set of done) volume += (set.weightKg ?? 0) * (set.reps ?? 0);
    }
  }
  return { minutes: Math.round(minutes), volume, exercises, sets };
}
