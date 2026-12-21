import Link from "next/link";
import type { MyMembership, Query } from "@/features/member/data";
import { membershipSummary, visitCount, type CalendarDay } from "@/features/member/home-model";
import { termUsed, type WeekSummary } from "@/features/member/home-stats";
import { cn } from "@/lib/utils";
import type { IsoDate } from "@/types/primitives";
import { Loaded, Ring } from "./glass";

const card =
  "flex min-w-0 flex-1 flex-col gap-2.5 rounded-[24px] border border-border-strong bg-surface-glass p-3.5 shadow-glass backdrop-blur-[10px] transition-colors hover:bg-glass-prominent";

function Value({ value, caption }: { value: string; caption: React.ReactNode }) {
  return (
    <span className="block min-w-0">
      <span className="block text-glass-stat [overflow-wrap:anywhere] max-[375px]:text-base max-[375px]:font-semibold">{value}</span>
      <span className="block text-glass-caption text-fg-muted">{caption}</span>
    </span>
  );
}

/**
 * At a glance (Figma 142:5675): this week's workouts against the target, this month's visits and
 * the membership's days left. Each opens its full screen. Figures come from the same reads as the
 * sections below, so they always agree.
 */
export function AtAGlance({ week, month, membership, monthName, today }: { week: Query<WeekSummary>; month: Query<CalendarDay[]>; membership: Query<MyMembership>; monthName: string; today: IsoDate }) {
  return (
    <ul aria-label="At a glance" className="flex gap-2.5">
      <li className="flex min-w-0 flex-1">
        <Link href="/app/insights" className={card}>
          <Loaded query={week} what="this week">
            {(w) => (
              <>
                <Ring value={w.count} of={w.target} size={36} stroke={4} />
                <Value value={`${w.count} of ${w.target}`} caption={<>workouts<br />this week</>} />
              </>
            )}
          </Loaded>
        </Link>
      </li>
      <li className="flex min-w-0 flex-1">
        <Link href="/app/attendance" className={card}>
          <Loaded query={month} what="your visits">
            {(days) => (
              <>
                <VisitMeter days={days.filter((d) => !d.isFuture).slice(-8)} />
                <Value value={String(visitCount(days))} caption={<>visits in<br />{monthName}</>} />
              </>
            )}
          </Loaded>
        </Link>
      </li>
      <li className="flex min-w-0 flex-1">
        <Link href="/app/membership" className={card}>
          <Loaded query={membership} what="your membership">
            {({ validity, memberships }) => {
              const used = termUsed(validity, memberships, today);
              const summary = membershipSummary(validity, memberships);
              return (
                <>
                  <span aria-hidden className="flex h-9 items-center">
                    <span className="h-1.5 w-full overflow-hidden rounded-[3px] bg-track">
                      <span className="block h-full rounded-[3px] bg-fg" style={{ width: `${Math.round((used ?? 0) * 100)}%` }} />
                    </span>
                  </span>
                  {validity.status === "active" ? (
                    <Value value={String(Math.max(0, validity.daysLeft))} caption={<>{validity.daysLeft === 1 ? "day left" : "days left"}<br />on {validity.planName}</>} />
                  ) : (
                    <Value value={summary.label} caption={summary.plan ?? "membership"} />
                  )}
                </>
              );
            }}
          </Loaded>
        </Link>
      </li>
    </ul>
  );
}

/** The month's last 8 days so far (Figma "Visits 1–8 Dec"): a bar per visit, a dot otherwise, today in green. */
function VisitMeter({ days }: { days: CalendarDay[] }) {
  return (
    <span aria-hidden className="flex h-9 items-end gap-[3px]">
      {days.map((d) => (
        <span
          key={d.date}
          className={cn("w-1.5 rounded-[3px]", d.visited ? (d.isToday ? "h-[22px] bg-live" : "h-4 bg-fg") : d.isToday ? "h-1.5 bg-live" : "h-1.5 bg-track")}
        />
      ))}
    </span>
  );
}
