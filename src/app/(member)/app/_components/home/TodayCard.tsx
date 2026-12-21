import { useState } from "react";
import { Icon, Overlay } from "../workout/TrainingUI";
import { StartButton } from "../workout/parts";
import Link from "next/link";
import { ArrowRight, ChevronRight, Dumbbell } from "lucide-react";
import type { Query } from "@/features/member/data";
import type { WorkoutOverview } from "@/features/workout/data";
import { GlassCard, IconCircle, Loaded } from "./glass";

const overline = "text-glass-overline text-fg-overline uppercase";

/**
 * "What's my workout today?" (Figma 142:5660, Today · choose your workout; 23:1109 No plan yet).
 * The suggestion is the same plan day the Workouts screen shows (WT-7). Any workout counts, so
 * it's offered, never required. Start opens the plan day for review.
 */
export function TodayCard({ overview }: { overview: Query<WorkoutOverview | null> }) {
  const [choosing, setChoosing] = useState(false);
  return (
    <GlassCard tone="prominent" aria-label="Today's workout" className="flex flex-col gap-3 p-4">
      <Loaded query={overview} what="today's workout" lines={3}>
        {(data) => {
          const day = data?.today?.kind === "day" ? data.today.day : null;
          const template = day ? data!.templates.get(day.templateId) : undefined;
          const start = day ? `/app/workout/day/${day.id}` : "/app/workout";
          return (
            <>
              <div className="space-y-0.5">
                <p className={overline}>{data ? `My plan · ${data.plan.name}` : "Today"}</p>
                <h2 className="text-glass-heading">
                  {!data ? "Train anything you like" : day ? "Today’s Suggested Workout" : "Rest day"}
                </h2>
                {!data && <p className="text-glass-body-sm text-fg-muted">No plan yet. Pick any workout, or log a free one.</p>}
                {data && !day && <p className="text-glass-body-sm text-fg-muted">Nothing is planned today. Train anything you like, or rest.</p>}
              </div>
              {day && (
                <Link href={start} className="flex items-center gap-3 rounded-[20px] border border-border bg-surface-raised px-3 py-2.5 transition-colors hover:bg-surface-glass">
                  <IconCircle white>
                    <Dumbbell className="size-5" strokeWidth={1.75} />
                  </IconCircle>
                  <span className="min-w-0 flex-1">
                    <span className="block text-glass-caption text-fg-subtle">Optional · train anything you like</span>
                    <span className="block truncate text-glass-body font-medium">{template?.name ?? day.label}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
                </Link>
              )}
              <Link href={start} className="flex h-14 items-center justify-between rounded-full bg-accent py-1.5 ps-6 pe-1.5 text-glass-button text-accent-fg transition-colors hover:bg-accent-hover">
                {day ? "Start Workout" : "Start workout"}
                <span aria-hidden className="grid size-11 place-items-center rounded-full bg-accent-fg text-fg">
                  <ArrowRight className="size-5" strokeWidth={1.75} />
                </span>
              </Link>
              {choosing && data && <Overlay glass title="Choose Another Workout" close={() => setChoosing(false)}>
                <p className="text-glass-body-sm text-fg-muted">Train anything, any day. Your weekly schedule stays the same.</p>
                {day && <>
                  <p className={overline}>Today’s suggested workout · optional</p>
                  <Link className="flex min-h-16 items-center gap-3 rounded-[20px] border border-border bg-surface-glass px-3" href={start}>
                    <Icon name="dumbbell" />{day.label}<ChevronRight aria-hidden className="ml-auto" />
                  </Link>
                </>}
                <p className={overline}>Gym workouts · any day</p>
                {data.plan.days.map(d => <Link key={d.id} href={"/app/workout/day/" + d.id} className="flex min-h-16 items-center gap-3 rounded-[20px] border border-border bg-surface px-3">
                  <span className="grid size-11 place-items-center rounded-full border border-border bg-surface"><Icon name="dumbbell" /></span>
                  <span>{d.label}<span className="block text-glass-body-sm text-fg-muted">{data.templates.get(d.templateId)?.exercises.length} exercises</span></span>
                  <ChevronRight aria-hidden className="ml-auto" />
                </Link>)}
                <Link className="grid min-h-12 place-items-center rounded-full border border-border" href="/app/library">Browse exercise library</Link>
                <StartButton label="Log a free workout" />
              </Overlay>}
              {data && (
                <div className="flex flex-wrap items-center justify-between gap-x-1">
                  <button type="button" aria-haspopup="dialog" onClick={() => setChoosing(true)} className="flex min-h-11 items-center gap-1 text-glass-label tracking-tight hover:text-fg-muted">
                    Choose another workout <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
                  </button>
                  <Link href="/app/schedule" className="flex min-h-11 items-center gap-1 text-glass-label tracking-tight hover:text-fg-muted">
                    Edit my schedule <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
                  </Link>
                </div>
              )}
            </>
          );
        }}
      </Loaded>
    </GlassCard>
  );
}
