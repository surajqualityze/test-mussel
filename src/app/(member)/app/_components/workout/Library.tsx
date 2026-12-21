"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Exercise, SessionTarget } from "@/types/domain/workouts";
import type { GymId, MemberId } from "@/types/primitives";
import { equipmentLabel, muscleLabel } from "@/features/workout/model";
import { addSelection, type PlanDayView } from "@/features/workout/data";
import { AccountIcon, roundButton } from "../AccountUI";
import { Targets } from "./LogSet";
import { Training, type TrainingData, panel, primary, pill, Icon, Arrow, Overlay } from "./TrainingUI";

export function Library() {
  return <Training>{(data,gym,member) => <Picker data={data} gym={gym} member={member} />}</Training>;
}

type Choice = { exercise: Exercise; target: SessionTarget };
type Customization = { view: PlanDayView; cancel: () => void };

export function CustomizePlan({ view, cancel }: Customization) {
  return <Training>{(data,gym,member) => data.active ?
    <Link href="/app/workout/active" className={primary}>Resume your workout<Arrow /></Link> :
    <Picker data={data} gym={gym} member={member} custom={{view,cancel}} />}</Training>;
}

function Picker({data,gym,member,custom}: {data:TrainingData; gym:GymId; member:MemberId; custom?: Customization}) {
  const router = useRouter();
  const [query, search] = useState("");
  const [group, filter] = useState("All");
  const [chosen, set] = useState<Choice[]>(() => custom?.view.exercises.flatMap(({exercise,target}) => exercise ? [{
    exercise, target: {
      count:target.targetSets ?? exercise.defaultSets ?? 3,
      reps:target.targetSeconds ?? target.targetRepsMin ?? exercise.defaultRepsMin ?? 1,
      weight:target.targetWeightKg ?? 0,
      rest:target.restSeconds ?? exercise.defaultRestSeconds ?? 60,
    },
  }] : []) ?? []);
  const [review, show] = useState(!!custom);
  const [detail, view] = useState<Exercise | null>(null);
  const [editing, edit] = useState<Choice | null>(null);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const groups = ["All",...new Set(data.catalogue.map(e => muscleLabel(e.primaryMuscle)))];
  const matches = data.catalogue.filter(e => (group === "All" || muscleLabel(e.primaryMuscle) === group) && e.name.toLowerCase().includes(query.toLowerCase().trim()));
  function toggle(exercise: Exercise) {
    if (chosen.some(c => c.exercise.id === exercise.id)) {
      set(chosen.filter(c => c.exercise.id !== exercise.id));
      if (chosen.length === 1) show(false);
    } else {
      set([...chosen, {exercise, target: { count:exercise.defaultSets ?? 3, reps:data.templates.flatMap(t => t.exercises).find(row => row.exerciseId === exercise.id)?.targetSeconds ?? exercise.defaultRepsMin ?? 1, weight:0, rest:exercise.defaultRestSeconds ?? 60 }}]);
    }
  }
  function move(from: number, to: number) {
    if (to === from || to < 0 || to >= chosen.length) return;
    const reordered = [...chosen];
    reordered.splice(to,0,...reordered.splice(from,1));
    set(reordered);
  }
  async function start() {
    lock(true);
    const result = await addSelection(gym,member,data.active,chosen.map(c => ({exerciseId:c.exercise.id,target:c.target})),custom?.view.day.id);
    if (result.ok) router.push("/app/workout/active");
    else { fail(result.message); lock(false); }
  }
  return <>
    <div className="mb-3 flex items-center gap-3">
      {custom && review ? <button aria-label="Discard changes" className={roundButton} onClick={custom.cancel}><AccountIcon name="back" /></button> : review ? <button className={roundButton} aria-label="Back to library" onClick={() => show(false)}><AccountIcon name="back" /></button> :
        custom ? <button className={roundButton} aria-label="Back to review" onClick={() => show(true)}><AccountIcon name="back" /></button> :
        <Link className={roundButton} href={data.active ? "/app/workout/active" : "/app/workout"} aria-label="Back to workouts"><AccountIcon name="back" /></Link>}
      <h1 className="text-lg font-semibold">{review ? "Review workout" : data.active ? "Add to this workout" : "Exercise library"}</h1>
    </div>
    {review ? <>
      <div className={panel + " space-y-2 p-5"}>
        <span className="rounded-full bg-fg px-3 py-1 text-xs text-bg">{custom ? "Changes apply to this session only" : "Your choice · not from a plan"}</span>
        <h2 className="text-glass-title">{custom?.view.day.label ?? "Free workout"}</h2>
        <p>{chosen.length} exercises · {chosen.reduce((n,c) => n+c.target.count,0)} sets</p>
      </div>
      <h2 className="mt-3 text-xl font-semibold">Exercises</h2>
      {chosen.map((c,i) => <div key={c.exercise.id} data-position={i} className={panel + " flex items-center gap-2 px-2"}>
        <button className="min-h-11 min-w-11 touch-none" aria-label={"Move " + c.exercise.name + " up or down"} onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerUp={e => {
            const row = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-position]");
            if (row) move(i,Number(row.dataset.position));
          }} onKeyDown={e => {
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {e.preventDefault();move(i,i+(e.key === "ArrowUp" ? -1 : 1));}
          }} onClick={e => {if (e.detail === 0) move(i,(i+1)%chosen.length);}}>⠿</button>
        <button onClick={() => edit(c)} className="flex-1 text-left">{c.exercise.name}<br /><small>{c.target.count} × {c.target.reps}{c.exercise.trackingType.includes("time") ? " s" : ""} · rest {c.target.rest} s</small></button>
        <button className={roundButton} aria-label={"Remove " + c.exercise.name} onClick={() => toggle(c.exercise)}>×</button>
      </div>)}
      <button className={pill + " border-dashed"} onClick={() => show(false)}><span className="inline-flex items-center gap-2"><Icon name="plus" /> Add exercise</span></button>
      <p className="text-sm text-fg-muted">Drag a handle to reorder. Tap an exercise to set your targets.</p>
      {editing && <Targets exercise={editing.exercise} target={editing.target} close={() => edit(null)} save={target => {set(chosen.map(c => c === editing ? {...c,target} : c));edit(null);}} />}
    </> : <>
      <label className={panel + " flex items-center gap-3 rounded-2xl p-3"}><Icon name="search" /><input type="search" className="min-w-0 flex-1" placeholder="Search exercises" aria-label="Search exercises" maxLength={80} value={query} onChange={e => search(e.target.value)} /></label>
      <div className="my-3 flex gap-2 overflow-x-auto">{groups.map(g => <button key={g} className={pill + " shrink-0 aria-pressed:bg-fg aria-pressed:text-bg"} aria-pressed={g===group} onClick={() => filter(g)}>{g}</button>)}</div>
      <p className="text-sm text-fg-muted">Tap + to add to a workout. Tap an exercise for instructions.</p>
      <h2 className="mt-3 text-xl font-semibold">{query || group !== "All" ? matches.length + " results" : "Exercises"}</h2>
      {!matches.length && <div className={panel + " space-y-4 text-center"}>
        <p>No matches in {group}. Check the spelling or try another muscle.</p>
        <button className={primary + " w-full"} onClick={() => group === "All" ? search("") : filter("All")}>{group === "All" ? "Clear search" : "Search all muscles"}<Arrow /></button>
      </div>}
      {matches.map(e => {
        const selected = chosen.some(c => c.exercise.id === e.id);
        return <div key={e.id} className={panel + " flex items-center gap-3 p-3"}>
          <button className="flex flex-1 items-center gap-3 text-left" onClick={() => view(e)}>
            <span className={roundButton}><Icon name="dumbbell" /></span><span>{e.name}<br /><small>{muscleLabel(e.primaryMuscle)} · {e.equipment.map(equipmentLabel).join(", ")}</small></span>
          </button>
          <button className={roundButton + " aria-pressed:bg-fg"} aria-label={"Select " + e.name} aria-pressed={selected} onClick={() => toggle(e)}><Icon name={selected ? "selected" : "add"} /></button>
        </div>;
      })}
      {detail && <Overlay title={detail.name} close={() => view(null)}>
        <p>Demo content · not reviewed by a trainer</p>
        <ol className="list-decimal space-y-3 pl-5">{detail.instructions.map(step => <li key={step}>{step}</li>)}</ol>
        {detail.safetyNotes.map(note => <p key={note}>{note}</p>)}
        <p>Consult a trainer or doctor if you have an injury or medical condition.</p>
        <button className={primary} onClick={() => {toggle(detail);view(null);}}>{chosen.some(c => c.exercise === detail || c.exercise.id === detail.id) ? "Remove" : "Add exercise"}<Arrow /></button>
      </Overlay>}
    </>}
    {chosen.length > 0 && <div className={panel + " sticky bottom-32 flex flex-wrap items-center justify-between gap-2 rounded-[32px] p-2 pl-4"}>
      {error && <p className="w-full" role="alert">{error}</p>}
      <span>{chosen.length} selected</span>
      <button className={primary} disabled={busy} onClick={() => { if (review || data.active) void start(); else {show(true);window.scrollTo(0,0);} }}>{data.active ? "Add" : review ? "Start workout" : "Review"}<Arrow /></button>
    </div>}
  </>;
}
