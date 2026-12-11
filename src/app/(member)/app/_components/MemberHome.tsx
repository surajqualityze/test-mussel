"use client";

import { useMemo } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useClosedDays, useGym, useGymClock, useMyMembership, useMyStreaks, useMyVisits, type Query } from "@/features/member/data";
import { calendarDays, firstName, formatDay, greeting, monthDates, weekDates, type CalendarDay } from "@/features/member/home-model";
import { addDays } from "@/lib/iso-date";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { BlockSkeleton } from "./home/BlockState";
import { Consistency } from "./home/Consistency";
import { TodayPanel } from "./home/TodayPanel";
import { WorkoutHero } from "./home/WorkoutHero";

/** How far back Home looks for the last visit (and so for this week and month). */
const LOOKBACK_DAYS = 60;

/**
 * Member Home (MEMBER-APPLICATION §4, F4.2.1, C-62). In order, it answers: am I active? have I
 * checked in today? what is my workout? how consistent have I been? Each block loads on its own.
 * The shell's gate has already checked that this is an active member (inactive members never get
 * here, AU-3). `photo` is the workout hero's backdrop, rendered on the server by the page (C-63).
 */
export function MemberHome({ photo }: { photo: React.ReactNode }) {
  const gate = useGate();
  const clock = useGymClock();
  if (!gate || !gate.session.memberId) return null;
  const { gymId, memberId, fullName, email } = gate.session;
  return clock ? <HomeBlocks gymId={gymId} memberId={memberId} name={fullName ?? email} today={clock.today} clock={clock} photo={photo} /> : <HomeSkeleton />;
}

function HomeBlocks({
  gymId,
  memberId,
  name,
  today,
  clock,
  photo,
}: {
  gymId: GymId;
  memberId: MemberId;
  name: string;
  today: IsoDate;
  clock: NonNullable<ReturnType<typeof useGymClock>>;
  photo: React.ReactNode;
}) {
  const week = useMemo(() => weekDates(today), [today]);
  const month = useMemo(() => monthDates(today), [today]);
  const calendar = useMemo(() => [...new Set([...week, ...month])].sort() as IsoDate[], [week, month]);
  const from = [calendar[0]!, addDays(today, -LOOKBACK_DAYS)].sort()[0]!;

  const gym = useGym(gymId);
  const membership = useMyMembership(gymId, memberId, today);
  const visits = useMyVisits(gymId, memberId, from, today);
  const streaks = useMyStreaks(gymId, memberId);
  const closed = useClosedDays(gymId, calendar);

  const timeZone = gym.status === "ready" ? gym.data.timezone : null;
  const grid = (dates: IsoDate[]): Query<CalendarDay[]> => combine(visits, closed, (sessions, closedDays) => calendarDays(dates, today, sessions, closedDays));
  const closedToday = closed.status === "ready" ? (closed.data.get(today) ?? null) : null;

  return (
    <div className="space-y-6 pt-2 pb-4">
      <header className="space-y-1 px-1 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500">
        <p className="text-app-body-sm text-fg-muted">{formatDay(today, { weekday: "long", day: "numeric", month: "long" })}</p>
        {timeZone ? (
          <h1 className="text-app-title">
            {greeting(clock.now, timeZone)}, {firstName(name)}
          </h1>
        ) : (
          <h1 className="text-app-title">Hi, {firstName(name)}</h1>
        )}
      </header>

      <Reveal step={1}>
        {timeZone ? (
          <TodayPanel membership={membership} visits={visits} closedToday={closedToday} clock={clock} timeZone={timeZone} />
        ) : (
          <div className="rounded-[1.25rem] bg-surface p-5">
            <BlockSkeleton lines={3} />
          </div>
        )}
      </Reveal>

      <Reveal step={2}>
        <WorkoutHero gymId={gymId} memberId={memberId} today={today} photo={photo} />
      </Reveal>

      <Reveal step={3}>
        <Consistency streaks={streaks} week={grid(week)} month={grid(month)} monthLabel={`${formatDay(today, { month: "long" })} so far`} />
      </Reveal>
    </div>
  );
}

/** Blocks settle in one after another; reduced motion shows them at once (AC-APP-05). */
function Reveal({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <div
      style={{ animationDelay: `${step * 70}ms` }}
      className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:[animation-fill-mode:backwards]"
    >
      {children}
    </div>
  );
}

/** Two reads one block needs: loading until both arrive; the first failure is the block's error. */
function combine<A, B, T>(a: Query<A>, b: Query<B>, join: (a: A, b: B) => T): Query<T> {
  if (a.status === "error") return a;
  if (b.status === "error") return b;
  if (a.status === "loading" || b.status === "loading") return { status: "loading" };
  return { status: "ready", data: join(a.data, b.data) };
}

function HomeSkeleton() {
  return (
    <div className="space-y-6 pt-2" role="status" aria-label="Loading your home screen">
      <BlockSkeleton className="px-1" />
      <div className="rounded-[1.25rem] bg-surface p-5">
        <BlockSkeleton lines={3} />
      </div>
      <div className="h-60 rounded-[1.25rem] bg-surface" />
    </div>
  );
}

