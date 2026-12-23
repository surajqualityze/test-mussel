import { useState } from "react";
import { belts } from "@/types/domain/belts";
import { AccountIcon } from "../AccountUI";
import Link from "next/link";
import { Bell, Flame } from "lucide-react";
import type { Query } from "@/features/member/data";
import { firstName, formatDay, formatTime, type TodayVisit } from "@/features/member/home-model";
import type { Streaks } from "@/types/domain/progress";
import type { IsoDate } from "@/types/primitives";

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

/** Home's top row (Figma 142:5645): avatar → profile, streak capsule → streaks, bell → notifications. */
export function HomeTopRow({ name, streaks }: { name: string; streaks: Query<Streaks> }) {
  const [expanded, setExpanded] = useState(false);
  const days = streaks.status === "ready" ? streaks.data.gym.current : 0;
  const next = belts.find(b => b.days > days);
  const current = belts.filter(b => b.days <= days).at(-1);
  return (
    <div>
    <div className="flex items-center justify-between gap-3">
      <Link
        href="/app/profile"
        className="grid size-[46px] shrink-0 place-items-center rounded-full border border-border-strong bg-glass-float text-glass-label backdrop-blur-[6px] transition-colors hover:bg-surface-glass"
      >
        <span className="sr-only">Profile: {name}</span>
        <span aria-hidden>{initials(name)}</span>
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        <StreakCapsule streaks={streaks} expanded={expanded} toggle={() => setExpanded(!expanded)} />
        <Link
          href="/app/notifications"
          aria-label="Notifications"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface backdrop-blur-[6px] transition-colors hover:bg-surface-raised"
        >
          <Bell aria-hidden className="size-5" strokeWidth={1.75} />
        </Link>
      </div>
    </div>
    {expanded && <Link href="/app/streaks" className="mt-2 flex items-center gap-3 rounded-[20px] border border-border-strong bg-surface-glass p-3.5 backdrop-blur-[20px]">
      <span className="grid size-[52px] shrink-0 place-items-center rounded-full bg-streak-tint text-streak"><Flame aria-hidden /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 text-glass-body">
        <span>{days}-day gym streak</span>
        <span className="text-glass-body-sm text-fg-muted">{current && current.name + " · "}{next ? next.name + " in " + (next.days - days) + " days" : "All milestones reached"}</span>
        <span className="h-1.5 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-fg" style={{width:(next ? 100 * days / next.days : 100) + "%"}} /></span>
      </span>
      <AccountIcon name="chevron" />
    </Link>}
    </div>
  );
}

/**
 * Figma Streak capsule (64:4208), Collapsed: the gym streak (SA-1, `member_streaks`). At 0 it reads
 * "Fresh start" (the Zero variant). While loading it is an empty pill; on failure it shows no
 * number rather than a wrong zero (STREAKS §9).
 */
function StreakCapsule({ streaks, expanded, toggle }: { streaks: Query<Streaks>; expanded: boolean; toggle: () => void }) {
  const days = streaks.status === "ready" ? streaks.data.gym.current : null;
  const label = days === null ? "Streaks and milestones" : days === 0 ? "Gym streak: fresh start. Streaks and milestones" : `${days} day streak at the gym. Streaks and milestones`;
  return (
    <button type="button" aria-expanded={expanded} onClick={toggle} onKeyDown={e => { if (expanded && e.key === "Escape") toggle(); }} disabled={days === null}
      aria-label={label}
      aria-busy={streaks.status === "loading" || undefined}
      className="flex h-11 min-w-0 items-center gap-2.5 rounded-full border border-border-strong bg-surface-glass py-2 ps-2.5 pe-4 shadow-glass-strong backdrop-blur-[12px] transition-colors hover:bg-glass-prominent"
    >
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-streak-tint text-streak">
        <Flame className="size-4" strokeWidth={1.75} />
      </span>
      {days === null ? (
        <span aria-hidden className={streaks.status === "loading" ? "h-3 w-20 rounded-full bg-surface-raised motion-safe:animate-pulse" : "text-glass-body text-fg-muted"}>
          {streaks.status === "error" ? "Streaks" : null}
        </span>
      ) : days === 0 ? (
        <span aria-hidden className="truncate text-glass-body text-fg-muted">
          Fresh start
        </span>
      ) : (
        <span aria-hidden className="flex min-w-0 items-baseline gap-2.5 whitespace-nowrap">
          <span className="text-[1.0625rem] leading-[1.5] font-medium">{days}</span>{" "}
          <span className="text-glass-body text-fg-muted">day streak</span>
        </span>
      )}
    </button>
  );
}

/** The greeting (Figma 142:5653): date, "Good evening, Sara", and the live-visit pill while inside. */
export function HomeGreeting({ name, today, hello, visit, timeZone }: { name: string; today: IsoDate; hello: string | null; visit: TodayVisit | null; timeZone: string | null }) {
  return (
    <header className="space-y-1.5">
      <p className="text-glass-overline text-fg-overline uppercase">{formatDay(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className="text-glass-title text-balance">
        {hello ?? "Hi"}, <span className="font-semibold">{firstName(name)}</span>
      </h1>
      {visit?.kind === "inside" && timeZone && (
        <p className="!mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-[7px] text-glass-caption text-fg-muted backdrop-blur-[6px]">
          <span aria-hidden className="size-[7px] rounded-full bg-live shadow-live" />
          In the gym · since <time dateTime={visit.checkInAt}>{formatTime(visit.checkInAt, timeZone)}</time>
        </p>
      )}
    </header>
  );
}
