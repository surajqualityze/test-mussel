"use client";

import { useState } from "react";
import { libraryAction, useLibrary } from "@/features/admin-library/data";
import { templateInput } from "@/services/contracts/admin-library";
import type { WorkoutTemplate, Exercise } from "@/types/domain/workouts";
import { NavIcon } from "../../_components/AdminNavList";
import { Card, Empty, Heading, Note, Pending, Pill, plural, Saved, small, stack, Workspace, type Desk } from "../desk";
import { Area, Field, primary, secondary, Select, Toggle } from "../members/controls";

export default function PlansPage() {
  return <Workspace>{(desk) => <Plans {...desk} />}</Workspace>;
}

const target = (e: WorkoutTemplate["exercises"][number]) => e.targetSets + " × " + (e.targetSeconds ? e.targetSeconds + " s" : e.targetRepsMin === e.targetRepsMax || !e.targetRepsMax ? e.targetRepsMin : e.targetRepsMin + "–" + e.targetRepsMax);
const Status = ({ plan }: { plan: WorkoutTemplate }) => <Pill tone={plan.isLibrary ? "success" : "neutral"} dot>{plan.isLibrary ? "Published" : "Draft"}</Pill>;
/** The saved form of a plan, for copying it or changing one setting. */
const input = (p: WorkoutTemplate) => ({
  name: p.name, description: p.description, goal: p.goal, estMinutes: p.estMinutes ?? 45, isLibrary: p.isLibrary,
  exercises: p.exercises.map((e) => ({ exerciseId: e.exerciseId, targetSets: e.targetSets, reps: e.targetRepsMin, seconds: e.targetSeconds, restSeconds: e.restSeconds ?? 60 })),
});

function Plans({ gate }: Desk) {
  const query = useLibrary(gate);
  const [id, show] = useState<string>();
  const [editing, edit] = useState(false);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [message, notify] = useState("");
  if (query.status !== "ready") return <><Heading name="Workout plans" /><Pending query={query} title="Workout plans" tiles={false} /></>;
  const { plans, exercises } = query.data;
  const selected = plans.find((p) => p.id === id);
  async function store(data: unknown, text: string) {
    const parsed = templateInput.safeParse(data);
    if (!parsed.success) return report(parsed.error.issues[0]!.message);
    wait(true);
    const res = await libraryAction((api) => api.template(gate.session.gymId, parsed.data));
    wait(false);
    report(res.ok ? "" : Object.values(res.fieldErrors ?? {}).join(" ") || res.message);
    if (!res.ok) return;
    edit(false);
    show(res.data.id);
    notify(text);
  }
  const back = (text: string, go: () => void) => <button type="button" onClick={go} className="inline-flex min-h-8 w-fit items-center gap-2 text-xs font-medium text-accent-text pointer-coarse:min-h-11"><NavIcon name="Prev" /> {text}</button>;
  const alert = error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>;
  if (editing) return <Builder exercises={exercises} current={selected} busy={busy} alert={alert} back={back(selected?.name ?? "Workout plans", () => { report(""); edit(false); })} cancel={() => { report(""); edit(false); }} save={store} invalid={report} />;
  if (selected)
    return (
      <section className={stack}>
        {back("Workout plans", () => { show(undefined); notify(""); report(""); })}
        <header className="flex flex-wrap items-center gap-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6">
          <div className="min-w-0 flex-1 basis-64">
            <div className="flex flex-wrap items-center gap-2.5"><h1 className="text-adm-display">{selected.name}</h1><Status plan={selected} /><Pill tone="info">Optional for members</Pill></div>
            <p className="mt-1.5 text-fg-muted">{[plural(selected.exercises.length, "exercise"), (selected.estMinutes ?? "—") + " min", selected.goal].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex flex-wrap gap-2.5 max-md:w-full max-md:*:grow">
            <button className={secondary} disabled={busy} onClick={() => store({ ...input(selected), id: selected.id, isLibrary: !selected.isLibrary }, selected.isLibrary ? "Plan hidden from members." : "Plan published.")}>{selected.isLibrary ? "Unpublish" : "Publish"}</button>
            <button className={secondary} disabled={busy} onClick={() => store({ ...input(selected), name: selected.name.slice(0, 73) + " (copy)", isLibrary: false }, "Copy saved as a draft.")}>Duplicate</button>
            <button className={primary} onClick={() => { notify(""); edit(true); }}><NavIcon name="DeskEdit" /> Edit plan</button>
          </div>
        </header>
        <Saved text={message} />
        {alert}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
          <Card name="Workout" subtitle={"Any day · about " + (selected.estMinutes ?? "—") + " min"}>
            <ol className="divide-y divide-border">
              {selected.exercises.map((e) => <li key={e.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"><span className="min-w-0">{exercises.find((x) => x.id === e.exerciseId)?.name ?? "Removed exercise"}<span className="block text-xs text-fg-muted">{e.restSeconds ?? 0} s rest</span></span><span className="font-medium tabular-nums">{target(e)}</span></li>)}
            </ol>
          </Card>
          <Card name="About this plan"><p>{selected.description ?? "No description yet."}</p></Card>
        </div>
      </section>
    );
  return (
    <section className={stack}>
      <Heading name="Workout plans" subtitle="Templates members can pick up in the app. Optional: members can follow, adapt or ignore them.">
        <button className={primary} onClick={() => { notify(""); edit(true); }}><NavIcon name="Plus" /> Create plan</button>
      </Heading>
      <Note>Plans are suggestions, never schedules members must keep. Members choose their own days and can swap or skip exercises; the admin can’t lock a member into a plan.</Note>
      {plans.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((t) => (
            <li key={t.id}>
              <button className="flex h-full w-full flex-col gap-2 rounded-[20px] border border-border bg-surface p-5 text-start shadow-md hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring" onClick={() => { notify(""); show(t.id); }}>
                <span className="flex w-full items-center justify-between gap-2"><Pill tone="info">{plural(t.exercises.length, "exercise")}</Pill><Status plan={t} /></span>
                <span className="text-[22px] leading-tight font-semibold">{t.name}</span>
                <span className="text-fg-muted">{[t.goal, (t.estMinutes ?? "—") + " min"].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-[20px] border border-border bg-surface shadow-md"><Empty name="No workout plans yet" text="Create the first plan members can pick up." /></div>
      )}
    </section>
  );
}

function Builder({ exercises, current, busy, alert, back, cancel, save, invalid }: {
  exercises: Exercise[];
  current?: WorkoutTemplate;
  busy: boolean;
  alert: React.ReactNode;
  back: React.ReactNode;
  cancel: () => void;
  save: (data: unknown, text: string) => void;
  invalid: (message: string) => void;
}) {
  const [items, update] = useState(() => current?.exercises.map((e) => ({ key: String(e.id), id: String(e.exerciseId), sets: e.targetSets, reps: e.targetRepsMin, seconds: e.targetSeconds, rest: e.restSeconds })) ?? []);
  function submit(form: FormData) {
    if (!String(form.get("name")).trim()) return invalid("Give the plan a name.");
    save(
      {
        id: current?.id,
        ...Object.fromEntries(form),
        estMinutes: Number(form.get("estMinutes")),
        isLibrary: form.has("isLibrary"),
        exercises: items.map(({ id, key }) => ({ exerciseId: id, targetSets: Number(form.get(key + "sets")), reps: Number(form.get(key + "reps")) || null, seconds: Number(form.get(key + "seconds")) || null, restSeconds: Number(form.get(key + "rest")) })),
      },
      current ? "Plan saved." : "Plan created.",
    );
  }
  const move = (from: number, by: number) => update(items.map((e, i) => (i === from ? items[from + by]! : i === from + by ? items[from]! : e)));
  return (
    <form className={stack} onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      {back}
      <Heading name={current ? "Edit plan" : "Create plan"} subtitle="Changes apply to members who pick the plan from now on; their logged history never changes." />
      {alert}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-5">
        <Card name="Workout" subtitle="Use the arrows to change the order">
          {!items.length && <Empty name="No exercises yet" text="Add at least one exercise to save the plan." />}
          {items.map((e, i) => {
            const exercise = exercises.find((v) => v.id === e.id);
            const timed = exercise?.trackingType === "time" || exercise?.trackingType === "distance_time";
            const name = exercise?.name ?? "exercise " + (i + 1);
            return (
              <fieldset key={e.key} className="space-y-3 rounded-[16px] border border-border p-4">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <Select title={"Exercise " + (i + 1)} value={e.id} required onChange={(event) => update(items.map((x) => (x === e ? { ...x, id: event.target.value } : x)))}>
                      <option value="">Choose exercise</option>
                      {exercises.filter((x) => x.isPublished || x.id === e.id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </Select>
                  </div>
                  <button type="button" className={small} disabled={i === 0} aria-label={"Move " + name + " up"} onClick={() => move(i, -1)}><span className="rotate-90"><NavIcon name="Prev" /></span></button>
                  <button type="button" className={small} disabled={i === items.length - 1} aria-label={"Move " + name + " down"} onClick={() => move(i, 1)}><span className="rotate-90"><NavIcon name="Next" /></span></button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <Field name={e.key + "sets"} title="Sets" type="number" required min={1} max={20} defaultValue={e.sets} />
                  {timed ? <Field key="seconds" name={e.key + "seconds"} title="Seconds" type="number" required min={1} defaultValue={e.seconds ?? 30} /> : <Field key="reps" name={e.key + "reps"} title="Reps" type="number" required min={1} max={200} defaultValue={e.reps ?? 10} />}
                  <Field name={e.key + "rest"} title="Rest (s)" type="number" min={0} max={600} required defaultValue={e.rest ?? 60} />
                </div>
                <button className={small} type="button" aria-label={"Remove " + name} onClick={() => update(items.filter((x) => x !== e))}>Remove</button>
              </fieldset>
            );
          })}
          <button type="button" className={secondary} onClick={() => update([...items, { key: crypto.randomUUID(), id: "", sets: 3, reps: 10, seconds: 30, rest: 90 }])}><NavIcon name="Plus" /> Add exercise</button>
        </Card>
        <Card name="Plan settings">
          <Field title="Plan name" name="name" required minLength={2} maxLength={80} defaultValue={current?.name} />
          <Area title="Description" name="description" maxLength={500} defaultValue={current?.description ?? ""} />
          <Field title="Goal" name="goal" maxLength={120} defaultValue={current?.goal ?? ""} />
          <Field title="Estimated minutes" name="estMinutes" type="number" required min={1} max={600} defaultValue={current?.estMinutes ?? 45} />
          <Toggle title="Published" hint="Members can find it in the app" name="isLibrary" defaultChecked={current?.isLibrary ?? false} />
        </Card>
      </div>
      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border bg-surface px-5 py-4 shadow-lg">
        <span className="text-xs text-fg-muted">{plural(items.length, "exercise")} · saved in this browser’s demo data</span>
        <span className="flex gap-2.5 max-md:w-full max-md:*:flex-1"><button type="button" className={secondary} onClick={cancel}>Cancel</button><button disabled={busy || !items.length} className={primary}><NavIcon name="Check" /> {busy ? "Saving…" : "Save plan"}</button></span>
      </div>
    </form>
  );
}
