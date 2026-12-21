"use client";

import { MemberPhoto } from "../AccountUI";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CircleHelp, CircleX, Dumbbell, Info, TriangleAlert, Wind } from "lucide-react";
import { useGate } from "@/features/auth/components/SessionGate";
import { usePlannedExercise, type PlannedExerciseView } from "@/features/workout/data";
import { difficultyLabel, equipmentLabel, muscleLabel, restLabel, targetLabel } from "@/features/workout/model";
import type { GymId, MemberId } from "@/types/primitives";
import { BlockError, BlockSkeleton } from "../home/BlockState";
import { BackLink, StartButton, Chip, MessageCard, Reveal } from "./parts";

/**
 * Exercise detail, as planned for one plan day (WORKOUT-LIBRARY §4 "Exercise detail", F4.2.2b):
 * media, name and chips, the day's target, muscles, how to do it, breathing, common mistakes and
 * safety, then the WL-6 footer and the demo-content label (C-65 D3). Not built yet: variations,
 * the member's history with it and "Add to workout" (library and logging milestones).
 */
export function ExerciseScreen() {
  const gate = useGate();
  const { planDayId, exerciseId } = useParams<{ planDayId: string; exerciseId: string }>();
  if (!gate || !gate.session.memberId) return null;
  return <PlannedExercise gymId={gate.session.gymId} memberId={gate.session.memberId} planDayId={planDayId} exerciseId={exerciseId} />;
}

function PlannedExercise({ gymId, memberId, planDayId, exerciseId }: { gymId: GymId; memberId: MemberId; planDayId: string; exerciseId: string }) {
  const view = usePlannedExercise(gymId, memberId, planDayId, exerciseId);
  const back = view.status === "ready" && view.data ? view.data.day.label : "Workout";
  return (
    <div className="mx-auto max-w-[433px] px-5 pt-[max(62px,env(safe-area-inset-top))] pb-4">
      <MemberPhoto name="detail" />
      <BackLink href={view.status === "ready" && view.data === null ? "/app/workout" : `/app/workout/day/${planDayId}`} label={back} />
      {view.status === "loading" ? (
        <div className="mt-3 space-y-6" role="status" aria-label="Loading the exercise">
          <div className="aspect-[16/10] rounded-[1.25rem] bg-surface" />
          <BlockSkeleton lines={3} className="px-1" />
        </div>
      ) : view.status === "error" ? (
        <section className="mt-3 rounded-[1.25rem] bg-surface p-5">
          <BlockError what="this exercise" onRetry={view.retry} />
        </section>
      ) : view.data === null ? (
        <div className="mt-3">
          <MessageCard
            icon={<CircleHelp aria-hidden className="size-5" />}
            title="Exercise not found"
            action={
              <Link href="/app/workout" className="inline-flex min-h-11 items-center rounded-full bg-surface-raised px-5 text-app-body-sm font-medium hover:bg-accent-subtle focus-visible:outline-2 focus-visible:outline-ring">
                Back to your plan
              </Link>
            }
          >
            <p>It isn&apos;t in this day of your plan, or it&apos;s no longer in the library.</p>
          </MessageCard>
        </div>
      ) : (
        <ExerciseContent view={view.data} />
      )}
    </div>
  );
}

function ExerciseContent({ view }: { view: PlannedExerciseView }) {
  const { exercise: e, target, contentLabel } = view;
  // The day's target if the plan has one, else the library's defaults.
  const sets = target?.targetSets ?? e.defaultSets;
  const goal = sets !== null && (target ? targetLabel(target) : targetLabel({ targetSets: sets, targetRepsMin: e.defaultRepsMin, targetRepsMax: e.defaultRepsMax, targetSeconds: null }));
  const rest = restLabel(target ? target.restSeconds : e.defaultRestSeconds);

  return (
    <article aria-labelledby="exercise-title" className="mt-2">
      {/* 1. Media: no photo or video in the demo, so a calm placeholder that says so. */}
      <div className="relative isolate grid aspect-[361/210] place-items-center overflow-hidden rounded-[24px] border border-border-strong bg-surface-glass backdrop-blur-[20px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,var(--color-accent-subtle),transparent_65%)]" />
        <div className="flex flex-col items-center gap-2 text-fg-muted">
          <Dumbbell aria-hidden className="size-10" strokeWidth={1.25} />
          <p className="text-app-caption">No photo or video yet</p>
        </div>
      </div>

      {/* 2. Name and chips. */}
      <header className="mt-5 space-y-3 px-1">
        <h1 id="exercise-title" className="text-glass-title text-balance">
          {e.name}
        </h1>
        <ul className="flex flex-wrap gap-2" aria-label="About this exercise">
          <li>
            <Chip tone="accent">{muscleLabel(e.primaryMuscle)}</Chip>
          </li>
          {e.equipment.map((q) => (
            <li key={q}>
              <Chip>{equipmentLabel(q)}</Chip>
            </li>
          ))}
          <li>
            <Chip>{difficultyLabel(e.difficulty)}</Chip>
          </li>
        </ul>
      </header>

      {/* 3. Target. */}
      {(goal || rest) && (
        <Reveal step={1} className="mt-5">
          <section aria-labelledby="target-title" className="flex flex-wrap items-center justify-between gap-4 rounded-[32px] border border-border-strong bg-surface-glass p-5 backdrop-blur-[20px]">
            <div>
              <h2 id="target-title" className="text-app-caption tracking-wide text-fg-muted uppercase">
                {target ? `Target · ${view.day.label}` : "Suggested"}
              </h2>
              <p className="mt-1 text-app-heading tabular-nums">{goal || "—"}</p>
              {target?.notes && <p className="mt-1 text-app-body-sm text-fg-muted">{target.notes}</p>}
            </div>
            {rest && <p className="shrink-0 rounded-full bg-surface-raised px-3 py-1.5 text-app-body-sm text-fg-muted tabular-nums">{rest}</p>}
          </section>
        </Reveal>
      )}

      <Reveal step={2} className="mt-4 space-y-4 [&>section]:rounded-[32px] [&>section]:border [&>section]:border-border-strong [&>section]:bg-surface-glass [&>section]:p-4 [&>section]:backdrop-blur-[20px]">
        {/* 4. Muscles. */}
        <section aria-labelledby="muscles-title">
          <h2 id="muscles-title" className="text-app-heading">
            Muscles worked
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            <li>
              <Chip tone="accent">
                {muscleLabel(e.primaryMuscle)} <span className="font-normal opacity-80">· primary</span>
              </Chip>
            </li>
            {e.secondaryMuscles.map((m) => (
              <li key={m}>
                <Chip>{muscleLabel(m)}</Chip>
              </li>
            ))}
          </ul>
        </section>

        {/* 5. How to do it. */}
        <section aria-labelledby="how-title">
          <h2 id="how-title" className="text-app-heading">
            How to do it
          </h2>
          <ol className="mt-3 max-w-[60ch] space-y-3">
            {e.instructions.map((step, i) => (
              <li key={i} className="flex gap-3 text-app-body">
                <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-subtle text-app-caption font-semibold text-accent-text tabular-nums">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* 6. Breathing. */}
        {e.breathing && (
          <section aria-labelledby="breathing-title">
            <h2 id="breathing-title" className="flex items-center gap-2 text-app-heading">
              <Wind aria-hidden className="size-5 text-accent-text" />
              Breathing
            </h2>
            <p className="mt-2 max-w-[60ch] text-app-body text-fg-muted">{e.breathing}</p>
          </section>
        )}

        {/* 7. Common mistakes. */}
        {e.commonMistakes.length > 0 && (
          <section aria-labelledby="mistakes-title">
            <h2 id="mistakes-title" className="text-app-heading">
              Common mistakes
            </h2>
            <ul className="mt-3 max-w-[60ch] space-y-2.5">
              {e.commonMistakes.map((m, i) => (
                <li key={i} className="flex gap-3 text-app-body text-fg-muted">
                  <CircleX aria-hidden className="mt-1 size-4 shrink-0 text-fg-muted" />
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 8. Safety: info styling, not alarmist. */}
        {e.safetyNotes.length > 0 && (
          <section aria-labelledby="safety-title" className="rounded-[1.25rem] border border-info-border bg-info-bg p-5">
            <h2 id="safety-title" className="flex items-center gap-2 text-app-body font-semibold">
              <TriangleAlert aria-hidden className="size-4.5 text-info" />
              Safety
            </h2>
            <ul className="mt-2 max-w-[60ch] list-disc space-y-1.5 ps-5 text-app-body-sm marker:text-info">
              {e.safetyNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </section>
        )}

        {/* WL-6 footer and the demo label (C-65 D3). */}
        <footer className="space-y-3 border-t border-border pt-5">
          <p className="max-w-[60ch] text-app-body-sm text-fg-muted">Consult a trainer or doctor if you have an injury or medical condition.</p>
          {contentLabel && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-3 py-1.5 text-app-caption font-medium text-warning">
              <Info aria-hidden className="size-3.5" />
              {contentLabel}
            </p>
          )}
          <StartButton dayId={view.day.id} />
        </footer>
      </Reveal>
    </article>
  );
}
