"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { finish, saveSets } from "@/features/workout/data";
import { readTimer, rememberTimer, resumeTimer } from "@/features/workout/timer";
import { setLabel } from "@/features/workout/history";
import type { WorkoutSession, Exercise } from "@/types/domain/workouts";
import type { ClientId } from "@/types/primitives";
import { roundButton } from "../AccountUI";
import { Summary } from "./History";
import { Training, type TrainingData, panel, pill, primary, Arrow, Icon, Overlay, timer } from "./TrainingUI";
import { SetSheet, Targets, type Target } from "./LogSet";

export function ActiveWorkout() {
  const [ended, setEnded] = useState<WorkoutSession | null>(null);
  return <Training history={!!ended}>{data => ended ? <Summary data={data} entry={ended} /> : data.active ?
    <Logger key={data.active.id} data={data} workout={data.active} done={w => {setEnded(w); window.scrollTo(0,0);}} /> :
    <><h1 className="text-glass-title">No workout in progress</h1><Link href="/app/workout" className={primary}>Workouts <Arrow /></Link><Link href="/app/history" className={pill}>History</Link></>
  }</Training>;
}

type Mode = "pause" | "finish" | "targets" | "log" | "options" | "add" | "replace" | null;

function Logger({ data, workout, done }: { data: TrainingData; workout: WorkoutSession; done: (w: WorkoutSession) => void }) {
  const template = data.templates.find(t => t.id === workout.templateId);
  const [saved] = useState(() => readTimer(workout.id));
  const [mode, change] = useState<Mode>(saved.paused === null ? null : "pause");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [index, select] = useState(0);
  const [number, pick] = useState(1);
  const [now, tick] = useState(() => Date.now());
  const [paused, pause] = useState(saved.paused);
  const [offset, adjust] = useState(saved.offset);
  const [rest, until] = useState(saved.rest);
  useEffect(() => {
    rememberTimer(workout.id, { paused, offset, rest });
  }, [workout.id, paused, offset, rest]);
  useEffect(() => {
    if (paused !== null) return;
    const handle = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(handle);
  }, [paused]);
  const elapsed = timer(Math.max(0,Math.floor(((paused ?? now) - Date.parse(workout.startedAt) - offset) / 1000)));
  const remaining = Math.max(0,Math.ceil((rest - (paused ?? now))/1000));
  function open(next: Mode) { setError(""); change(next); }
  function close() {
    if (paused !== null) {
      const resumed = resumeTimer(paused, rest, offset);
      tick(resumed.now);
      adjust(resumed.offset);
      until(resumed.rest);
      pause(null);
    }
    open(null);
  }
  const entries = workout.exercises.filter(l => !l.removed).map(log => {
    const exercise = data.catalogue.find(e => e.id === log.exerciseId);
    const plan = template?.exercises.find(e => e.exerciseId === log.exerciseId);
    const previous = data.history.find(w => w.status === "completed" && w.exercises.some(e => e.exerciseId === log.exerciseId && e.sets.length))?.exercises.find(e => e.exerciseId === log.exerciseId)?.sets;
    const target = log.target ?? { count: plan?.targetSets ?? exercise?.defaultSets ?? 3, reps: plan?.targetSeconds ?? plan?.targetRepsMin ?? exercise?.defaultRepsMin ?? 1, weight: plan?.targetWeightKg ?? previous?.[0]?.weightKg ?? 0, rest: plan?.restSeconds ?? exercise?.defaultRestSeconds ?? 60 };
    const count = Math.max(target.count,log.sets.length);
    const completed = log.sets.filter(s => s.completedAt).length;
    return { exercise, log, previous, target, count, completed };
  });
  const current = entries[index];
  const total = entries.reduce((sum,e) => sum + e.count,0);
  const logged = entries.reduce((sum,e) => sum + e.completed,0);
  async function update(changes: { target?: Target; removed?: boolean; position?: number }) {
    if (!current || busy) return;
    setBusy(true);
    const result = await saveSets(workout, [{ ...current.log, ...changes, sets: [] }]);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    if (changes.removed || changes.position !== undefined) select(0);
    close();
  }
  async function add(exercise: Exercise) {
    setBusy(true);
    const replace = mode === "replace" && current;
    const position = replace ? current.log.position : Math.max(0,...workout.exercises.map(e => e.position)) + 1;
    const result = await saveSets(workout,[
      ...(replace ? [{ ...current.log, removed:true, sets:[] }] : []),
      { exerciseId:exercise.id, clientId:crypto.randomUUID() as ClientId, position, notes:null, sets:[] }
    ]);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    if (!replace) select(entries.length);
    close();
  }
  return <>
    <div className="flex items-center justify-between gap-1">
      <Link href="/app/workout" aria-label="Minimize workout" className={roundButton}><Icon name="down" /></Link>
      <div className="min-w-0 flex-1 text-center"><h1 className="text-sm">{template?.name ?? "Free workout"}</h1><span className="text-2xl font-medium tabular-nums">{elapsed}</span></div>
      <button aria-label="Pause workout" className={roundButton} onClick={() => { pause(Date.now()); open("pause"); }}><Icon name="pause" /></button>
      <button className={primary + " pl-3"} onClick={() => open("finish")}>Finish <Arrow /></button>
    </div>
    {error && !mode && <p role="alert">{error}</p>}
    {entries.length ? <div className="space-y-2">
      <div className="flex justify-between text-xs text-fg-muted"><span>{current ? "Exercise " + (index+1) + " of " : ""}{entries.length}</span><span>{logged} of {total} sets</span></div>
      <div className="flex gap-1">{entries.map(e => <span key={e.log.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-glass"><span className="block h-full bg-fg" style={{width:e.completed/e.count*100+"%"}} /></span>)}</div>
    </div> : <div className={panel + " text-center"}><h2>Your workout, your way</h2><p className="mt-3 text-sm">The timer is running. Add exercises one at a time, in any order.</p></div>}
    {entries.map(({ log, exercise, previous, target, count, completed },i) => {
      const timed = exercise?.trackingType.includes("time");
      return <section key={log.id} className={i === index ? "rounded-[32px] border border-border-selected bg-surface-glass p-4 shadow-glass-strong backdrop-blur-[20px]" : "rounded-[20px] border border-border bg-surface p-3 backdrop-blur-[20px]"}>
        <div className="flex items-center gap-2">
          <button className="flex min-h-11 flex-1 items-center gap-3 text-left" aria-expanded={i === index} onClick={() => select(i === index ? -1 : i)}>
            {i !== index && <span className={roundButton + " size-8"}>{completed === count ? "✓" : i+1}</span>}
            <span>{exercise?.name ?? "Exercise"}<br /><span className="text-xs text-fg-muted">{count} × {target.reps}{timed ? " s" : ""} · rest {timer(target.rest)}</span></span>
            {i !== index && <span className="ml-auto"><Icon name="down" /></span>}
          </button>
          {i === index && <button className={roundButton} aria-label="Exercise options" onClick={() => open("options")}><Icon name="more" /></button>}
        </div>
        {index === i && exercise && <>
          <div className="my-3 grid grid-cols-[10%_32%_21%_21%_16%] text-xs text-fg-muted uppercase"><span>Set</span><span>Previous</span><span>{timed ? "m" : "kg"}</span><span>{timed ? "sec" : "reps"}</span></div>
          {Array.from({length:count},(_,n) => {
            const set = log.sets[n];
            return <button key={n} disabled={n > log.sets.length} aria-label={(set ? "Edit" : "Log") + " set " + (n+1)} onClick={() => {pick(n+1);open("log");}} className="mb-2 grid min-h-12 w-full grid-cols-[10%_32%_21%_21%_16%] items-center rounded-[20px] border border-border bg-surface-raised px-1 text-left text-glass-body disabled:opacity-50">
              <span>{n+1}</span><span className="text-xs text-fg-muted">{setLabel(previous?.[n])}</span><span>{timed ? set?.distanceM ?? "—" : exercise.trackingType === "weight_reps" ? set?.weightKg ?? target.weight : "—"}</span><span>{set?.durationSeconds ?? set?.reps ?? target.reps}</span>
              <span className={"grid h-10 w-full place-items-center rounded-xl border border-border " + (set?.completedAt ? "bg-fg" : "bg-surface")}><Icon name={set?.completedAt ? "check" : "pending"} size={16} /></span>
            </button>;
          })}
          {count < 50 && <button className="min-h-11 w-full rounded-full border border-dashed border-border text-sm" onClick={() => update({target:{...target,count:count+1}})}>+ Add set</button>}
        </>}
      </section>;
    })}
    <button className={pill + " min-h-14 border-dashed"} onClick={() => open("add")}>+ Add exercise</button>
    {remaining > 0 && <div className={panel + " sticky bottom-[calc(max(env(safe-area-inset-bottom),2.75rem)+5rem)] z-10 flex flex-wrap items-center justify-between gap-1 px-2"}>
      <span>Rest <strong className="tabular-nums">{timer(remaining)}</strong></span>
      <button className={pill + " px-2"} onClick={() => until(rest-15000)}>−15</button><button className={pill + " px-2"} onClick={() => until(rest+15000)}>+15</button><button className={pill + " bg-fg px-3 text-bg"} onClick={() => until(0)}>Skip</button>
    </div>}
    {mode === "pause" && <Overlay center symbol={<span className="mx-auto grid size-11 place-items-center rounded-full bg-fg"><Icon name="paused" /></span>} title="Workout paused" close={close}>
      <p className="text-4xl leading-none font-semibold tracking-[-0.02em] tabular-nums">{elapsed}</p><p>Timer stopped. Your logged sets are saved. After six hours of inactivity the workout closes automatically.</p>
      <button className={primary} onClick={close}>Resume <Arrow /></button><button className={pill + " min-h-14"} onClick={() => open("finish")}>Finish workout</button>
    </Overlay>}
    {mode === "finish" && <Overlay center title="Finish workout?" close={close}>
      <p>Any sets you haven’t logged are skipped. With no working sets, Finish saves the workout as abandoned instead.</p>
      <textarea className={panel} aria-label="Note" placeholder="Add a note (optional)" maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} />
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className={primary} onClick={async () => { setBusy(true); const result = await finish(workout,notes); setBusy(false); if (result.ok) { rememberTimer(workout.id, null); done(result.data); } else setError(result.message); }}>Finish &amp; save <Arrow /></button>
    </Overlay>}
    {mode === "log" && current?.exercise && <SetSheet exercise={current.exercise} target={current.target} number={number} existing={current.log.sets[number-1]} busy={busy} error={error} close={close} save={async set => {
      setBusy(true);
      const result = await saveSets(workout,[{...current.log,sets:[set]}]);
      setBusy(false);
      if (!result.ok) return setError(result.message);
      if (!current.log.sets[number-1]) {
        until(now+current.target.rest*1000);
        if (number === current.count && entries[index+1]) select(index+1);
      }
      close();
    }} />}
    {mode === "options" && current && <Overlay title={current.exercise?.name ?? "Exercise"} close={close}>
      {error && <p role="alert">{error}</p>}<p>Changes apply to this workout only</p>
      <button className={panel} onClick={() => open("targets")}>Edit sets and targets</button>
      <button className={panel} onClick={() => open("replace")}>Replace exercise</button>
      <button className={panel} onClick={() => { void update({position: Math.max(...workout.exercises.map(e => e.position))+1}); }}>Skip for now</button>
      <button className={panel} onClick={() => {void update({removed:true});}}>Remove from workout<br /><small>Logged sets are kept in history</small></button>
    </Overlay>}
    {mode === "targets" && current?.exercise && <Targets exercise={current.exercise} target={current.target} close={close} save={value => {void update({target:value});}} />}
    {(mode === "add" || mode === "replace") && <Overlay title={mode === "add" ? "Add to this workout" : "Replace exercise"} close={close}>
      {error && <p role="alert">{error}</p>}
      {data.catalogue.map(e => <button key={e.id} disabled={busy} className={panel} onClick={() => add(e)}>{e.name}</button>)}
    </Overlay>}
  </>;
}
