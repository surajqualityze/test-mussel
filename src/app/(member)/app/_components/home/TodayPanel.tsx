"use client";

import { cn } from "@/lib/utils";
import { formatMinutes, formatTime, membershipSummary, relativeDay, todayVisit, type Tone } from "@/features/member/home-model";
import type { GymClock, MyMembership, Query } from "@/features/member/data";
import type { AttendanceSession } from "@/types/domain/attendance";
import { BlockError, BlockSkeleton } from "./BlockState";

const pill: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  neutral: "bg-surface-raised text-fg-muted",
};

/**
 * "Am I active? Have I checked in?" (MEMBER-APPLICATION §4): the membership status strip and the
 * live attendance line, in one panel so both answers are read at a glance.
 */
export function TodayPanel({
  membership,
  visits,
  closedToday,
  clock,
  timeZone,
}: {
  membership: Query<MyMembership>;
  visits: Query<AttendanceSession[]>;
  closedToday: boolean | null;
  clock: GymClock;
  timeZone: string;
}) {
  return (
    <section aria-label="Today" className="divide-y divide-border rounded-[1.25rem] bg-surface">
      <div className="p-5">
        <h2 className="sr-only">Membership</h2>
        {membership.status === "loading" ? (
          <BlockSkeleton />
        ) : membership.status === "error" ? (
          <BlockError what="your membership" onRetry={membership.retry} />
        ) : (
          <MembershipLine {...membership.data} />
        )}
      </div>
      <div className="p-5">
        <h2 className="sr-only">Attendance today</h2>
        {visits.status === "loading" ? (
          <BlockSkeleton />
        ) : visits.status === "error" ? (
          <BlockError what="your visits" onRetry={visits.retry} />
        ) : (
          <AttendanceLine sessions={visits.data} closedToday={closedToday} clock={clock} timeZone={timeZone} />
        )}
      </div>
    </section>
  );
}

function MembershipLine({ validity, memberships }: MyMembership) {
  const s = membershipSummary(validity, memberships);
  return (
    <div className="space-y-1.5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-app-heading">{s.plan ?? "Membership"}</p>
        <span className={cn("inline-flex h-7 shrink-0 items-center rounded-full px-3 text-app-caption", pill[s.tone])}>{s.label}</span>
      </div>
      <p className="text-app-body-sm text-fg-muted">{s.detail}</p>
      {s.action && <p className={cn("pt-1 text-app-body-sm", s.tone === "warning" ? "text-warning" : s.tone === "danger" ? "text-danger" : "text-fg-muted")}>{s.action}</p>}
    </div>
  );
}

function AttendanceLine({ sessions, closedToday, clock, timeZone }: { sessions: AttendanceSession[]; closedToday: boolean | null; clock: GymClock; timeZone: string }) {
  const visit = todayVisit(sessions, clock.today, clock.now);
  if (visit.kind === "inside") {
    return (
      <div className="flex items-start gap-3">
        <span aria-hidden className="relative mt-2 grid size-2.5 place-items-center">
          <span className="absolute size-2.5 rounded-full bg-accent motion-safe:animate-ping motion-safe:opacity-60" />
          <span className="size-2.5 rounded-full bg-accent" />
        </span>
        <div>
          <p className="text-app-body">
            Checked in at <time dateTime={visit.checkInAt}>{formatTime(visit.checkInAt, timeZone)}</time>
          </p>
          <p className="text-app-body-sm text-fg-muted">You&apos;re inside · {formatMinutes(visit.minutes)} so far</p>
        </div>
      </div>
    );
  }
  if (visit.kind === "visited") {
    return (
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-2 size-2.5 rounded-full bg-accent" />
        <div>
          <p className="text-app-body">You trained today</p>
          <p className="text-app-body-sm text-fg-muted">
            <time dateTime={visit.checkInAt}>{formatTime(visit.checkInAt, timeZone)}</time>
            {visit.checkOutAt && (
              <>
                {" – "}
                <time dateTime={visit.checkOutAt}>{formatTime(visit.checkOutAt, timeZone)}</time>
              </>
            )}
            {visit.minutes !== null && ` · ${formatMinutes(visit.minutes)}`}
            {visit.autoClosed && " · checked out automatically at closing"}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden className="mt-2 size-2.5 rounded-full border border-border-strong" />
      <div>
        <p className="text-app-body">{closedToday ? "The gym is closed today" : "Not checked in yet today"}</p>
        <p className="text-app-body-sm text-fg-muted">{visit.lastVisit ? `Last visit ${relativeDay(visit.lastVisit, clock.today)}` : "No visits in the last few weeks"}</p>
      </div>
    </div>
  );
}
