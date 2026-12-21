"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useGymClock } from "@/features/member/data";
import { formatDay } from "@/features/member/home-model";
import { choosePlan, saveSchedule, useCurrentWorkout, useWorkoutOverview, type WorkoutOverview } from "@/features/workout/data";
import { isWeekdaySchedule, minutesLabel, orderedDays } from "@/features/workout/model";
import { addDays, isoWeekday, isoWeekStart } from "@/lib/iso-date";
import type { GymId, IsoDate, IsoInstant, MemberId } from "@/types/primitives";
import type { TrainingWeek } from "@/services/contracts/workouts";
import { BlockError, BlockSkeleton } from "../home/BlockState";
import { AccountIcon, MemberPhoto, roundButton } from "../AccountUI";
import { ResumeBanner } from "./ResumeBanner";
import { Arrow, Icon, Overlay, panel, pill, primary } from "./TrainingUI";
import { NoPlan, TodayHero } from "./TodayHero";

const days = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const title = "text-xl font-semibold";
const action = pill + " grid min-h-[52px] flex-1 place-items-center px-2 text-center";

export function WorkoutScreen({ editing = false }: { editing?: boolean }) {
  const gate = useGate();
  const clock = useGymClock();
  if (!gate?.session.memberId) return null;
  const { gymId, memberId } = gate.session;
  return <div className="mx-auto flex max-w-[433px] flex-col gap-4 px-5 pt-[max(62px,env(safe-area-inset-top))] pb-24">
    <MemberPhoto name="workout" />
    {editing ? <header className="mb-4 flex items-center gap-3">
      <Link href="/app/workout" className={roundButton} aria-label="Back to Workouts"><AccountIcon name="back" /></Link>
      <h1 className="text-lg font-semibold">Edit My Schedule</h1>
    </header> : <header className="mb-4 flex items-center justify-between">
      <div><p className="text-glass-overline text-fg-muted uppercase">Your training planner</p><h1 className="text-glass-title font-semibold">Workouts</h1></div>
      <Link className={roundButton} href="/app/notifications" aria-label="Notifications"><AccountIcon name="bell" /></Link>
    </header>}
    {clock ? <WorkoutBlocks gymId={gymId} memberId={memberId} today={clock.today} now={clock.now} editing={editing} /> : <BlockSkeleton lines={5} />}
  </div>;
}

function WorkoutBlocks({ gymId, memberId, today, now, editing }: { gymId: GymId; memberId: MemberId; today: IsoDate; now: IsoInstant; editing: boolean }) {
  const overview = useWorkoutOverview(gymId, memberId, today);
  const current = useCurrentWorkout(gymId, memberId);
  if (overview.status === "loading") return <BlockSkeleton lines={5} />;
  if (overview.status === "error") return <BlockError what="your workout plan" onRetry={overview.retry} />;
  return <>
    {!editing && current.status === "ready" && current.data && <ResumeBanner workout={current.data} overview={overview.data} now={now} />}
    {overview.data ? <Planner key={overview.data.plan.id} overview={overview.data} today={today} gymId={gymId} editing={editing} /> : <NoPlan />}
    {!editing && <Link className={panel} href="/app/history">Workout history</Link>}
  </>;
}

// Until the member saves specific weekdays, project the rotation assuming one completed session per day.
function projectWeek(overview: WorkoutOverview, index: number) {
  if (overview.week) return overview.week;
  const plan = orderedDays(overview.plan);
  const current = overview.today;
  const offset = current?.kind === "day" ? plan.findIndex(d => d.id === current.day.id) : 0;
  return days.map((_, i) => i === 0 && overview.monday ? overview.monday : isWeekdaySchedule(overview.plan)
    ? plan.find(d => d.weekday === i + 1)?.id ?? null
    : plan[(offset + i - index + 7 * plan.length) % plan.length]?.id ?? null);
}

function Planner({ overview, today, gymId, editing }: { overview: WorkoutOverview; today: IsoDate; gymId: GymId; editing: boolean }) {
  const router = useRouter();
  const index = isoWeekday(today) - 1;
  const start = isoWeekStart(today);
  const { plan, templates } = overview;
  const owner = useGate()?.session.userId;
  const [draft, setDraft] = useState(() => projectWeek(overview, index));
  const week = editing ? draft : projectWeek(overview, index);
  const [picker, pick] = useState<number | null>(null);
  const [plans, showPlans] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const count = week.filter(Boolean).length;
  const summary = count + " training days · " + (7-count) + " rest days";
  const options = orderedDays(plan);
  const details = (id: TrainingWeek[number]) => {
    const day = options.find(d => d.id === id);
    const template = day && templates.get(day.templateId);
    return <span className="min-w-0 flex-1 text-left">
      <span className="block font-medium">{day?.label ?? "Rest day"}</span>
      <span className="mt-0.5 block text-[13px] text-fg-muted">{template ? [template.exercises.length + " exercises", minutesLabel(template.estMinutes)].filter(Boolean).join(" · ") : "Recovery · you can still train if you want"}</span>
    </span>;
  };
  async function save(value: TrainingWeek | null) {
    setBusy(true);
    const result = await saveSchedule(gymId, value);
    if (result.ok) router.replace("/app/workout");
    else { setBusy(false); setError(result.message); }
  }
  return <>
    {editing ? <>
      <h2 className={title}>{plan.name}</h2><p className="text-glass-body text-fg-muted">{summary}</p>
      <p className="text-glass-body">Tap any day to choose its workout or make it a rest day. Any workout can go on any day. Review the whole week, then save.</p>
    </> : <>
      <h2 className={title}>My Training Plan</h2>
      <div className={panel + " space-y-3 p-5"}>
        <div className="flex items-center justify-between gap-2"><h3 className="text-lg font-semibold">{plan.name}</h3><span className="rounded-full bg-fg px-2.5 py-1 text-xs text-bg">Selected</span></div>
        <p className="text-glass-body">{overview.week || isWeekdaySchedule(plan) ? summary : "Days rotate as you complete workouts"}</p>
        <p className="text-[13px] text-fg-muted">Gym · {options.map(d => d.label).join(" · ")}</p>
        <div className="flex gap-2"><button className={action} onClick={() => showPlans(true)}>{overview.plans.length > 1 ? "Change Plan" : "View Plan"}</button><Link className={action} href="/app/schedule">Edit My Schedule</Link></div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between"><h2 className={title}>My Weekly Schedule</h2><Link href="/app/schedule" className="grid min-h-11 place-items-center text-glass-body underline">Edit My Schedule</Link></div>
      <p className="text-glass-body text-fg-muted">{formatDay(start,{weekday:"short",day:"numeric"})} – {formatDay(addDays(start,6),{weekday:"short",day:"numeric",month:"short"})}. Tap any day to see its workout. {overview.week || isWeekdaySchedule(plan) ? "You can train anything, any day." : "Preview assumes you train daily."}</p>
    </>}
    <ol className="space-y-2.5">{week.map((id,i) => {
      const row = panel + " flex min-h-[66px] w-full items-center gap-3.5 px-3 py-2.5";
      const body = <><span className={"grid size-10 shrink-0 place-items-center rounded-xl border border-border text-glass-body " + (index === i ? "bg-fg text-bg" : "bg-surface")}>{days[i]!.slice(0,3)}</span>
        {details(id)}{index === i ? <span className="rounded-full bg-fg px-2.5 py-1 text-xs text-bg">Today</span> : <AccountIcon name="chevron" size={16} />}</>;
      return <li key={i}>{editing ? <button className={row} onClick={() => pick(i)}>{body}</button> :
        <Link className={row} href={id ? "/app/workout/day/" + id : "/app/library"}>{body}</Link>}</li>;
    })}</ol>
    {editing ? <>
      {(overview.week || overview.monday) && <button className={pill} disabled={busy} onClick={() => save(null)}>Restore gym schedule</button>}
      <div className="sticky bottom-[calc(7rem+env(safe-area-inset-bottom))] z-10 rounded-[36px] border border-border bg-surface-glass p-2 backdrop-blur-[28px]">
        {error && <p role="alert" className="p-2">{error}</p>}
        <button disabled={busy} className={primary + " w-full"} onClick={() => save(week)}>{busy ? "Saving…" : "Save Schedule"}<Arrow /></button>
      </div>
    </> : <>
      <TodayHero overview={overview} />
      <section aria-label={plan.name} className={panel + " space-y-2"}>
        <h2 className={title}>{plan.name}</h2>
        <p className="text-glass-body text-fg-muted">{plan.assignedBy === owner ? "My plan" : "Assigned by your gym"} · since {formatDay(plan.startsOn, { day:"numeric", month:"short" })}</p>
        {options.map(d => <Link className="flex min-h-14 items-center gap-3" aria-current={overview.today?.kind === "day" && overview.today.day.id === d.id ? "step" : undefined} key={d.id} href={"/app/workout/day/" + d.id}>{details(d.id)}<AccountIcon name="chevron" /></Link>)}
      </section>
      <Link className={action} href="/app/library">Exercise library</Link>
    </>}
    {picker !== null && <Overlay glass title={days[picker]!} close={() => pick(null)}>
      <p>Now · {options.find(d => d.id === week[picker])?.label ?? "Rest day"}</p>
      <p className="text-glass-overline uppercase">Gym workouts</p>
      {[...options.map(d => d.id), null].map(id => <button key={id ?? "rest"} className={panel + " flex items-center gap-3"} onClick={() => {
        setDraft(week.map((value,i) => i === picker ? id : value));
        pick(null);
      }}><Icon name="dumbbell" />{details(id)}</button>)}
    </Overlay>}
    {plans && <Overlay glass title="Training plans" close={() => showPlans(false)}>
      <p>Choose a plan to see its suggested week. Your history and records stay.</p>
      {error && <p role="alert">{error}</p>}
      {overview.plans.map(option => <button type="button" key={option.id} className={panel+" text-left"} disabled={busy} onClick={async () => {
        if (option.isActive) { router.push("/app/schedule"); return; }
        setBusy(true);
        const result = await choosePlan(gymId, option.id);
        setBusy(false);
        if (result.ok) showPlans(false);
        else setError(result.message);
      }}>
        <span className="text-lg font-semibold">{option.name}</span>{option.isActive && " · Current"}
        <span className="mt-2 block text-glass-body">{option.days.map(d => d.label).join(", ")}</span>
      </button>)}
    </Overlay>}
  </>;
}
