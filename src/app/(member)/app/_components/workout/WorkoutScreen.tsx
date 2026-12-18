"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useGymClock } from "@/features/member/data";
import { formatDay } from "@/features/member/home-model";
import { useCurrentWorkout, useWorkoutOverview, type WorkoutOverview } from "@/features/workout/data";
import { isWeekdaySchedule, minutesLabel, orderedDays } from "@/features/workout/model";
import { cn } from "@/lib/utils";
import type { GymId, IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import { BlockError, BlockSkeleton } from "../home/BlockState";
import { ResumeBanner } from "./ResumeBanner";
import { Chip, Reveal } from "./parts";
import { NoPlan, TodayHero, WEEKDAYS } from "./TodayHero";

/**
 * The Workout tab (MEMBER-APPLICATION §2, WORKOUT-TRACKING §3 "Pick", F4.2.2b): a workout in
 * progress first (resume), then today's plan day (WT-7) as the hero, then the whole plan. Reading
 * only: Start and Resume are shown disabled until logging arrives (F4.2.2c). `photo` is the hero's
 * backdrop, rendered on the server (C-63).
 */
export function WorkoutScreen({ photo }: { photo: React.ReactNode }) {
  const gate = useGate();
  const clock = useGymClock();
  if (!gate || !gate.session.memberId) return null;
  const { gymId, memberId } = gate.session;
  return clock ? <WorkoutBlocks gymId={gymId} memberId={memberId} today={clock.today} now={clock.now} photo={photo} /> : <WorkoutSkeleton />;
}

function WorkoutBlocks({ gymId, memberId, today, now, photo }: { gymId: GymId; memberId: MemberId; today: IsoDate; now: IsoInstant; photo: React.ReactNode }) {
  const overview = useWorkoutOverview(gymId, memberId, today);
  const current = useCurrentWorkout(gymId, memberId);

  return (
    <div className="space-y-6 pt-2 pb-4">
      {/* The top bar already says "Workout"; the date sets the scene for "today". */}
      <header className="px-1 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
        <h1 className="sr-only">Workout</h1>
        <p className="text-app-body-sm text-fg-muted">{formatDay(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      </header>

      {current.status === "ready" && current.data && (
        <Reveal>
          <ResumeBanner workout={current.data} overview={overview.status === "ready" ? overview.data : null} now={now} />
        </Reveal>
      )}

      {overview.status === "loading" ? (
        <OverviewSkeleton />
      ) : overview.status === "error" ? (
        <section className="rounded-[1.25rem] bg-surface p-5">
          <BlockError what="your workout plan" onRetry={overview.retry} />
        </section>
      ) : overview.data === null ? (
        <Reveal step={1}>
          <NoPlan />
        </Reveal>
      ) : (
        <>
          <Reveal step={1}>
            <TodayHero overview={overview.data} photo={photo} />
          </Reveal>
          <Reveal step={2}>
            <PlanCard overview={overview.data} />
          </Reveal>
        </>
      )}
      <Link className="flex min-h-12 items-center justify-center rounded-full bg-fg text-bg" href="/app/library">Exercise library</Link>
    </div>
  );
}

/** The whole plan, so a member can look ahead (or back) at any day. */
function PlanCard({ overview }: { overview: WorkoutOverview }) {
  const { plan, templates, today } = overview;
  const days = orderedDays(plan);
  const weekly = isWeekdaySchedule(plan);
  const todayId = today?.kind === "day" ? today.day.id : null;

  return (
    <section aria-labelledby="plan-title" className="rounded-[1.25rem] bg-surface">
      <div className="space-y-1 p-5 pb-3">
        <p className="text-app-caption tracking-wide text-fg-muted uppercase">Your plan</p>
        <h2 id="plan-title" className="text-app-heading">
          {plan.name}
        </h2>
        <p className="text-app-body-sm text-fg-muted">
          Assigned by your gym · since {formatDay(plan.startsOn, { day: "numeric", month: "short" })}
          {plan.endsOn && ` · until ${formatDay(plan.endsOn, { day: "numeric", month: "short" })}`}
        </p>
      </div>
      <ol className="px-2 pb-2">
        {days.map((day, i) => {
          const template = templates.get(day.templateId);
          const isToday = day.id === todayId;
          return (
            <li key={day.id}>
              <Link
                href={`/app/workout/day/${day.id}`}
                aria-current={isToday ? "step" : undefined}
                className={cn(
                  "group flex min-h-16 items-center gap-3 rounded-[1rem] px-3 py-3 transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-ring",
                  isToday && "bg-accent-subtle/60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full text-app-body-sm font-semibold tabular-nums",
                    isToday ? "bg-accent text-accent-fg" : "bg-surface-raised text-fg-muted",
                  )}
                >
                  {weekly ? WEEKDAYS[day.weekday ?? 0] : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-app-body font-medium">{day.label}</span>
                    {isToday && <Chip tone="accent">Today</Chip>}
                  </span>
                  {template && (
                    <span className="mt-0.5 block text-app-body-sm text-fg-muted tabular-nums">
                      {[`${template.exercises.length} exercises`, minutesLabel(template.estMinutes)].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="border-t border-border px-5 py-4 text-app-caption text-fg-muted">
        {weekly ? "Each day has its own weekday. Days without one are rest days." : "Days rotate in order: when you finish one, the next comes up."}
      </p>
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading your workout plan">
      <div className="flex min-h-72 flex-col justify-end rounded-[1.25rem] bg-surface p-5">
        <BlockSkeleton lines={3} />
      </div>
      <div className="rounded-[1.25rem] bg-surface p-5">
        <BlockSkeleton lines={4} />
      </div>
    </div>
  );
}

function WorkoutSkeleton() {
  return (
    <div className="space-y-6 pt-2">
      <BlockSkeleton className="px-1" />
      <OverviewSkeleton />
    </div>
  );
}
