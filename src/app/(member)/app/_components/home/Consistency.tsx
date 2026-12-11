"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDay, openDaysSoFar, visitCount, type CalendarDay } from "@/features/member/home-model";
import type { Query } from "@/features/member/data";
import type { Streaks } from "@/types/domain/progress";
import { BlockError, BlockSkeleton } from "./BlockState";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A closed day: hatched, so it reads as "not a gym day" rather than a missed one (MEMBER-APPLICATION §6). */
const hatched = "[background:repeating-linear-gradient(135deg,var(--border-strong)_0_1.5px,transparent_1.5px_5px)]";

/**
 * "How consistent have I been?" (MEMBER-APPLICATION §4): the gym streak, this week's days and this
 * month's visits. Visits are the attendance encoding (cyan); closed days are hatched, missed open
 * days are an empty ring. Every grid has a text equivalent for screen readers.
 */
export function Consistency({
  streaks,
  week,
  month,
  monthLabel,
}: {
  streaks: Query<Streaks>;
  week: Query<CalendarDay[]>;
  month: Query<CalendarDay[]>;
  monthLabel: string;
}) {
  return (
    <section aria-labelledby="consistency-title" className="space-y-4">
      <h2 id="consistency-title" className="px-1 text-app-heading">
        Consistency
      </h2>
      <div className="space-y-6 rounded-[1.25rem] bg-surface p-5">
        <Streak streaks={streaks} week={week} />
        {week.status === "loading" ? (
          <BlockSkeleton lines={1} className="pt-2" />
        ) : week.status === "error" ? (
          <BlockError what="this week" onRetry={week.retry} />
        ) : (
          <Week days={week.data} />
        )}
      </div>
      <div className="rounded-[1.25rem] bg-surface p-5">
        {month.status === "loading" ? <BlockSkeleton /> : month.status === "error" ? <BlockError what="this month's visits" onRetry={month.retry} /> : <Month days={month.data} label={monthLabel} />}
      </div>
    </section>
  );
}

function Streak({ streaks, week }: { streaks: Query<Streaks>; week: Query<CalendarDay[]> }) {
  if (streaks.status === "loading") return <BlockSkeleton />;
  if (streaks.status === "error") return <BlockError what="your streak" onRetry={streaks.retry} />;
  const { current, longest } = streaks.data.gym;
  // SA-1: today without a check-in (yet) doesn't break the streak; say so on an open day.
  const today = week.status === "ready" ? week.data.find((d) => d.isToday) : undefined;
  const keepIt = current > 0 && today && !today.visited && today.closed === false;
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <p className="text-app-body-sm text-fg-muted">Gym streak</p>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="text-app-stat-xl font-semibold tracking-tight tabular-nums">{current}</span>
          <span className="text-app-body text-fg-muted">{current === 1 ? "day" : "days"}</span>
        </p>
        {keepIt && <p className="mt-2 text-app-body-sm text-accent-text">Check in today to keep it going</p>}
      </div>
      <p className="pb-1 text-right text-app-body-sm text-fg-muted">
        Longest
        <br />
        <span className="text-app-body text-fg tabular-nums">{plural(longest, "day")}</span>
      </p>
    </div>
  );
}

function dayLabel(d: CalendarDay): string {
  const status = d.visited ? "visited" : d.closed ? "gym closed" : d.isFuture ? "still to come" : d.isToday ? "not visited yet" : "not visited";
  return `${formatDay(d.date, { weekday: "long", day: "numeric", month: "long" })}${d.isToday ? " (today)" : ""}: ${status}`;
}

function Week({ days }: { days: CalendarDay[] }) {
  const visits = visitCount(days);
  const open = openDaysSoFar(days);
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-app-body-sm text-fg-muted">This week</h3>
        <p className="text-app-body-sm tabular-nums">
          {plural(visits, "visit")} <span className="text-fg-muted">of {plural(open, "open day")}</span>
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li key={d.date} aria-label={dayLabel(d)} className="flex flex-col items-center gap-2">
            <span aria-hidden className={cn("text-app-caption", d.isToday ? "text-fg" : "text-fg-subtle")}>
              {formatDay(d.date, { weekday: "narrow" })}
            </span>
            <span
              aria-hidden
              className={cn(
                "grid aspect-square w-full max-w-10 place-items-center rounded-full",
                d.visited ? "bg-accent text-accent-fg" : d.closed ? hatched : d.isFuture ? "bg-bg-subtle" : "border border-border-strong",
                d.isToday && "ring-2 ring-fg ring-offset-2 ring-offset-surface",
              )}
            >
              {d.visited && <Check className="size-4" strokeWidth={2.5} />}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Month({ days, label }: { days: CalendarDay[]; label: string }) {
  const visits = visitCount(days);
  const open = openDaysSoFar(days);
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h3 className="text-app-body-sm text-fg-muted">{label}</h3>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-app-stat-lg font-semibold tracking-tight tabular-nums">{visits}</span>
            <span className="text-app-body text-fg-muted">{visits === 1 ? "visit" : "visits"}</span>
          </p>
        </div>
        <p className="pb-1 text-right text-app-body-sm text-fg-muted tabular-nums">of {plural(open, "open day")} so far</p>
      </div>
      {/* The strip is a picture of the month; the sentence below it is the same data in words. */}
      <div aria-hidden className="flex h-8 items-stretch gap-[3px]">
        {days.map((d) => (
          <span
            key={d.date}
            className={cn("min-w-0 flex-1 rounded-[3px]", d.visited ? "bg-accent" : d.closed ? hatched : d.isFuture ? "bg-bg-subtle opacity-60" : "bg-surface-raised", d.isToday && "outline-2 outline-offset-1 outline-fg")}
          />
        ))}
      </div>
      <p className="sr-only">
        {label}: {plural(visits, "visit")} on {plural(open, "open day")} so far. Days visited: {days.filter((d) => d.visited).map((d) => formatDay(d.date, { day: "numeric", month: "long" })).join(", ") || "none"}.
      </p>
    </div>
  );
}
