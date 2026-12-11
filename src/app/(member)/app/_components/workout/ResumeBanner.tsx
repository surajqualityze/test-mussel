import { Activity } from "lucide-react";
import { formatMinutes } from "@/features/member/home-model";
import type { WorkoutOverview } from "@/features/workout/data";
import type { WorkoutSession } from "@/types/domain/workouts";
import { LOGGING_NOT_BUILT, StartButton } from "./parts";

/** What the workout in progress is: its plan day, its template, or a free workout. */
function workoutName(workout: WorkoutSession, overview: WorkoutOverview | null): string {
  const day = overview?.plan.days.find((d) => d.id === workout.planDayId);
  if (day) return day.label;
  const template = workout.templateId ? overview?.templates.get(workout.templateId) : undefined;
  return template?.name ?? "Your workout";
}

/**
 * WT-1: one workout in progress, and resuming is offered first (WORKOUT-TRACKING §3 "Start").
 * Resume is disabled until the workout screen exists (F4.2.2c); the banner says so.
 */
export function ResumeBanner({ workout, overview, now }: { workout: WorkoutSession; overview: WorkoutOverview | null; now: string }) {
  const minutes = (Date.parse(now) - Date.parse(workout.startedAt)) / 60_000;
  const done = workout.exercises.filter((e) => e.sets.some((s) => s.completedAt !== null)).length;
  const noteId = "resume-note";
  return (
    <section aria-labelledby="resume-caption" className="glass relative overflow-hidden rounded-[1.25rem] border border-accent/40 p-5">
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-accent/20 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <span className="relative mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text">
          <Activity aria-hidden className="size-5" />
          <span aria-hidden className="absolute top-0 right-0 size-2.5 rounded-full bg-accent motion-safe:animate-pulse" />
        </span>
        <div className="min-w-0 flex-1">
          <p id="resume-caption" className="text-app-caption tracking-wide text-accent-text uppercase">
            Workout in progress
          </p>
          <h2 className="mt-0.5 truncate text-app-heading">
            {workoutName(workout, overview)}
          </h2>
          <p className="mt-1 text-app-body-sm text-fg-muted tabular-nums">
            {minutes < 1 ? "Started just now" : `Started ${formatMinutes(minutes)} ago`}
            {workout.exercises.length > 0 && ` · ${done} of ${workout.exercises.length} exercises logged`}
          </p>
        </div>
      </div>
      <div className="relative mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <StartButton label="Resume" noteId={noteId} className="min-h-11 px-5" />
        <p id={noteId} className="text-app-caption text-fg-muted">
          {LOGGING_NOT_BUILT}
        </p>
      </div>
    </section>
  );
}
