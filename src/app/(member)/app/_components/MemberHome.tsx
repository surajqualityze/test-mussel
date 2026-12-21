"use client";

import dynamic from "next/dynamic";
import { useAwards } from "@/features/progress/data";
import Image from "next/image";
import { advanceOnboarding } from "@/features/auth/data";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useMe, useClosedDays, useGym, useGymClock, useMyMembership, useMyStreaks, useMyVisits, useMyWorkouts, type GymClock, type Query } from "@/features/member/data";
import { calendarDays, formatDay, greeting, monthDates, todayVisit, weekDates, type CalendarDay, type TodayVisit } from "@/features/member/home-model";
import { HOME_WEEKS, weekSummary } from "@/features/member/home-stats";
import { useCurrentWorkout, useWorkoutOverview } from "@/features/workout/data";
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

const ResumeBanner = dynamic(() => import("./workout/ResumeBanner").then(m => m.ResumeBanner));

function subscribeNetwork(refresh: () => void) {
  window.addEventListener("online",refresh);
  window.addEventListener("offline",refresh);
  return () => {
    window.removeEventListener("online",refresh);
    window.removeEventListener("offline",refresh);
  };
}

const AwardNotice = dynamic(() => import("./Streaks").then(m => m.AwardNotice));

function HomeBlocks({ gymId, memberId, name, clock }: { gymId: GymId; memberId: MemberId; name: string; clock: GymClock }) {
  const today = clock.today;
  const month = useMemo(() => monthDates(today), [today]);
  const calendar = useMemo(() => [...new Set([...weekDates(today), ...month])].sort() as IsoDate[], [today, month]);
  const from = [calendar[0]!, addDays(today, -LOOKBACK_DAYS)].sort()[0]!;

  const gym = useGym(gymId);
  const membership = useMyMembership(gymId, memberId, today);
  const visits = useMyVisits(gymId, memberId, from, today);
  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => true);
  const current = useCurrentWorkout(gymId,memberId);
  const awards = useAwards(gymId, memberId);
  const pending = awards.status === "ready" && awards.data.find(a => !a.acknowledged);
  const streaks = useMyStreaks(gymId, memberId);
  const closed = useClosedDays(gymId, calendar);
  const workouts = useMyWorkouts(gymId, memberId, addDays(isoWeekStart(today), -7 * (HOME_WEEKS - 1)));
  const overview = useWorkoutOverview(gymId, memberId, today);

  const timeZone = gym.status === "ready" ? gym.data.timezone : null;
  const visit: Query<TodayVisit> = map(visits, (sessions) => todayVisit(sessions, today, clock.now));
  const monthDays: Query<CalendarDay[]> = map(both(visits, closed), ([sessions, closedDays]) => calendarDays(month, today, sessions, closedDays));
  const onboarding = useGate()?.session.onboarding;
  const profile = useMe(gymId, onboarding === "skipped" || onboarding === "welcome");
  const details = profile.status === "ready" ? profile.data : null;
  const completed = details ? [details.photoPath, details.gender, details.dateOfBirth, details.phone, details.address,
    details.emergencyContact.name && details.emergencyContact.phone && details.emergencyContact.relationship].filter(Boolean).length : 0;
  const [problem, setProblem] = useState("");
  const target = map(streaks, (s) => s.weeklyGoal.target);
  const week = map(both(workouts, target), ([w, t]) => weekSummary(w, today, t));
  const monthName = formatDay(today, { month: "long" });
  const [below, loadBelow] = useOnDemand(loadBelowFold);
  useEffect(loadBelow, [loadBelow]);

  return (
    <div className="mx-auto max-w-280 px-4 md:px-6 lg:px-8">
      <div className="flex min-h-[calc(100svh-7.75rem)] flex-col pt-[max(58px,env(safe-area-inset-top))] md:grid md:grid-cols-[minmax(0,1fr)_22rem] md:grid-rows-[auto_1fr] md:gap-x-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-x-12">
        <div className="md:col-span-2">
          {pending && <AwardNotice key={pending.id} gym={gymId} member={memberId} award={pending} />}
          <HomeTopRow name={name} streaks={streaks} />
          <div role="status" hidden={online} className="mt-2 flex min-h-14 items-center gap-2.5 rounded-[20px] border border-border-strong bg-surface-glass px-3.5 py-1 text-glass-body-sm backdrop-blur-[20px]">
            <Image loading="eager" src="/images/member/account/offline.svg" width={16} height={16} alt="" />
            <p>You’re offline. Showing saved data. Check-in needs a connection. Reception can check you in by name.</p>
          </div>
        </div>
        <div className="mt-7 md:mt-0 md:self-end md:pb-2">
          <HomeGreeting name={name} today={today} hello={timeZone ? greeting(clock.now, timeZone) : null} visit={visit.status === "ready" ? visit.data : null} timeZone={timeZone} />
          {(onboarding === "skipped" || onboarding === "welcome") && (
            <button className="mt-12 flex min-h-[66px] w-full items-center gap-3 rounded-[20px] border border-border bg-surface px-3 py-2.5 text-start backdrop-blur-[12px]" onClick={async () => {
              const result = await advanceOnboarding(onboarding === "skipped" ? "resume" : "dismiss");
              if (!result.ok) setProblem(result.message);
            }}>
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface"><Image alt="" width={20} height={20} src={onboarding === "skipped" ? "/images/member/auth/incomplete.svg" : "/images/member/auth/welcome.svg"} /></span>
              <span className="flex-1 text-glass-label">
                {onboarding === "skipped" ? "Complete your profile" + (details ? " · " + Math.round(completed / 6 * 100) + "%" : "") : "Welcome, " + name.split(" ")[0]}
                <span className="mt-1 block text-glass-caption text-fg-muted">{onboarding === "skipped" ? "Add your emergency contact" : "Your QR pass is in the dock."}</span>
              </span>
              <Image alt="" width={18} height={18} src={onboarding === "skipped" ? "/images/member/auth/resume.svg" : "/images/member/auth/dismiss.svg"} />
            </button>
          )}
          {problem && <p role="alert">{problem}</p>}
        </div>
        <div className="mt-auto space-y-3 pt-12 md:mt-0 md:self-end">
          {current.status === "ready" && current.data ?
            <ResumeBanner workout={current.data} overview={overview.status === "ready" ? overview.data : null} now={clock.now} /> :
            <TodayCard overview={overview} />}
          <AtAGlance week={week} month={monthDays} membership={membership} monthName={monthName} today={today} />
        </div>
      </div>

      {onboarding && (
        <section className="mt-10 space-y-4">
          <h2 className="text-glass-section">Getting started</h2>
          <ul className="space-y-4 rounded-[24px] border border-border-strong bg-glass-float p-5 backdrop-blur-[24px]">
            {[
              { label: "Set your own password", done: true },
              { label: "Complete your profile", done: completed === 6 },
              { label: "Log your first workout", done: workouts.status === "ready" && workouts.data.length > 0 },
              { label: "Check in at the gym", done: visits.status === "ready" && visits.data.length > 0 },
            ].map(({ label, done }) => <li key={label} className="flex items-center gap-3">
              <span className={done ? "grid size-6 place-items-center rounded-full bg-accent" : "size-6 rounded-full border border-border-strong"}>
                {done && <Image alt="Completed" width={14} height={14} src="/images/member/auth/done.svg" />}
              </span>
              <span className={done ? "text-fg-subtle line-through" : "text-fg"}>{label}</span>
            </li>)}
          </ul>
        </section>
      )}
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
    <div role="status" aria-label="Loading your home screen" className="mx-auto flex min-h-[calc(100svh-7.75rem)] max-w-280 flex-col px-4 pt-[max(58px,env(safe-area-inset-top))] md:px-6 lg:px-8">
      <div className="flex justify-between">
        <div className="size-[46px] rounded-full bg-surface" />
        <div className="h-11 w-44 rounded-full bg-surface" />
      </div>
      <BlockSkeleton className="mt-8 max-w-80" />
      <div className="mt-auto h-64 rounded-[32px] bg-surface md:ms-auto md:w-[22rem] lg:w-[26rem]" />
    </div>
  );
}
