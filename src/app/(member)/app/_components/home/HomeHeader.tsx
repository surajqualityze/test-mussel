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
  return (
    <div className="flex items-center justify-between gap-3">
      <Link
        href="/app/profile"
        aria-label={`Profile: ${name}`}
        className="grid size-[46px] shrink-0 place-items-center rounded-full border border-border-strong bg-glass-float text-glass-label backdrop-blur-[6px] transition-colors hover:bg-surface-glass"
      >
        <span aria-hidden>{initials(name)}</span>
      </Link>
      <div className="flex min-w-0 items-center gap-2">
        <StreakCapsule streaks={streaks} />
        <Link
          href="/app/notifications"
          aria-label="Notifications"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface backdrop-blur-[6px] transition-colors hover:bg-surface-raised"
        >
          <Bell aria-hidden className="size-5" strokeWidth={1.75} />
        </Link>
      </div>
    </div>
  );
}

/**
 * Figma Streak capsule (64:4208), Collapsed: the gym streak (SA-1, `member_streaks`). At 0 it reads
 * "Fresh start" (the Zero variant). While loading it is an empty pill; on failure it shows no
 * number rather than a wrong zero (STREAKS §9).
 */
function StreakCapsule({ streaks }: { streaks: Query<Streaks> }) {
  const days = streaks.status === "ready" ? streaks.data.gym.current : null;
  const label = days === null ? "Streaks and milestones" : days === 0 ? "Gym streak: fresh start. Streaks and milestones" : `${days} day gym streak. Streaks and milestones`;
  return (
    <Link
      href="/app/streaks"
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
          <span className="text-[1.0625rem] leading-[1.5] font-medium">{days}</span>
          <span className="text-glass-body text-fg-muted">day streak</span>
        </span>
      )}
    </Link>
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
