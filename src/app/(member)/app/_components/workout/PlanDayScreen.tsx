"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronRight, CircleHelp } from "lucide-react";
import { useGate } from "@/features/auth/components/SessionGate";
import { usePlanDay, type PlanDayView } from "@/features/workout/data";
import { equipmentLabel, minutesLabel, muscleLabel, orderedDays, restLabel, targetLabel, totalSets } from "@/features/workout/model";
import type { GymId, MemberId } from "@/types/primitives";
import { BlockError, BlockSkeleton } from "../home/BlockState";
import { BackLink, LOGGING_NOT_BUILT, MessageCard, Reveal, StartButton } from "./parts";

/**
 * One day of the member's plan (F4.2.2b): its exercises in order with sets, reps and rest, each
 * opening its detail. Start sits in a footer above the tab bar, disabled until F4.2.2c.
 */
export function PlanDayScreen() {
  const gate = useGate();
  const { planDayId } = useParams<{ planDayId: string }>();
  if (!gate || !gate.session.memberId) return null;
  return <PlanDay gymId={gate.session.gymId} memberId={gate.session.memberId} planDayId={planDayId} />;
}

function PlanDay({ gymId, memberId, planDayId }: { gymId: GymId; memberId: MemberId; planDayId: string }) {
  const view = usePlanDay(gymId, memberId, planDayId);
  return (
    <div className="pt-1 pb-4">
      <BackLink href="/app/workout" label="Workout" />
      {view.status === "loading" ? (
        <div className="mt-3 space-y-6" role="status" aria-label="Loading the workout">
          <BlockSkeleton lines={3} className="px-1" />
          <div className="rounded-[1.25rem] bg-surface p-5">
            <BlockSkeleton lines={5} />
          </div>
        </div>
      ) : view.status === "error" ? (
        <section className="mt-3 rounded-[1.25rem] bg-surface p-5">
          <BlockError what="this workout" onRetry={view.retry} />
        </section>
      ) : view.data === null ? (
        <div className="mt-3">
          <MessageCard
            icon={<CircleHelp aria-hidden className="size-5" />}
            title="This day isn't in your plan"
            action={
              <Link href="/app/workout" className="inline-flex min-h-11 items-center rounded-full bg-surface-raised px-5 text-app-body-sm font-medium hover:bg-accent-subtle focus-visible:outline-2 focus-visible:outline-ring">
                Back to your plan
              </Link>
            }
          >
            <p>The link may be from an older plan. Your current plan is on the Workout tab.</p>
          </MessageCard>
        </div>
      ) : (
        <DayContent view={view.data} />
      )}
    </div>
  );
}

function DayContent({ view }: { view: PlanDayView }) {
  const { plan, day, template, exercises } = view;
  const days = orderedDays(plan);
  const position = days.findIndex((d) => d.id === day.id) + 1;
  const noteId = "day-start-note";
  const meta = [minutesLabel(template.estMinutes), `${exercises.length} exercises`, `${totalSets(template.exercises)} sets`].filter(Boolean);

  return (
    <>
      <header className="mt-2 space-y-2 px-1 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
        <p className="text-app-caption tracking-wide text-accent-text uppercase">
          Day {position} of {days.length} · {plan.name}
        </p>
        <h1 className="text-app-title text-balance">{day.label}</h1>
        <p className="text-app-body-sm text-fg-muted tabular-nums">{meta.join(" · ")}</p>
        {template.description && <p className="max-w-[60ch] pt-1 text-app-body-sm text-fg-muted">{template.description}</p>}
      </header>

      <Reveal step={1} className="mt-6">
        <section aria-labelledby="exercises-title" className="rounded-[1.25rem] bg-surface p-2">
          <h2 id="exercises-title" className="sr-only">
            Exercises, in order
          </h2>
          <ol>
            {exercises.map(({ target, exercise }) => {
              const rest = restLabel(target.restSeconds);
              const details = exercise ? [muscleLabel(exercise.primaryMuscle), ...exercise.equipment.slice(0, 2).map(equipmentLabel)].join(" · ") : null;
              const body = (
                <>
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-raised text-app-body-sm font-semibold text-fg-muted tabular-nums">
                    {target.position}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-app-body font-medium">{exercise?.name ?? "Exercise unavailable"}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-app-body-sm tabular-nums">
                      <span className="font-semibold text-accent-text">{targetLabel(target)}</span>
                      {rest && <span className="text-fg-muted">· {rest}</span>}
                    </span>
                    {details && <span className="mt-0.5 block text-app-caption text-fg-muted">{details}</span>}
                    {target.notes && <span className="mt-1 block text-app-caption text-fg-muted italic">{target.notes}</span>}
                  </span>
                </>
              );
              return (
                <li key={target.id}>
                  {exercise ? (
                    <Link
                      href={`/app/workout/day/${day.id}/exercise/${exercise.id}`}
                      className="group flex items-start gap-3 rounded-[1rem] px-3 py-3.5 transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {body}
                      <ChevronRight aria-hidden className="mt-2 size-5 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3 px-3 py-3.5">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </Reveal>

      <Reveal step={2} className="mt-6">
        <div className="glass flex flex-col items-stretch gap-2 rounded-[1.25rem] border border-border p-4 sm:flex-row sm:items-center sm:gap-4">
          <StartButton noteId={noteId} className="w-full sm:w-auto" />
          <p id={noteId} className="text-center text-app-caption text-fg-muted sm:text-start">
            {LOGGING_NOT_BUILT}
          </p>
        </div>
      </Reveal>
    </>
  );
}
