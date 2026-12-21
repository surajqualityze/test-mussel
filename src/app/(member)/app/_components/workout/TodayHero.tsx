import Link from "next/link";
import { ChevronRight, ClipboardList, Clock3, Dumbbell, Layers, Moon } from "lucide-react";
import type { WorkoutOverview } from "@/features/workout/data";
import { minutesLabel, orderedDays, totalSets } from "@/features/workout/model";
import { StartButton } from "./parts";

// Shared by the Workout tab and Member Home, so both show the same plan day for today (WT-7).

export const WEEKDAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "What do I train today?" (WT-7): the plan day as the screen's one hero, or a rest day. */
export function TodayHero({ overview }: { overview: WorkoutOverview }) {
  const { plan, templates, today } = overview;
  const days = orderedDays(plan);

  if (!today || today.kind === "rest") {
    return (
      <section aria-labelledby="today-title" className="relative isolate overflow-hidden rounded-[1.25rem] border border-border bg-surface-glass backdrop-blur-[20px]">

        <div className="flex min-h-60 flex-col justify-end gap-3 p-5 pt-16">
          <p className="flex items-center gap-1.5 text-app-caption tracking-wide text-accent-text uppercase">
            <Moon aria-hidden className="size-3.5" />
            Today
          </p>
          <h2 id="today-title" className="text-app-hero text-balance">
            {today ? "Rest day" : "No workouts planned"}
          </h2>
          <p className="max-w-[34ch] text-app-body-sm text-fg-muted">
            {today ? "Nothing in your plan for today. Recover well; your next session is below." : "Your plan has no days yet. Ask your gym to add some."}
          </p>
        </div>
      </section>
    );
  }

  const { day } = today;
  const template = templates.get(day.templateId);
  const position = days.findIndex((d) => d.id === day.id) + 1;
  const meta = [
    template && minutesLabel(template.estMinutes) && { icon: Clock3, text: minutesLabel(template.estMinutes)! },
    template && { icon: ClipboardList, text: `${template.exercises.length} exercises` },
    template && { icon: Layers, text: `${totalSets(template.exercises)} sets` },
  ].filter(Boolean) as { icon: typeof Clock3; text: string }[];

  return (
    <section aria-labelledby="today-title" className="relative isolate overflow-hidden rounded-[1.25rem] border border-border bg-surface-glass backdrop-blur-[20px]">

      <div className="flex min-h-72 flex-col justify-end gap-3 p-5 pt-16">
        <p className="text-app-caption tracking-wide text-accent-text uppercase">
          Today · {today.schedule === "weekday" ? WEEKDAYS[day.weekday ?? 0] : `Day ${position} of ${days.length}`}
        </p>
        <h2 id="today-title" className="text-app-hero text-balance">
          {day.label}
        </h2>
        {meta.length > 0 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-app-body-sm text-fg-muted" aria-label="About this workout">
            {meta.map(({ icon: Icon, text }) => (
              <li key={text} className="inline-flex items-center gap-1.5 tabular-nums">
                <Icon aria-hidden className="size-4 text-fg-muted" />
                {text}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Link
            href={`/app/workout/day/${day.id}`}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-accent px-6 text-app-body font-semibold text-accent-fg transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            See exercises
            <ChevronRight aria-hidden className="size-4" />
          </Link>
          <StartButton dayId={day.id} className="bg-fg/90" />
        </div>
      </div>
    </section>
  );
}

/** Rahul's view: no plan assigned. Says who assigns one, and invents nothing. */
export function NoPlan() {
  return (
    <section className="flex flex-col gap-4 rounded-[32px] border border-border bg-surface-glass px-6 py-10 text-center backdrop-blur-[20px]">
      <span className="mx-auto grid size-[88px] place-items-center rounded-full border border-border bg-surface"><Dumbbell aria-hidden /></span>
      <h2 className="text-glass-title">No plan yet</h2>
      <p className="text-glass-body text-fg-muted">Your gym hasn&apos;t assigned you a workout plan yet. Until then, browse the library or log a free workout.</p>
      <Link className="grid min-h-[52px] place-items-center rounded-full bg-fg text-bg" href="/app/library">Browse library</Link>
      <StartButton label="Log a free workout" className="bg-transparent text-fg" />
    </section>
  );
}
