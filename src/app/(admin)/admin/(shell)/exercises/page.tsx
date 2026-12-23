"use client";

import Image from "next/image";
import { useState } from "react";
import { libraryAction, useLibrary } from "@/features/admin-library/data";
import { difficulties, equipmentTypes, exerciseMechanics, trackingTypes } from "@/types/enums";
import type { Exercise } from "@/types/domain/workouts";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { chip, Details, Empty, Heading, Note, Pager, Pending, Pill, plural, Saved, Search, stack, Workspace, type Desk } from "../desk";
import { Actions, Area, Field, Overlay, primary, secondary, Select, Toggle } from "../members/controls";

export default function ExercisesPage() {
  return <Workspace>{(desk) => <Library {...desk} />}</Workspace>;
}

const words = (s: string) => (s[0]!.toUpperCase() + s.slice(1)).replaceAll("_", " ");
const gear = (e: Exercise) => words(e.equipment.join(", "));
const size = 12;

function Media({ exercise, className }: { exercise: Exercise; className: string }) {
  return (
    <span className={cn("relative grid place-items-center overflow-hidden rounded-[12px] bg-bg-subtle text-xs text-fg-muted", className)}>
      {exercise.imagePath ? <Image src={exercise.imagePath} alt="" fill sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover" /> : <span className="grid justify-items-center gap-1.5"><NavIcon name="Icon11" /> No picture</span>}
    </span>
  );
}

function Library({ gate }: Desk) {
  const query = useLibrary(gate);
  const [term, search] = useState("");
  const [level, filter] = useState("");
  const [category, choose] = useState("");
  const [equipment, select] = useState("");
  const [source, from] = useState("");
  const [item, show] = useState<Exercise>();
  const [editing, edit] = useState(false);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [message, notify] = useState("");
  const [page, turn] = useState(1);
  function close() {
    edit(false);
    show(undefined);
    report("");
  }
  async function store(data: unknown, text: string) {
    const { exerciseInput } = await import("@/services/contracts/admin-library");
    const parsed = exerciseInput.safeParse(data);
    if (!parsed.success) return report(parsed.error.issues[0]!.path[0] === "equipment" ? "Choose at least one piece of equipment." : parsed.error.issues[0]!.message);
    wait(true);
    const result = await libraryAction((api) => api.exercise(gate.session.gymId, parsed.data));
    wait(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    close();
    notify(text);
    search(result.data.name);
    filter("");
    choose("");
    select("");
    from("");
    turn(1);
  }
  function save(data: FormData) {
    const lines = (key: string) => String(data.get(key)).split("\n").map((s) => s.trim()).filter(Boolean);
    void store(
      { ...Object.fromEntries(data), id: item?.gymId ? item.id : undefined, equipment: data.getAll("equipment"), instructions: lines("instructions"), safetyNotes: lines("safetyNotes"), videoUrl: data.get("videoUrl") || null, isPublished: data.has("isPublished") },
      item?.gymId ? "Exercise updated." : "Exercise added to your library.",
    );
  }
  if (query.status !== "ready") return <><Heading name="Exercise library" /><Pending query={query} title="The exercise library" tiles={false} /></>;
  const { categories, exercises, plans } = query.data;
  const own = exercises.filter((e) => e.gymId).length;
  const kind = (e: Exercise) => categories.find((c) => c.id === e.categoryId)?.name ?? words(e.primaryMuscle);
  const text = term.trim().toLowerCase();
  const rows = exercises.filter((e) =>
    (!category || e.categoryId === category) && (!level || e.difficulty === level) && (!equipment || e.equipment.some((x) => x === equipment)) && (!source || (source === "gym") === !!e.gymId) && (e.name + " " + e.primaryMuscle).toLowerCase().includes(text));
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  const reset = <T,>(set: (value: T) => void) => (value: T) => { set(value); turn(1); };
  const pick = (on: string) => cn(chip, on && "border-accent-text bg-(--admin-selected)");
  const used = item ? plans.filter((p) => p.exercises.some((x) => x.exerciseId === item.id)).length : 0;
  return (
    <section className={stack}>
      <Heading name="Exercise library" subtitle={exercises.length + " exercises · starter catalogue" + (own ? " plus " + own + " added by your gym" : "")}>
        <button className={primary} onClick={() => { notify(""); edit(true); }}><NavIcon name="Plus" /> Add exercise</button>
      </Heading>
      <Saved text={message} />
      <div className="flex flex-wrap items-center gap-2.5">
        <Search label="Search exercises" placeholder="Search exercises" value={term} change={reset(search)} />
        <select className={pick(equipment)} aria-label="Equipment" value={equipment} onChange={(e) => reset(select)(e.target.value)}>
          <option value="">Equipment</option>
          {equipmentTypes.map((d) => <option key={d} value={d}>{words(d)}</option>)}
        </select>
        <select className={pick(level)} aria-label="Level" value={level} onChange={(e) => reset(filter)(e.target.value)}>
          <option value="">Level</option>
          {difficulties.map((d) => <option key={d} value={d}>{words(d)}</option>)}
        </select>
        <select className={pick(source)} aria-label="Source" value={source} onChange={(e) => reset(from)(e.target.value)}>
          <option value="">Source</option>
          <option value="starter">Starter catalogue</option>
          <option value="gym">Added by your gym</option>
        </select>
      </div>
      <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
        {[{ id: "", name: "All" }, ...categories].map((c) => <button key={c.id} type="button" aria-pressed={category === c.id} onClick={() => reset(choose)(c.id)} className={pick(category === c.id ? "on" : "")}>{c.name}</button>)}
      </div>
      {rows.length ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rows.slice(start, start + size).map((e) => (
              <li key={e.id}>
                <button className="flex h-full w-full flex-col gap-3 rounded-[20px] border border-border bg-surface p-4 text-start shadow-md hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring" onClick={() => { notify(""); show(e); }}>
                  <Media exercise={e} className="h-32 w-full" />
                  <span className="flex w-full items-center justify-between gap-2"><Pill tone="info">{kind(e)}</Pill><span className="text-xs text-fg-muted">{e.isPublished ? words(e.difficulty) : "Draft"}</span></span>
                  <span className="font-medium">{e.name}</span>
                  <span className="text-xs text-fg-muted">{gear(e)}</span>
                </button>
              </li>
            ))}
          </ul>
          <Pager start={start} size={size} total={rows.length} current={current} pages={pages} turn={turn} />
        </>
      ) : (
        <div className="rounded-[20px] border border-border bg-surface shadow-md"><Empty name="No exercises match" text="Try another search, or add your own exercise." /></div>
      )}
      <Note>You manage the library. Members see published exercises in the app and can log any of them. Consult a trainer or doctor if you have an injury or medical condition.</Note>
      {editing ? (
        <Overlay title={item ? (item.gymId ? "Edit exercise" : "Clone exercise") : "Add exercise"} subtitle={item && !item.gymId ? "Starter exercises stay as they are; you edit a copy" : "Members see it in the app once published"} drawer close={busy ? undefined : close}>
          <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); save(new FormData(e.currentTarget)); }}>
            <Field title="Exercise name" name="name" required defaultValue={item?.name} minLength={2} maxLength={80} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select title="Category" name="categoryId" defaultValue={item?.categoryId}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              <Field title="Primary muscle" name="primaryMuscle" required defaultValue={item?.primaryMuscle} />
              <Select title="Level" name="difficulty" defaultValue={item?.difficulty}>{difficulties.map((d) => <option key={d} value={d}>{words(d)}</option>)}</Select>
              <Select title="Tracks" name="trackingType" defaultValue={item?.trackingType}>{trackingTypes.map((t) => <option key={t} value={t}>{words(t)}</option>)}</Select>
              <Select title="Mechanics" name="mechanics" defaultValue={item?.mechanics}>{exerciseMechanics.map((m) => <option key={m} value={m}>{words(m)}</option>)}</Select>
            </div>
            <fieldset>
              <legend className="text-xs font-medium text-fg-muted">Equipment *</legend>
              <div className="grid grid-cols-2">
                {equipmentTypes.map((v) => <label key={v} className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 accent-(--accent)" name="equipment" value={v} defaultChecked={item?.equipment.includes(v)} />{v.replaceAll("_", " ")}</label>)}
              </div>
            </fieldset>
            <Area title="Instructions" hint="One step per line" name="instructions" required rows={5} defaultValue={item?.instructions.join("\n")} />
            <Area title="Safety notes" hint="One per line" name="safetyNotes" defaultValue={item?.safetyNotes.join("\n")} />
            <Field title="Video link (optional)" name="videoUrl" type="url" placeholder="https://" defaultValue={item?.videoUrl ?? ""} />
            <Toggle title="Published" hint="Members can find it in the app" name="isPublished" defaultChecked={item?.isPublished ?? true} />
            <Actions error={error} busy={busy} cancel={close}><button className={primary} disabled={busy}>{busy ? "Saving…" : "Save exercise"}</button></Actions>
          </form>
        </Overlay>
      ) : (
        item && (
          <Overlay title={item.name} subtitle={kind(item) + " · " + words(item.difficulty)} drawer close={busy ? undefined : close}>
            <div className="flex flex-1 flex-col gap-4 p-6">
              <Media exercise={item} className="h-44 w-full shrink-0" />
              <p className="flex flex-wrap gap-2"><Pill tone="info">{words(item.primaryMuscle)}</Pill>{item.secondaryMuscles.map((m) => <Pill key={m}>{words(m)}</Pill>)}{!item.isPublished && <Pill tone="warning">Draft</Pill>}</p>
              <Details values={{ Equipment: gear(item), Tracks: words(item.trackingType), "Used in plans": plural(used, "plan"), Source: item.gymId ? "Added by your gym" : "Starter catalogue" }} />
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-fg-muted">How to</h3>
                <ol className="space-y-2">{item.instructions.map((v, i) => <li key={i} className="flex gap-3"><span className="font-medium text-accent-text">{i + 1}</span>{v}</li>)}</ol>
              </div>
              {item.safetyNotes.length > 0 && <Note tone="warning">{item.safetyNotes.join(" ")}</Note>}
              {item.videoUrl && <a href={item.videoUrl} className={secondary} target="_blank" rel="noreferrer">Watch video</a>}
              {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
              <footer className="mt-auto flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
                {item.gymId && <button className={secondary} disabled={busy} onClick={() => store({ ...item, isPublished: !item.isPublished }, item.isPublished ? "Exercise hidden from members." : "Exercise published.")}>{item.isPublished ? "Unpublish" : "Publish"}</button>}
                <button className={primary} onClick={() => edit(true)}><NavIcon name="DeskEdit" /> {item.gymId ? "Edit exercise" : "Clone exercise"}</button>
              </footer>
            </div>
          </Overlay>
        )
      )}
    </section>
  );
}
