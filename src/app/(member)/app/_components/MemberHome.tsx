"use client";

import { useEffect, useMemo } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useClosedDays, useGym, useGymClock, useMyMembership, useMyStreaks, useMyVisits, useMyWorkouts, type GymClock, type Query } from "@/features/member/data";
import { calendarDays, formatDay, greeting, monthDates, todayVisit, weekDates, type CalendarDay, type TodayVisit } from "@/features/member/home-model";
import { HOME_WEEKS, weekSummary } from "@/features/member/home-stats";
import { useWorkoutOverview } from "@/features/workout/data";
import { addDays, isoWeekStart } from "@/lib/iso-date";
import type { GymId, IsoDate, MemberId } from "@/types/primitives";
import { useOnDemand } from "@/lib/use-on-demand";
import { AtAGlance } from "./home/AtAGlance";
import { BlockError, BlockSkeleton } from "./home/BlockState";
import { both, map } from "./home/glass";
import { HomeGreeting, HomeTopRow } from "./home/HomeHeader";
import { TodayCard } from "./home/TodayCard";

/** How far back Home looks for the last visit (and so for this week and month). */
const LOOKBACK_DAYS = 60;
// Home below the first screen loads just after it (C-63, F5): its sections and icons stay out of
// the member app's first JavaScript. A failed download shows "Try again", never a crash.
const loadBelowFold = () => import("./home/HomeBelowFold").then((m) => m.HomeBelowFold);

/**
 * Member Home (F5, Figma 23:519 and its full scroll 142:5641). In order it answers: who and where
 * am I (greeting, streak, live visit), what should I train today, how is this week going, and how
 * have I been doing lately. Each card loads on its own and offers a retry if its read fails. The
 * shell's gate has already checked that this is an active member (AU-3). `backdrop` is the photo,
 * rendered on the server by the page (C-63).
 */
export function MemberHome({ backdrop }: { backdrop: React.ReactNode }) {
  const gate = useGate();
  const clock = useGymClock();
  if (!gate || !gate.session.memberId) return null;
  const { gymId, memberId, fullName, email } = gate.session;
  return (
    <>
      {backdrop}
      {clock ? <HomeBlocks gymId={gymId} memberId={memberId} name={fullName ?? email} clock={clock} /> : <HomeSkeleton />}
    </>
  );
}

function HomeBlocks({ gymId, memberId, name, clock }: { gymId: GymId; memberId: MemberId; name: string; clock: GymClock }) {
  const today = clock.today;
  const month = useMemo(() => monthDates(today), [today]);
  const calendar = useMemo(() => [...new Set([...weekDates(today), ...month])].sort() as IsoDate[], [today, month]);
  const from = [calendar[0]!, addDays(today, -LOOKBACK_DAYS)].sort()[0]!;

  const gym = useGym(gymId);
  const membership = useMyMembership(gymId, memberId, today);
  const visits = useMyVisits(gymId, memberId, from, today);
  const streaks = useMyStreaks(gymId, memberId);
  const closed = useClosedDays(gymId, calendar);
  const workouts = useMyWorkouts(gymId, memberId, addDays(isoWeekStart(today), -7 * (HOME_WEEKS - 1)));
  const overview = useWorkoutOverview(gymId, memberId, today);

  const timeZone = gym.status === "ready" ? gym.data.timezone : null;
  const visit: Query<TodayVisit> = map(visits, (sessions) => todayVisit(sessions, today, clock.now));
  const monthDays: Query<CalendarDay[]> = map(both(visits, closed), ([sessions, closedDays]) => calendarDays(month, today, sessions, closedDays));
  const target = map(streaks, (s) => s.weeklyGoal.target);
  const week = map(both(workouts, target), ([w, t]) => weekSummary(w, today, t));
  const monthName = formatDay(today, { month: "long" });
  const [below, loadBelow] = useOnDemand(loadBelowFold);
  useEffect(loadBelow, [loadBelow]);

  return (
    <div className="mx-auto max-w-280 px-4 md:px-6 lg:px-8">
      <div className="flex min-h-[calc(100svh-7.75rem)] flex-col pt-[calc(env(safe-area-inset-top)+0.75rem)] md:grid md:grid-cols-[minmax(0,1fr)_22rem] md:grid-rows-[auto_1fr] md:gap-x-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-x-12">
        <div className="md:col-span-2">
          <HomeTopRow name={name} streaks={streaks} />
        </div>
        <div className="mt-7 md:mt-0 md:self-end md:pb-2">
          <HomeGreeting name={name} today={today} hello={timeZone ? greeting(clock.now, timeZone) : null} visit={visit.status === "ready" ? visit.data : null} timeZone={timeZone} />
        </div>
        <div className="mt-auto space-y-3 pt-12 md:mt-0 md:self-end">
          <TodayCard overview={overview} />
          <AtAGlance week={week} month={monthDays} membership={membership} monthName={monthName} today={today} />
        </div>
      </div>

      {below.status === "ready" ? (
        <below.value today={today} monthName={monthName} week={week} workouts={workouts} target={target} visit={visit} month={monthDays} streaks={streaks} overview={overview} />
      ) : below.status === "error" ? (
        <div className="mt-[5.25rem] rounded-[24px] border border-border-strong bg-surface-glass p-5">
          <BlockError what="the rest of Home" onRetry={loadBelow} />
        </div>
      ) : (
        <div role="status" aria-label="Loading more of Home" className="mt-[5.25rem] h-64 rounded-[24px] bg-surface" />
      )}
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div role="status" aria-label="Loading your home screen" className="mx-auto flex min-h-[calc(100svh-7.75rem)] max-w-280 flex-col px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-6 lg:px-8">
      <div className="flex justify-between">
        <div className="size-[46px] rounded-full bg-surface" />
        <div className="h-11 w-44 rounded-full bg-surface" />
      </div>
      <BlockSkeleton className="mt-8 max-w-80" />
      <div className="mt-auto h-64 rounded-[32px] bg-surface md:ms-auto md:w-[22rem] lg:w-[26rem]" />
    </div>
  );
}
