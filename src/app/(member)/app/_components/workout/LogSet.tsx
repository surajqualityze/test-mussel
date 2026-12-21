"use client";

import { useState } from "react";
import type { SetLog, Exercise } from "@/types/domain/workouts";
import type { LogSetsInput } from "@/services/contracts/workouts";
import type { ClientId } from "@/types/primitives";
import { panel, pill, primary, Arrow, Overlay } from "./TrainingUI";

type Input = LogSetsInput["exercises"][number]["sets"][number];
export type Target = import("@/types/domain/workouts").SessionTarget;

function Stepper({ label, value, update, step = 1, min = 1, max }: { label: string; value: number; update: (v: number) => void; step?: number; min?: number; max: number }) {
  return <div className={panel + " grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 p-3"}>
    <label className="col-span-full text-sm" htmlFor={label}>{label}</label>
    <button type="button" className="size-11 rounded-full border border-border bg-surface" aria-label={"Decrease " + label} onClick={() => update(Math.max(min,(Number.isFinite(value) ? value : min)-step))}>−</button>
    <input id={label} className="min-h-11 w-full min-w-0 text-center text-[clamp(1.5rem,9vw,2.75rem)] leading-none font-semibold tracking-[-0.02em]" type="number" inputMode="decimal" min={min} max={max} step={step === 2.5 ? 0.25 : step} required value={Number.isNaN(value) ? "" : value} onChange={e => update(e.currentTarget.valueAsNumber)} />
    <button type="button" className="size-11 rounded-full bg-fg text-bg" aria-label={"Increase " + label} onClick={() => update(Math.min(max,(Number.isFinite(value) ? value : min)+step))}>+</button>
  </div>;
}

export function SetSheet({ exercise, target, number, existing, close, save, busy, error }: {
  exercise: Exercise; target: Target; number: number; existing?: SetLog; close: () => void; save: (set: Input) => void; busy: boolean; error: string;
}) {
  const timed = exercise.trackingType === "time" || exercise.trackingType === "distance_time";
  const weighted = exercise.trackingType === "weight_reps";
  const [weight, setWeight] = useState(existing?.weightKg ?? target.weight);
  const [reps, setReps] = useState(existing?.durationSeconds ?? existing?.reps ?? target.reps);
  const [meters, setMeters] = useState(existing?.distanceM ?? 100);
  const [rpe, setRpe] = useState(existing?.rpe ?? null);
  const [warm, setWarm] = useState(existing?.isWarmup ?? false);
  const [id] = useState(() => existing?.clientId ?? crypto.randomUUID() as ClientId);
  return <Overlay title="Log set" subtitle={exercise.name + " · Set " + number} close={close}>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      save({ clientId: id, setNumber: number, weightKg: weighted ? weight : null, reps: timed ? null : reps, durationSeconds: timed ? reps : null, distanceM: exercise.trackingType === "distance_time" ? meters : null, rpe, isWarmup: warm, completed: true });
    }}>
      {weighted && <Stepper label="Weight (kg)" min={0} max={500} step={2.5} value={weight} update={setWeight} />}
      {exercise.trackingType === "distance_time" && <Stepper label="Distance (m)" max={50000} value={meters} update={setMeters} />}
      <Stepper label={timed ? "Seconds" : "Reps"} max={timed ? 10800 : 200} value={reps} update={setReps} />
      <fieldset><legend className="mb-2 text-sm">Effort (RPE, optional)</legend>
        <div className="flex gap-2">{[6,7,8,8.5].map(v => <button key={v} className={pill + " flex-1 px-1 aria-pressed:bg-fg aria-pressed:text-bg"} type="button" aria-pressed={v === rpe} onClick={() => setRpe(v === rpe ? null : v)}>{v}</button>)}</div>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={warm} onChange={e => setWarm(e.target.checked)} />Warm-up set</label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className={primary}>Log set <Arrow /></button>
    </form>
  </Overlay>;
}

export function Targets({ exercise, target, close, save }: { exercise: Exercise; target: Target; close: () => void; save: (value: Target) => void }) {
  const [draft, set] = useState(target);
  const timed = exercise.trackingType.includes("time");
  return <Overlay title={exercise.name} close={close}>
    <form className="grid gap-3" onSubmit={event => {event.preventDefault(); save(draft);}}>
      <Stepper label="Sets" max={50} value={draft.count} update={count => set({...draft,count})} />
      <Stepper label={timed ? "Seconds" : "Reps per set"} max={timed ? 10800 : 200} value={draft.reps} update={reps => set({...draft,reps})} />
      {exercise.trackingType === "weight_reps" && <Stepper label="Weight (kg)" min={0} max={500} step={2.5} value={draft.weight} update={weight => set({...draft,weight})} />}
      <Stepper label="Rest (s)" min={0} max={3600} value={draft.rest} update={rest => set({...draft,rest})} />
      <button className={primary}>Save <Arrow /></button>
    </form>
  </Overlay>;
}
