"use client";

import Link from "next/link";
import { useState } from "react";
import type { WorkoutSession } from "@/types/domain/workouts";
import { useGymClock } from "@/features/member/data";
import { totals, setLabel } from "@/features/workout/history";
import { AccountIcon, roundButton } from "../AccountUI";
import { Training, type TrainingData, panel, pill, primary, Arrow, Icon } from "./TrainingUI";

function Stats({ entries, summary = false }: { entries: WorkoutSession[]; summary?: boolean }) {
  const { minutes, volume, exercises, sets } = totals(entries);
  const values = summary ? [["Duration", minutes + " min"], ["Exercises", exercises], ["Sets", sets], ["Volume", volume + " kg"]]
    : [["workouts", entries.length], ["training", Math.floor(minutes / 60) + "h " + minutes % 60 + "m"], ["kg volume", volume.toLocaleString("en-IN")]];
  return <dl className={"grid gap-2 " + (summary ? "grid-cols-2" : "grid-cols-3")}>
    {values.map(([label,value]) => <div key={label} className={panel + " flex min-w-0 " + (summary ? "flex-col" : "flex-col-reverse px-2")}>
      <dt className="text-xs text-fg-muted">{label}</dt><dd className="text-[clamp(16px,5vw,24px)] font-semibold wrap-anywhere">{value}</dd>
    </div>)}
  </dl>;
}

function title(data: TrainingData, entry: WorkoutSession) {
  return data.templates.find(t => t.id === entry.templateId)?.name ?? "Free workout";
}

export function Summary({ data, entry, back }: { data: TrainingData; entry: WorkoutSession; back?: () => void }) {
  return <>
    <div className="mt-6 self-center rounded-full border-2 bg-surface-glass p-6 backdrop-blur-xl"><Icon name="complete" size={44} /></div>
    <h1 className="text-center text-glass-title">Workout <strong>{entry.status === "completed" ? "complete" : "abandoned"}</strong></h1>
    <p className="text-center text-glass-body">{title(data, entry)} · {entry.gymDate}</p>
    <Stats entries={[entry]} summary />
    {entry.notes && <p className={panel + " wrap-anywhere"}>{entry.notes}</p>}
    {entry.exercises.filter(log => log.sets.some(s => s.completedAt)).map(log =>
      <div className={panel} key={log.id}>
        <h2 className="font-semibold">{data.catalogue.find(e => e.id === log.exerciseId)?.name ?? "Exercise"}</h2>
        {log.sets.filter(s => s.completedAt).map(s => <p key={s.id} className="flex justify-between text-glass-body"><span>Set {s.setNumber}{s.isWarmup && " · Warm-up"}</span><span>{setLabel(s)}{s.rpe && " · RPE " + s.rpe}</span></p>)}
      </div>)}
    <Link href="/app/workout" className={primary}>Done <Arrow /></Link>
    {back ? <button className={pill} onClick={back}>Back to history</button> : <Link className={pill + " grid place-items-center"} href="/app/history">Saved to history · view</Link>}
  </>;
}

export function History() {
  const clock = useGymClock();
  const [filter, select] = useState(0);
  const [selected, view] = useState<WorkoutSession | null>(null);
  if (!clock) return null;
  const now = new Date(clock.today);
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - (now.getUTCDay() + 6) % 7);
  const previous = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const months = [now, previous, null];
  const month = months[filter]?.toISOString().slice(0,7);
  return <Training history>{data => {
    if (selected) return <Summary data={data} entry={selected} back={() => view(null)} />;
    const entries = data.history.filter(w => !month || w.gymDate.startsWith(month));
    return <>
      <div className="flex items-center gap-3"><Link href="/app/workout" aria-label="Back to workouts" className={roundButton}><AccountIcon name="back" /></Link><h1 className="text-glass-title font-semibold">History</h1></div>
      <div className="flex flex-wrap gap-2">{months.map((date,i) => <button key={i} aria-pressed={filter === i} onClick={() => select(i)} className={pill + " px-3 aria-pressed:bg-fg aria-pressed:text-bg"}>{date?.toLocaleString("en", { month:"long",timeZone:"UTC" }) ?? "All time"}</button>)}</div>
      <Stats entries={entries.filter(w => w.status === "completed")} />
      {!entries.length && <p className={panel}>No workouts in this period.</p>}
      {["This week","Earlier"].map((label,i) => {
        const group = entries.filter(w => (new Date(w.gymDate) >= monday) === (i === 0));
        return group.length > 0 && <section key={label} className="space-y-2">
          <h2 className="mt-2 text-lg font-semibold">{label}</h2>
          {group.map(w => {
            const { minutes, volume } = totals([w]);
            return <button key={w.id} className={panel + " flex w-full items-center gap-3 py-1 pl-1 text-left"} onClick={() => view(w)}>
              <span className="rounded-xl border border-border bg-surface p-1 text-center text-sm">{w.gymDate.slice(-2)}<br />{new Date(w.gymDate).toLocaleString("en",{month:"short",timeZone:"UTC"})}</span>
              <span className="flex-1">{title(data,w)}<br /><span className="text-sm text-fg-muted">{w.status === "completed" ? minutes + " min · " + volume + " kg" : "Abandoned · " + w.exercises.flatMap(e => e.sets).filter(s => s.completedAt).length + " sets kept"}</span></span>
              <AccountIcon name="chevron" />
            </button>;
          })}
        </section>;
      })}
    </>;
  }}</Training>;
}
