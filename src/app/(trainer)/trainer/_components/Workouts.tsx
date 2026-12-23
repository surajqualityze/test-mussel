"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useSearchParam } from "@/features/auth/use-search-param";
import { onDay } from "@/features/trainer/agenda";
import { describe, dose, first, handle, midDay, midWhen, plural, shortDay, timeOf, WEEKDAYS, when } from "@/features/trainer/format";
import { clientState, dayOf, HOUR, isOpen, recommendationEnds } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { Recommendation, TemplateExercise, TrainerAction, TrainerTemplate, TrainerView } from "@/services/contracts/trainer";
import { templateFocuses } from "@/types/trainer";
import { portalScreen, usePortal } from "./portal";
import { StatusPill } from "./rows";
import { Avatar, Btn, Card, Cta, Icon, IconDisc, KV, List, Note, Pill, RoundButton, Row, Section, StateCard, Title } from "./ui/base";
import { Area, Chips, Choice, Field, RadioCards, SearchField } from "./ui/forms";
import { Page, Split, Tiles, TimeCol } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

// 09 Workouts. A trainer recommends; the member decides (C-67). Logs appear only when shared (TR-3).

const focusDot = { Strength: "text-cat-strength", Mobility: "text-cat-mobility", Buddy: "text-cat-functional", Conditioning: "text-cat-sports" } as const;
const usedWith = (t: TrainerTemplate, view: TrainerView) => new Set(view.recommendations.filter((r) => r.templateId === t.id).map((r) => r.clientId)).size;
/** A waiting recommendation lapses after 14 days (SA-14). */
const recStatus = (r: Recommendation, view: TrainerView) => (r.status === "waiting" && recommendationEnds(r.sent) < dayOf(view.now) ? "expired" : r.status);

function RecPill({ rec, view }: { rec: Recommendation; view: TrainerView }) {
  const s = recStatus(rec, view);
  return s === "waiting" ? <Pill tone="warning" icon="clock">Waiting</Pill> : s === "accepted" ? <Pill tone="success">Accepted</Pill> : <Pill icon="info">{s === "declined" ? "Declined" : s === "expired" ? "Expired" : "Withdrawn"}</Pill>;
}
const clientOf = (id: string, view: TrainerView) => view.clients.find((c) => c.id === id)!;
const RecRow = ({ rec, view, sub }: { rec: Recommendation; view: TrainerView; sub: string }) => <Row href={`/trainer/workouts/recommendations/${rec.id}`} lead={<Avatar name={clientOf(rec.clientId, view).name} />} title={rec.name} sub={sub} end={<RecPill rec={rec} view={view} />} />;

function TemplateCard({ template: t, view, selected }: { template: TrainerTemplate; view: TrainerView; selected?: boolean }) {
  const n = usedWith(t, view);
  return (
    <Link href={`/trainer/workouts/templates/${t.id}`} className={cn("flex items-center gap-3 rounded-[24px] border border-border-strong bg-surface p-3.5 backdrop-blur-[24px] hover:bg-surface-raised", selected && "lg:border-accent lg:outline lg:outline-accent")}>
      <IconDisc name="workouts" size={44} />
      <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-glass-body font-medium">{t.name}</span><span className="flex items-center gap-1.5 text-glass-caption text-fg-muted"><span aria-hidden className={cn("size-1.5 shrink-0 rounded-full bg-current", focusDot[t.focus])} />{t.focus} · {plural(t.exercises.length, "exercise")} · {t.minutes} min</span><span className="block text-glass-caption text-fg-subtle">{t.mine ? (n ? `Used with ${plural(n, "client")}` : "Not used yet") : "Gym template"}</span></span>
      <Icon name="chevron-right" size={16} className="text-fg-muted" />
    </Link>
  );
}

export const WorkoutsHome = portalScreen(function WorkoutsScreen() {
  const { view } = usePortal();
  const today = onDay(dayOf(view.now), view).filter(isOpen);
  const mine = view.templates.filter((t) => t.mine);
  const waiting = view.recommendations.filter((r) => recStatus(r, view) === "waiting");
  const shared = view.logs.filter((l) => clientOf(l.clientId, view).sharesLogs);
  const review = shared.filter((l) => !l.reviewed);
  const head = <div className="flex items-end justify-between gap-3"><div><p className="px-0.5 text-glass-caption text-fg-muted">{view.name} · @{view.profile.username}</p><Title light="Your" bold="workouts" /></div><RoundButton icon="plus" label="New template" href="/trainer/workouts/templates/new" /></div>;
  if (!mine.length && !view.recommendations.length && !view.logs.length) return <div className="max-w-[640px] space-y-4">{head}<NoTemplates /></div>;
  return (
    <Split
      className="lg:grid-cols-[440fr_590fr]"
      left={<>
        {head}
        <Tiles items={[{ value: mine.length, label: "templates" }, { value: <span className={cn(waiting.length && "text-warning-text")}>{waiting.length}</span>, label: "waiting on clients" }, { value: review.length, label: "logs to review" }]} />
        <Note tone="info">You recommend; members decide. A recommendation never changes a member’s plan or weekly schedule until they accept it.</Note>
        <Section title="Today’s sessions" link={{ label: "Schedule", href: "/trainer/schedule" }}>
          {today.length ? <List>{today.map((b, i) => { const d = describe(b, view); const start = b.status === "confirmed" && (i === 0 || view.live?.bookingId === b.id) && Date.parse(b.start) - Date.parse(view.now) <= HOUR; return <Row key={b.id} href={b.status === "pending" ? `/trainer/bookings/${b.id}` : `/trainer/workouts/live/${b.id}`} lead={<TimeCol>{timeOf(b.start)}</TimeCol>} title={d.names} sub={b.focus} end={b.status === "pending" ? <StatusPill booking={b} /> : start ? <Pill tone="white" icon="play">{view.live?.bookingId === b.id ? "Resume" : "Start"}</Pill> : undefined} />; })}</List> : <Card><p className="text-glass-note text-fg-muted">No more sessions today.</p></Card>}
        </Section>
        <Section title="Recommendations" link={{ label: "All", href: "/trainer/workouts/recommendations" }}>
          {view.recommendations.length ? <List>{view.recommendations.slice(0, 3).map((r) => <RecRow key={r.id} rec={r} view={view} sub={clientOf(r.clientId, view).name} />)}</List> : <Card><p className="text-glass-note text-fg-muted">Open a template and choose “Recommend to a client”.</p></Card>}
        </Section>
      </>}
      right={<>
        <Section title="Client logs to review">
          {shared.length ? <List>{[...review, ...shared.filter((l) => l.reviewed)].slice(0, 4).map((l) => <Row key={l.id} href={`/trainer/workouts/logs/${l.id}`} lead={<Avatar name={clientOf(l.clientId, view).name} />} title={clientOf(l.clientId, view).name} sub={`${l.title} · ${when(l.at, view.now)} · ${l.minutes} min`} end={l.reviewed ? <Pill icon="check">Reviewed</Pill> : <Pill tone="info">New</Pill>} />)}</List> : <Card><p className="text-glass-note text-fg-muted">Logs appear here when a client shares them with you.</p></Card>}
        </Section>
        <Section title="Your templates" link={{ label: "Library", href: "/trainer/workouts/library" }}>
          {mine.length ? <div className="space-y-2.5">{mine.slice(0, 4).map((t) => <TemplateCard key={t.id} template={t} view={view} />)}</div> : <NoTemplates />}
        </Section>
      </>}
    />
  );
});

const NoTemplates = () => <StateCard icon="workouts" title="No templates yet" actions={<><Btn href="/trainer/workouts/templates/new">Create a template</Btn><Btn look="ghost" href="/trainer/workouts/library?show=gym">Browse gym templates</Btn></>}><p>Build a template once and recommend it to any of your clients. You can also start from a gym template.</p></StateCard>;

type Shelf = "mine" | "gym" | (typeof templateFocuses)[number];
/** The library, with the chosen template beside it from 1024 px (Figma 340:44263). It serves both the library and a template's own address. */
export const Library = portalScreen(function LibraryScreen() {
  const { view } = usePortal();
  const id = useParams<{ id?: string }>().id;
  const chosen = view.templates.find((t) => t.id === id);
  const asked = useSearchParam("show");
  const [picked, setShelf] = useState<Shelf | null>(null);
  const [query, setQuery] = useState("");
  const shelf = picked ?? (asked === "gym" || chosen?.mine === false ? "gym" : "mine");
  const q = query.trim().toLowerCase();
  const list = view.templates.filter((t) => (shelf === "mine" ? t.mine : shelf === "gym" ? !t.mine : t.focus === shelf) && (!q || t.name.toLowerCase().includes(q) || t.exercises.some((e) => e.name.toLowerCase().includes(q))));
  if (id && !chosen) return <Missing what="Template" back="/trainer/workouts/library" />;
  const shown = chosen ?? list[0];
  const library = (
    <Page title="Template library" back="/trainer/workouts" wide end={<RoundButton icon="plus" label="New template" href="/trainer/workouts/templates/new" />}>
      <SearchField label="Search templates or exercises" value={query} onChange={setQuery} />
      <Chips label="Show" value={shelf} onChange={setShelf} options={[["mine", `Mine ${view.templates.filter((t) => t.mine).length}`], ["gym", `Gym templates ${view.templates.filter((t) => !t.mine).length}`], ...templateFocuses.map((f) => [f, f] as const)]} />
      {q && <p role="status" className="text-glass-note text-fg-muted">{plural(list.length, "result")} for “{query.trim()}”</p>}
      {list.length ? <ul className="grid gap-2.5 md:max-lg:grid-cols-2">{list.map((t) => <li key={t.id}><TemplateCard template={t} view={view} selected={t.id === shown?.id} /></li>)}</ul> : q ? <StateCard icon="search" title={`Nothing matches “${query.trim()}”`} actions={<Btn onClick={() => setQuery("")}>Clear search</Btn>}><p>Try a template name or an exercise such as “row”.</p></StateCard> : <NoTemplates />}
    </Page>
  );
  return (
    <Split
      className={cn("lg:grid-cols-[440fr_590fr]", id && "max-lg:gap-0")}
      left={<div className={cn(id && "max-lg:hidden")}>{library}</div>}
      right={shown && <div className={cn(!id && "max-lg:hidden")}><Template key={shown.id} template={shown} /></div>}
    />
  );
});

function Hero({ name, pills, sub }: { name: string; pills: React.ReactNode; sub: string }) {
  const words = name.split(" ");
  return <Card tone="strong" className="space-y-2.5"><div className="flex flex-wrap gap-2">{pills}</div><h2 className="text-glass-title text-balance">{words.slice(0, -1).join(" ")} <span className="font-semibold">{words.at(-1)}</span></h2><p className="text-glass-note text-fg-muted">{sub}</p></Card>;
}
const Exercises = ({ list }: { list: readonly TemplateExercise[] }) => <Card className="py-1"><ol className="divide-y divide-divider">{list.map((e, i) => <li key={`${i}${e.name}`} className="flex items-center gap-3 py-3"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-surface-raised text-glass-chip">{i + 1}</span><span><span className="block text-glass-body font-medium">{e.name}</span><span className="block text-glass-caption text-fg-muted">{dose(e)} · rest {e.rest} s</span>{e.note && <span className="block text-glass-caption text-fg-subtle">{e.note}</span>}</span></li>)}</ol></Card>;

const Missing = ({ what, back }: { what: string; back: string }) => <Page title={what} back={back}><StateCard icon="search" title={`This ${what.toLowerCase()} isn’t here`} actions={<Btn href={back}>Go back</Btn>}><p>It may have been removed, or the link is out of date.</p></StateCard></Page>;

function Template({ template: t }: { template: TrainerTemplate }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const duplicate = () => void go({ type: "duplicate", id: t.id }, "Copy added to your templates").then((ok) => ok && router.push("/trainer/workouts/library"));
  return (
    <Page pane="" title="Template" back="/trainer/workouts/library">
      <Hero name={t.name} pills={<><Pill>{t.focus}</Pill><Pill tone="info" icon={t.mine ? "check" : "lock"}>{t.mine ? "Yours" : "Gym template"}</Pill></>} sub={`${plural(t.exercises.length, "exercise")} · about ${t.minutes} min · edited ${midDay(dayOf(t.edited), view.now)}`} />
      <Exercises list={t.exercises} />
      {problem && <Note tone="danger" live>{problem}</Note>}
      {!t.mine && <Note icon="lock">Gym templates can’t be edited. Duplicate it to make your own version.</Note>}
      <div className={cn("grid gap-4 lg:gap-2.5", t.mine ? "lg:grid-cols-[290fr_140fr_140fr]" : "lg:grid-cols-[2fr_1fr]")}>
        <Cta onClick={() => setPicking(true)}>Recommend to a client</Cta>
        {t.mine && <Btn look="glass" href={`/trainer/workouts/templates/${t.id}/edit`}>Edit template</Btn>}
        <Btn look="ghost" disabled={busy} onClick={duplicate}>Duplicate</Btn>
      </div>
      {picking && <ClientPicker template={t} onClose={() => setPicking(false)} />}
    </Page>
  );
}

const activeClients = (view: TrainerView) => view.clients.filter((c) => ["active", "expiring"].includes(clientState(c, view, dayOf(view.now))));

function ClientPicker({ template, onClose }: { template: TrainerTemplate; onClose: () => void }) {
  const { view } = usePortal();
  const router = useRouter();
  const clients = activeClients(view);
  const [id, setId] = useState(clients[0]?.id ?? "");
  const chosen = clients.find((c) => c.id === id);
  return (
    <Sheet title="Recommend to a client" onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{template.name}</p>
      <div role="group" aria-label="Client" className="max-h-[45dvh] divide-y divide-divider overflow-y-auto">
        {clients.map((c) => <button key={c.id} type="button" aria-pressed={c.id === id} onClick={() => setId(c.id)} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left"><Avatar name={c.name} /><span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{c.name}</span><span className="block text-glass-caption text-fg-muted">{handle(c)} · {c.goal}</span></span><Icon name={c.id === id ? "check" : "plus"} className={c.id === id ? "text-success" : "text-fg-muted"} /></button>)}
      </div>
      <p className="text-glass-caption text-fg-subtle">{clients.length ? "Only your active clients are listed. Clients without an active PT package can’t receive recommendations." : "You have no active clients yet."}</p>
      <Cta disabled={!chosen} onClick={() => router.push(`/trainer/workouts/recommend?client=${id}&template=${template.id}`)}>{chosen ? `Continue with ${first(chosen.name)}` : "Continue"}</Cta>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

type Draft = Extract<TrainerAction, { type: "template" }>["value"];
export const EditTemplate = portalScreen(function EditTemplateScreen() {
  const { view } = usePortal();
  const id = useParams<{ id?: string }>().id;
  const t = view.templates.find((x) => x.id === id && x.mine);
  if (id && !t) return <Missing what="Template" back="/trainer/workouts/library" />;
  return <TemplateForm key={id ?? "new"} id={id ?? null} start={t ? { name: t.name, focus: t.focus, minutes: t.minutes, exercises: t.exercises } : { name: "", focus: "Strength", minutes: 45, exercises: [] }} />;
});

function TemplateForm({ id, start }: { id: string | null; start: Draft }) {
  const { go, busy, problem, errors } = useRun();
  const router = useRouter();
  const [value, setValue] = useState(start);
  const [adding, setAdding] = useState(false);
  const back = id ? `/trainer/workouts/templates/${id}` : "/trainer/workouts/library";
  const set = (part: Partial<Draft>) => setValue({ ...value, ...part });
  const change = (i: number, part: Partial<TemplateExercise>) => set({ exercises: value.exercises.map((e, n) => (n === i ? { ...e, ...part } : e)) });
  const move = (i: number) => { const list = [...value.exercises]; const [e] = list.splice(i, 1); list.splice(i - 1, 0, e!); set({ exercises: list }); };
  const numbers = [["Sets", "sets", 1, 20], ["Reps", "reps", 1, 600], ["Rest (s)", "rest", 0, 600]] as const;
  return (
    <Page title={id ? "Edit template" : "New template"} back={back} close>
      <Field label="Template name" value={value.name} onChange={(name) => set({ name })} maxLength={80} error={errors.name} />
      <h2 className="text-glass-note">Focus</h2>
      <Chips label="Focus" value={value.focus} onChange={(focus) => set({ focus })} options={templateFocuses.map((f) => [f, f] as const)} />
      <Field label="About how long (minutes)" type="number" inputMode="numeric" min={5} max={240} value={String(value.minutes || "")} onChange={(v) => set({ minutes: Number(v) })} error={errors.minutes && "Use 5 to 240 minutes."} />
      {value.exercises.length > 0 && (
        <Card className="divide-y divide-divider py-1">
          {value.exercises.map((e, i) => (
            <fieldset key={`${i}${e.name}`} className="space-y-1.5 py-3">
              <div className="flex items-center gap-1"><legend className="float-left min-w-0 flex-1 text-glass-body font-medium">{e.name}</legend>
                {i > 0 && <button type="button" aria-label={`Move ${e.name} up`} onClick={() => move(i)} className="-my-2 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-surface"><Icon name="chevron-down" size={16} className="rotate-180" /></button>}
                <button type="button" aria-label={`Remove ${e.name}`} onClick={() => set({ exercises: value.exercises.filter((_, n) => n !== i) })} className="-my-2 -mr-3 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-surface"><Icon name="close" size={16} className="text-fg-subtle" /></button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">{numbers.map(([label, key, min, max]) => { const bad = errors[`exercises.${i}.${key}`]; return <Field look="cell" key={key} label={key === "reps" && e.unit === "s" ? "Seconds" : label} type="number" inputMode="numeric" min={min} max={max} value={Number.isNaN(e[key]) ? "" : String(e[key])} onChange={(v) => change(i, { [key]: v === "" ? NaN : Number(v) })} error={bad && `${min}–${max}`} />; })}</div>
              <details open={!!e.note || undefined}><summary className="flex min-h-9 w-fit cursor-pointer items-center text-glass-caption text-fg-muted hover:text-fg">{e.note ? "Note" : "Add a note"}</summary><Field label="Note" value={e.note} maxLength={200} onChange={(note) => change(i, { note })} /></details>
            </fieldset>
          ))}
        </Card>
      )}
      <button type="button" onClick={() => setAdding(true)} className="flex h-[45px] w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-dashed border-border-strong text-glass-lead hover:bg-surface"><Icon name="plus" size={18} />Add exercise</button>
      {id && <Note>Editing a template doesn’t change any member’s plan. To share the new version, recommend it again.</Note>}
      {problem && <Note tone="danger" live>{errors.name || errors.minutes || errors.exercises ? problem : "Check the numbers marked in red."}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "template", id, value }, id ? "Template saved" : "Template created").then((ok) => ok && router.push(back))}>{busy ? "Saving…" : id ? "Save template" : "Create template"}</Cta>
      <Btn look="ghost" href={back}>Cancel</Btn>
      {adding && <AddExercise chosen={value.exercises} onClose={() => setAdding(false)} toggle={(e) => set({ exercises: value.exercises.some((x) => x.name === e.name) ? value.exercises.filter((x) => x.name !== e.name) : [...value.exercises, { ...e }] })} />}
    </Page>
  );
}

function AddExercise({ chosen, toggle, onClose }: { chosen: readonly TemplateExercise[]; toggle: (e: TemplateExercise) => void; onClose: () => void }) {
  const { view } = usePortal();
  const [query, setQuery] = useState("");
  const list = view.exercises.filter((e) => e.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Sheet title="Add exercise" onClose={onClose}>
      <SearchField label="Search exercises" value={query} onChange={setQuery} />
      <div className="h-[40dvh] divide-y divide-divider overflow-y-auto">
        {list.map((e) => { const on = chosen.some((x) => x.name === e.name); return <button key={e.name} type="button" aria-pressed={on} onClick={() => toggle(e)} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left"><span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{e.name}</span><span className="block text-glass-caption text-fg-muted">{dose(e)} · rest {e.rest} s</span></span><Icon name={on ? "check" : "plus"} className={on ? "text-success" : ""} /></button>; })}
        {!list.length && <p className="py-6 text-center text-glass-note text-fg-muted">Nothing matches “{query.trim()}”.</p>}
      </div>
      <p className="text-glass-caption text-fg-subtle">From the gym’s exercise library. Ask the owner to add missing exercises.</p>
      <Btn onClick={onClose}>Done</Btn>
    </Sheet>
  );
}

/** Figma 09 "Recommend": nothing in the member's plan changes until they accept. */
export const Recommend = portalScreen(function RecommendScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const router = useRouter();
  const askedClient = useSearchParam("client");
  const askedTemplate = useSearchParam("template");
  const [picked, setPicked] = useState<{ client?: string; template?: string }>({});
  const [mode, setMode] = useState<Recommendation["mode"]>("replace");
  const [day, setDay] = useState(0);
  const [message, setMessage] = useState("");
  const clients = activeClients(view);
  const client = clients.find((c) => c.id === (picked.client ?? askedClient));
  const template = view.templates.find((t) => t.id === (picked.template ?? askedTemplate));
  const name = client ? first(client.name) : "the member";
  const back = askedTemplate ? `/trainer/workouts/templates/${askedTemplate}` : askedClient ? `/trainer/clients/${askedClient}` : "/trainer/workouts";
  if (askedClient && !client && view.clients.some((c) => c.id === askedClient)) return <Page title="Recommend" back={back} close><StateCard icon="lock" title="No active package" actions={<Btn href={back}>Go back</Btn>}><p>Clients without an active PT package can’t receive recommendations.</p></StateCard></Page>;
  return (
    <Page title="Recommend" back={back} close>
      {client && <Card className="py-1"><Row lead={<Avatar name={client.name} />} title={client.name} sub={`${handle(client)} · current plan: ${client.currentPlan}`} /></Card>}
      {!askedClient && <Choice label="Client" value={client?.id ?? ""} onChange={(v) => setPicked({ ...picked, client: v })} options={[["", "Choose a client"], ...clients.map((c) => [c.id, c.name] as const)]} />}
      {!askedTemplate && <Choice label="Template" value={template?.id ?? ""} onChange={(v) => setPicked({ ...picked, template: v })} options={[["", "Choose a template"], ...view.templates.map((t) => [t.id, t.name] as const)]} />}
      <h2 className="text-glass-note">How should {name} see it?</h2>
      <RadioCards label={`How should ${name} see it?`} value={mode} onChange={setMode} options={[{ value: "replace", label: "Suggest replacing a day in their plan", sub: `${client ? name : "They"} compare${client ? "s" : ""} that day with this workout and choose${client ? "s" : ""}. Nothing changes without a yes.` }, { value: "optional", label: "Add as an optional workout", sub: "Appears in their library, not in their weekly schedule." }]} />
      {mode === "replace" && <Choice label="Day to replace" value={String(day)} onChange={(v) => setDay(Number(v))} options={WEEKDAYS.map((d, i) => [String(i), d] as const)} />}
      <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Template">{template?.name ?? "Not chosen"}</KV>{mode === "replace" && <KV label="Replaces (if accepted)">{WEEKDAYS[day]}</KV>}<KV label="Their weekly schedule">Unchanged</KV><KV label="Expires">If not answered in 14 days</KV></dl></Card>
      <Area label={`Message to ${name} (optional)`} value={message} onChange={setMessage} max={300} rows={3} />
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy || !client || !template} onClick={() => client && template && void go({ type: "recommend", clientId: client.id, templateId: template.id, mode, day, message }, `Sent to ${name}`).then((ok) => ok && router.push("/trainer/workouts/recommendations"))}>{busy ? "Sending…" : "Send recommendation"}</Cta>
      <Btn look="ghost" href={back}>Cancel</Btn>
    </Page>
  );
});

type RecFilter = "all" | "waiting" | "accepted" | "declined";
export const Recommendations = portalScreen(function RecommendationsScreen() {
  const { view } = usePortal();
  const [filter, setFilter] = useState<RecFilter>("all");
  const all = view.recommendations.map((r) => ({ r, s: recStatus(r, view) }));
  const shown = all.filter((x) => filter === "all" || x.s === filter);
  const waiting = shown.filter((x) => x.s === "waiting");
  const answered = shown.filter((x) => x.s !== "waiting");
  return (
    <Page title="Recommendations" back="/trainer/workouts" end={<RoundButton icon="plus" label="Recommend a workout" href="/trainer/workouts/recommend" />}>
      <Chips label="Show" value={filter} onChange={setFilter} options={(["all", "waiting", "accepted", "declined"] as const).map((f) => [f, `${f[0]!.toUpperCase()}${f.slice(1)} ${f === "all" ? all.length : all.filter((x) => x.s === f).length}`] as const)} />
      {waiting.length > 0 && <Section title="Waiting for the member"><List>{waiting.map(({ r }) => <RecRow key={r.id} rec={r} view={view} sub={`${clientOf(r.clientId, view).name} · sent ${midDay(dayOf(r.sent), view.now)} · expires ${shortDay(recommendationEnds(r.sent))}`} />)}</List></Section>}
      {answered.length > 0 && <Section title="Answered"><List>{answered.map(({ r, s }) => <RecRow key={r.id} rec={r} view={view} sub={`${clientOf(r.clientId, view).name} · ${s}${r.decided ? ` ${midDay(dayOf(r.decided), view.now)}` : ""}`} />)}</List><p className="px-0.5 text-glass-caption text-fg-muted">Declined recommendations show no reason unless the member writes one.</p></Section>}
      {!shown.length && <StateCard icon="workouts" title="Nothing here yet" actions={<Btn href="/trainer/workouts/library">Open the library</Btn>}><p>Recommend a template and follow the answer here.</p></StateCard>}
    </Page>
  );
});

export const RecommendationDetail = portalScreen(function RecommendationScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const id = useParams<{ id: string }>().id;
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const r = view.recommendations.find((x) => x.id === id);
  if (!r) return <Missing what="Recommendation" back="/trainer/workouts/recommendations" />;
  const client = clientOf(r.clientId, view);
  const name = first(client.name);
  const status = recStatus(r, view);
  const t = view.templates.find((x) => x.id === r.templateId);
  const day = WEEKDAYS[r.day]!;
  return (
    <Page title="Recommendation" back="/trainer/workouts/recommendations">
      <Hero name={r.name} pills={status === "waiting" ? <Pill tone="warning" icon="clock">Waiting for {name}</Pill> : <RecPill rec={r} view={view} />} sub={`Sent ${midWhen(r.sent, view.now)} · ${r.mode === "replace" ? `replaces ${day} if accepted` : "an optional workout"}`} />
      <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Client"><Link href={`/trainer/clients/${client.id}`} className="underline-offset-4 hover:underline">{client.name}</Link></KV><KV label="Sent">{when(r.sent, view.now)}</KV>{status === "waiting" ? <KV label="Expires">{shortDay(recommendationEnds(r.sent))}</KV> : <KV label={status === "expired" ? "Expired" : "Answered"}>{status === "expired" ? shortDay(recommendationEnds(r.sent)) : r.decided ? when(r.decided, view.now) : "Closed"}</KV>}<KV label="Their plan now">{client.currentPlan}{status !== "accepted" && " · unchanged"}</KV></dl></Card>
      {r.mode === "replace" && status === "waiting" && <Section title={`What ${name} will compare`}><div className="grid grid-cols-2 items-start gap-2">{[[`Their ${day}`, client.currentPlan, "In their plan now"], ["Your suggestion", r.name, t ? `${plural(t.exercises.length, "exercise")} · ${t.minutes} min` : "Template removed"]].map(([a, b, c]) => <Card key={a} className="space-y-1 rounded-[20px] p-3.5"><p className="text-glass-overline text-fg-overline uppercase">{a}</p><p className="text-glass-body font-medium">{b}</p><p className="text-glass-caption text-fg-muted">{c}</p></Card>)}</div></Section>}
      {r.message && <Section title={`Your message to ${name}`}><Card><p className="text-glass-note">{r.message}</p></Card></Section>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      {status === "waiting" ? <><Btn look="glass" onClick={() => setEditing(r.message)}>Edit message</Btn><Btn look="ghost" onClick={() => setRemoving(true)}>Withdraw</Btn></> : t && status !== "accepted" && <Btn look="glass" href={`/trainer/workouts/recommend?client=${client.id}&template=${t.id}`}>Recommend again</Btn>}
      {editing !== null && <Sheet title="Edit message" onClose={() => setEditing(null)}><Area label={`Message to ${name}`} value={editing} onChange={setEditing} max={300} /><Cta disabled={busy} onClick={() => void go({ type: "recommendation-message", id: r.id, message: editing }, "Message saved").then((ok) => ok && setEditing(null))}>Save message</Cta><Btn look="ghost" onClick={() => setEditing(null)}>Cancel</Btn></Sheet>}
      {removing && <Sheet title="Withdraw this recommendation?" center onClose={() => setRemoving(false)}><p className="text-glass-note text-fg-muted">{name} won’t see it any more. Their plan stays as it is.</p><Btn disabled={busy} onClick={() => void go({ type: "withdraw-recommendation", id: r.id }, "Recommendation withdrawn").then(() => setRemoving(false))}>Withdraw</Btn><Btn look="ghost" onClick={() => setRemoving(false)}>Keep it</Btn></Sheet>}
    </Page>
  );
});

export const WorkoutLogScreen = portalScreen(function LogScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const id = useParams<{ id: string }>().id;
  const log = view.logs.find((l) => l.id === id);
  const [comment, setComment] = useState(log?.comment ?? "");
  const [note, setNote] = useState(log?.note ?? "");
  if (!log) return <Missing what="Workout log" back="/trainer/workouts" />;
  const client = clientOf(log.clientId, view);
  const name = first(client.name);
  if (!client.sharesLogs)
    return <Page title={client.name} back="/trainer/workouts"><StateCard icon="lock" title={`${name} hasn’t shared their workout logs`} actions={<Btn disabled={busy || client.askedToShare} onClick={() => void go({ type: "ask-share", clientId: client.id }, `${name} gets one notification`)}>{client.askedToShare ? "Asked" : `Ask ${name} to share`}</Btn>}><p>You still see your PT sessions together. Workouts they do on their own stay private unless they turn on sharing in their app.</p></StateCard><p className="text-glass-caption text-fg-muted">Asking sends {name} one notification. You can’t turn sharing on for them.</p></Page>;
  return (
    <Page title="Workout log" back="/trainer/workouts">
      <Card className="py-1"><Row href={`/trainer/clients/${client.id}`} lead={<Avatar name={client.name} />} title={client.name} sub={`${handle(client)} · ${log.title} · ${when(log.at, view.now)} · ${log.minutes} min`} /></Card>
      <div className="flex flex-wrap gap-2"><Pill tone="info" icon="check">Shared with you by {name}</Pill>{log.session && <Pill>PT session {log.session}</Pill>}{log.reviewed && <Pill icon="check">Reviewed</Pill>}</div>
      <List>{log.entries.map((e) => <Row key={e.name} title={e.name} sub={e.sets} extra={e.highlight && <span className="block text-glass-caption text-success">{e.highlight}</span>} />)}</List>
      <Section title={`Comment for ${name}`}><Area label={`${name} sees this under their log`} value={comment} onChange={setComment} max={500} rows={3} /></Section>
      <Section title="Private note"><Area label="Only you see this" value={note} onChange={setNote} max={500} rows={3} /></Section>
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "log", id: log.id, comment, note }, comment.trim() ? `Comment sent to ${name}` : "Marked as reviewed")}>{busy ? "Saving…" : comment.trim() ? "Send comment" : "Mark as reviewed"}</Cta>
    </Page>
  );
});
