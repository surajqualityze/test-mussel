import Link from "next/link";
import { BookOpen, CalendarCheck, ChartLine, Check, ChevronRight, CreditCard, Dumbbell, Flame, History, Trophy, type LucideIcon } from "lucide-react";
import type { Query } from "@/features/member/data";
import { formatDay, openDaysSoFar, relativeDay, visitCount, weekDates, type CalendarDay, type TodayVisit } from "@/features/member/home-model";
import { targetMet, tonnes, type FitnessProgress as Progress, type WeekBar, type WeekSummary } from "@/features/member/home-stats";
import { cn } from "@/lib/utils";
import type { Streaks } from "@/types/domain/progress";
import type { IsoDate } from "@/types/primitives";
import { both, GlassCard, IconCircle, Loaded, Ring, SectionHeading } from "./glass";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const stat = "min-w-0 flex-1 space-y-0.5";

/** This week (Figma 142:5704): the weekly target ring, the days trained and three short facts. */
export function ThisWeek({ week, visit, templateName, today }: { week: Query<WeekSummary>; visit: Query<TodayVisit>; templateName: (id: string | null) => string; today: IsoDate }) {
  return (
    <section aria-labelledby="week-title" className="space-y-3.5">
      <SectionHeading
        id="week-title"
        title="This week"
        subtitle={`${formatDay(weekDates(today)[0]!, { weekday: "short", day: "numeric" })} – ${formatDay(weekDates(today)[6]!, { weekday: "short" })} ${formatDay(weekDates(today)[6]!, { day: "numeric", month: "short" })}${week.status === "ready" ? ` · target ${week.data.target} workouts` : ""}`}
        link={{ label: "Progress", href: "/app/progress" }}
      />
      <GlassCard tone="prominent" aria-label="Weekly activity" className="space-y-5 rounded-[24px] p-5">
        <Loaded query={week} what="this week" lines={3}>
          {(w) => {
            const left = Math.max(0, w.target - w.count);
            return (
              <>
                <div className="flex items-center gap-5">
                  <Ring value={w.count} of={w.target} size={96} stroke={8}>
                    <span className="text-glass-stat">
                      {w.count}/{w.target}
                    </span>
                  </Ring>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-glass-heading">
                      {w.count} of {w.target} workouts
                    </p>
                    <p className="text-glass-body-sm text-fg-muted">{left > 0 ? `${left} to go by Sunday. Any workout counts, planned or your own.` : "Target met this week. Any extra workout still counts."}</p>
                  </div>
                </div>
                <ol className="flex gap-1.5">
                  {w.days.map((d, i) => (
                    <li key={d.date} aria-label={`${WEEKDAYS[i]}${d.isToday ? " (today)" : ""}: ${d.done ? "workout done" : d.isFuture ? "still to come" : "no workout"}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                      <span
                        aria-hidden
                        className={cn(
                          "grid aspect-square w-full max-w-9 place-items-center rounded-full",
                          d.done ? "bg-accent text-accent-fg" : d.isToday ? "border-2 border-fg" : "border border-border bg-surface",
                        )}
                      >
                        {d.done && <Check className="size-4" strokeWidth={2} />}
                      </span>
                      <span aria-hidden className={cn("text-glass-body-sm", d.done || d.isToday ? "text-fg" : "text-fg-subtle")}>
                        {WEEKDAYS[i]![0]}
                      </span>
                    </li>
                  ))}
                </ol>
                <div className="flex gap-4">
                  <p className={stat}>
                    <span className="block text-glass-row">{w.minutes} min</span>
                    <span className="block text-glass-body-sm text-fg-muted">trained</span>
                  </p>
                  <p className={stat}>
                    <span className="block truncate text-glass-row">{w.last ? templateName(w.last.templateId) : "None yet"}</span>
                    <span className="block text-glass-body-sm text-fg-muted">{w.last ? formatDay(w.last.gymDate, { weekday: "short" }) : "last workout"}</span>
                  </p>
                  <VisitStat visit={visit} today={today} />
                </div>
              </>
            );
          }}
        </Loaded>
      </GlassCard>
    </section>
  );
}

function VisitStat({ visit, today }: { visit: Query<TodayVisit>; today: IsoDate }) {
  const [value, caption] =
    visit.status !== "ready"
      ? ["…", "last visit"]
      : visit.data.kind === "inside"
        ? ["Today", "in the gym now"]
        : visit.data.kind === "visited"
          ? ["Today", "visited"]
          : visit.data.lastVisit
            ? [relativeDay(visit.data.lastVisit, today) === "yesterday" ? "Yesterday" : formatDay(visit.data.lastVisit, { weekday: "short", day: "numeric" }), "last visit"]
            : ["None yet", "last visit"];
  return (
    <p className={stat}>
      <span className="block truncate text-glass-row">{value}</span>
      <span className="block text-glass-body-sm text-fg-muted">{caption}</span>
    </p>
  );
}
/** Workouts per week (Figma 142:5753): 8 weeks of bars, the target as a dashed line, this week in green. */
export function WorkoutsPerWeek({ bars, target }: { bars: Query<WeekBar[]>; target: Query<number> }) {
  return (
    <section aria-labelledby="weeks-title" className="space-y-3.5">
      <SectionHeading id="weeks-title" title="Workouts per week" subtitle="Last 8 weeks · dashed line is your target" />
      <GlassCard className="space-y-4 p-5">
        <Loaded query={both(bars, target)} what="your weekly workouts" lines={3}>
          {([weeks, goal]) => {
            const max = Math.max(goal, ...weeks.map((b) => b.count));
            const unit = Math.min(26, 104 / Math.max(1, max));
            const met = targetMet(weeks, goal);
            const label = weeks.map((b) => `${formatDay(b.weekStart, { day: "numeric", month: "short" })}: ${b.count}`).join(", ");
            return (
              <>
                <figure role="img" aria-label={`Workouts per week, last 8 weeks. ${label}. Target ${goal} a week.`} className="space-y-1.5">
                  <div aria-hidden className="relative flex h-[150px] items-end gap-2">
                    {weeks.map((b) => (
                      <div key={b.weekStart} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className={cn("text-glass-body-sm", b.isCurrent ? "text-live" : "text-fg")}>{b.count}</span>
                        <span
                          className={cn("w-[22px] rounded-[8px]", b.count === 0 ? "h-1 bg-track" : b.isCurrent ? "bg-live" : b.count >= goal ? "bg-fg" : "bg-upcoming")}
                          style={b.count ? { height: b.count * unit } : undefined}
                        />
                      </div>
                    ))}
                    <span className="absolute inset-x-0 border-t-[1.5px] border-dashed border-fg-subtle" style={{ bottom: goal * unit }} />
                  </div>
                  <div aria-hidden className="flex gap-2">
                    {weeks.map((b, i) => (
                      <span key={b.weekStart} className="min-w-0 flex-1 text-center text-glass-caption text-fg-muted">
                        {i % 2 === 0 || b.isCurrent ? formatDay(b.weekStart, { day: "numeric", month: "short" }) : " "}
                      </span>
                    ))}
                  </div>
                </figure>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-glass-body-sm text-fg-muted">
                  <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-fg" />Target met</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-upcoming" />Below target</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-live" />This week</li>
                </ul>
                <p className="text-glass-body">{weeks.some((b) => b.count > 0) ? `Target met in ${met.met} of the last ${met.of} full weeks.` : "No workouts logged in the last 8 weeks yet."}</p>
              </>
            );
          }}
        </Loaded>
      </GlassCard>
    </section>
  );
}

const tile = "flex min-w-0 flex-1 flex-col gap-2.5 rounded-[22px] border border-border-strong bg-surface-glass p-4 backdrop-blur-[10px]";

function Change({ value, up, down, same }: { value: number | null; up: string; down: string; same: string }) {
  if (value === null) return <p className="text-glass-body-sm text-fg-muted">Nothing to compare yet</p>;
  return <p className="text-glass-body-sm">{value > 0 ? `▲ ${up}` : value < 0 ? `▼ ${down}` : same}</p>;
}

/** Fitness progress (Figma 142:5804): the last 4 weeks against the 4 before, from logged workouts only. */
export function FitnessProgress({ progress, met }: { progress: Query<Progress>; met: Query<{ met: number; of: number }> }) {
  return (
    <section aria-labelledby="fitness-title" className="space-y-3.5">
      <SectionHeading id="fitness-title" title="Fitness progress" subtitle="Last 4 weeks vs the 4 before" link={{ label: "Insights", href: "/app/insights" }} />
      <Loaded query={both(progress, met)} what="your progress" lines={3}>
        {([p, m]) =>
          p.avgMinutes === null && p.best === null ? (
            <GlassCard className="flex items-center gap-3.5 p-5">
              <IconCircle>
                <ChartLine className="size-5" strokeWidth={1.75} />
              </IconCircle>
              <p className="text-glass-body-sm text-fg-muted">Your progress shows here once you&apos;ve logged a few workouts.</p>
            </GlassCard>
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              <li className={tile}>
                <p className="text-glass-body-sm text-fg-muted">Avg workout</p>
                <p className="flex items-baseline gap-1">
                  <span className="text-glass-stat">{p.avgMinutes ?? 0}</span>
                  <span className="text-glass-body-sm text-fg-muted">min</span>
                </p>
                <Sparkline values={p.minutesByWeek} />
                <Change value={p.avgDelta} up={`${p.avgDelta} min longer`} down={`${Math.abs(p.avgDelta ?? 0)} min shorter`} same="Same as before" />
              </li>
              <li className={tile}>
                <p className="text-glass-body-sm text-fg-muted">Volume, last 4 wks</p>
                <p className="flex items-baseline gap-1">
                  <span className="text-glass-stat">{tonnes(p.volumeKg)}</span>
                  <span className="text-glass-body-sm text-fg-muted">t</span>
                </p>
                <span aria-hidden className="flex h-8 items-end gap-1.5">
                  {p.volumeByWeek.map((v, i) => (
                    <span key={i} className={cn("w-[18px] rounded-[4px]", i === 3 ? "bg-fg" : "bg-upcoming")} style={{ height: `${Math.max(8, (v / Math.max(1, ...p.volumeByWeek)) * 100)}%` }} />
                  ))}
                </span>
                <Change value={p.volumeDeltaPct} up={`${p.volumeDeltaPct}% more lifted`} down={`${Math.abs(p.volumeDeltaPct ?? 0)}% less lifted`} same="Same as before" />
              </li>
              <li className={tile}>
                <p className="text-glass-body-sm text-fg-muted">Weekly target met</p>
                <p className="flex items-baseline gap-1">
                  <span className="text-glass-stat">{m.of ? Math.round((m.met / m.of) * 100) : 0}</span>
                  <span className="text-glass-body-sm text-fg-muted">%</span>
                </p>
                <span aria-hidden className="block h-2 w-full max-w-30 overflow-hidden rounded-[4px] bg-track">
                  <span className="block h-full rounded-[4px] bg-fg" style={{ width: `${m.of ? (m.met / m.of) * 100 : 0}%` }} />
                </span>
                <p className="text-glass-body-sm">
                  {m.met} of {m.of} full weeks
                </p>
              </li>
              <li className={tile}>
                <p className="flex items-center gap-2 text-glass-body-sm text-fg-muted">
                  <Trophy aria-hidden className="size-[18px] text-fg" strokeWidth={1.75} />
                  Personal best
                </p>
                {p.best ? (
                  <>
                    <p className="text-glass-row">
                      {p.best.weightKg} kg × {p.best.reps}
                    </p>
                    <p className="text-glass-body-sm text-fg-muted">{formatDay(p.best.date, { day: "numeric", month: "short" })}</p>
                  </>
                ) : (
                  <p className="text-glass-body-sm text-fg-muted">No weighted sets in the last 4 weeks</p>
                )}
              </li>
            </ul>
          )
        }
      </Loaded>
    </section>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 118 + 1},${31 - (v / max) * 30}`).join(" ");
  return (
    <svg aria-hidden viewBox="0 0 120 32" className="h-8 w-full max-w-30">
      <polyline points={points} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="stroke-fg" />
    </svg>
  );
}

/** Attendance (Figma 142:5845): this month's visits, open days attended and the gym streak. */
export function AttendanceSummary({ month, streaks, monthName }: { month: Query<CalendarDay[]>; streaks: Query<Streaks>; monthName: string }) {
  const facts: { icon: LucideIcon; value: (days: CalendarDay[], s: Streaks) => string; caption: string }[] = [
    { icon: CalendarCheck, value: (days) => String(visitCount(days)), caption: "visits this month" },
    { icon: Check, value: (days) => `${days.filter((d) => d.visited && !d.isFuture && d.closed === false).length} of ${openDaysSoFar(days)}`, caption: "open days attended" },
    { icon: Flame, value: (_, s) => String(s.gym.current), caption: "day streak" },
  ];
  return (
    <section aria-labelledby="attendance-title" className="space-y-3.5">
      <SectionHeading id="attendance-title" title="Attendance" subtitle={`${monthName} so far`} link={{ label: "Calendar", href: "/app/attendance" }} />
      <GlassCard className="p-5">
        <Loaded query={both(month, streaks)} what="your attendance" lines={3}>
          {([days, s]) => (
            <ul className="flex gap-3">
              {facts.map(({ icon: Icon, value, caption }) => (
                <li key={caption} className="min-w-0 flex-1 space-y-2">
                  <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                  <p className="text-glass-stat">{value(days, s)}</p>
                  <p className="text-glass-body-sm text-fg-muted">{caption}</p>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </GlassCard>
    </section>
  );
}

const shortcuts: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Workouts", href: "/app/workout", icon: Dumbbell },
  { label: "Exercise library", href: "/app/library", icon: BookOpen },
  { label: "Workout history", href: "/app/history", icon: History },
  { label: "Progress", href: "/app/progress", icon: ChartLine },
  { label: "Attendance", href: "/app/attendance", icon: CalendarCheck },
  { label: "Membership", href: "/app/membership", icon: CreditCard },
];

/** Shortcuts (Figma 142:5864): six destinations and the streaks banner. */
export function Shortcuts({ streaks }: { streaks: Query<Streaks> }) {
  const s = streaks.status === "ready" ? streaks.data.gym : null;
  return (
    <section aria-labelledby="shortcuts-title" className="space-y-3.5">
      <SectionHeading id="shortcuts-title" title="Shortcuts" />
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        {shortcuts.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex h-[70px] items-center gap-3 rounded-[20px] border border-border-strong bg-surface-glass px-3.5 text-glass-row backdrop-blur-[10px] transition-colors hover:bg-glass-prominent">
              <IconCircle>
                <Icon className="size-5" strokeWidth={1.75} />
              </IconCircle>
              <span className="min-w-0 leading-tight">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/app/streaks" className="flex items-center gap-3.5 rounded-[20px] border border-border-strong bg-glass-prominent p-3 backdrop-blur-[12px] transition-colors hover:bg-surface-glass">
        <IconCircle>
          <Trophy className="size-5" strokeWidth={1.75} />
        </IconCircle>
        <span className="min-w-0 flex-1">
          <span className="block text-glass-row">Streaks &amp; milestones</span>
          <span className="block truncate text-glass-body-sm text-fg-muted">{s ? (s.current ? `${s.current}-day gym streak · best ${s.longest} days` : `Fresh start · best ${s.longest} days`) : "Your streaks and milestones"}</span>
        </span>
        <ChevronRight aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
      </Link>
    </section>
  );
}
