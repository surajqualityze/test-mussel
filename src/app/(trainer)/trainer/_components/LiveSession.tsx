"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { describe, dose, first, sessionSpan, sessionText, timeOf, until } from "@/features/trainer/format";
import { dayOf, HOUR } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TemplateExercise } from "@/services/contracts/trainer";
import { portalScreen, usePortal } from "./portal";
import { Btn, Card, Cta, IconDisc, KV, Note, Pill, StateCard } from "./ui/base";
import { Choice, Field } from "./ui/forms";
import { Page, Split } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

const setText = (s: { weight: number; reps: number }, e: TemplateExercise) => (s.weight ? `${s.weight} kg × ${s.reps}` : `${s.reps}${e.unit === "s" ? " s" : ""}`);

/** Counts up from the time already on the session. Remounted with every new reading of the gym clock. */
function Timer({ from }: { from: number }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setExtra((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const s = Math.max(0, Math.floor(from / 1000)) + extra;
  const two = (n: number) => String(n).padStart(2, "0");
  return <p role="timer" aria-label="Session time" className="text-glass-number tabular-nums">{s >= 3600 && `${Math.floor(s / 3600)}:`}{two(Math.floor((s % 3600) / 60))}:{two(s % 60)}</p>;
}

/** Start, log sets and finish one PT session (Figma 09 "Session 10 · Sara"; tablet 325:42560 has no rail). */
export const LiveSession = portalScreen(function LiveSessionScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const router = useRouter();
  const id = useParams<{ id: string }>().id;
  const booking = view.bookings.find((b) => b.id === id);
  const live = view.live?.bookingId === id ? view.live : null;
  const [chosen, setChosen] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ weight?: string; reps?: string }>({});
  const [finishing, setFinishing] = useState(false);
  const back = `/trainer/bookings/${id}`;
  if (!booking || (booking.status !== "confirmed" && !live)) {
    const done = booking?.status === "completed";
    return <Page title="Session" back={booking ? back : "/trainer/schedule"} close><StateCard icon={done ? "check" : "attendance"} {...(done && { tone: "success" as const })} title={done ? "This session is complete" : "This session isn’t open"} actions={<Btn href={booking ? back : "/trainer/schedule"}>{booking ? "See the booking" : "Back to schedule"}</Btn>}><p>{done ? "The sets you logged are saved with the client’s workouts." : "Only confirmed bookings can be started."}</p></StateCard></Page>;
  }
  const b = describe(booking, view);
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  const title = `Session ${b.number} · ${name}`;

  if (!live) {
    const early = Date.parse(booking.start) - Date.parse(view.now) > HOUR;
    const other = view.live && view.bookings.find((x) => x.id === view.live!.bookingId);
    const template = view.templates.find((t) => t.id === chosen) ?? view.templates.find((t) => t.name === booking.focus) ?? view.templates[0];
    return (
      <div className="mx-auto max-w-[640px]"><Page title={title} back={back} close>
        <Card tone="strong" className="space-y-2.5"><Pill icon="clock">{early ? "Not open yet" : Date.parse(booking.start) > Date.parse(view.now) ? `Starts ${until(booking.start, view.now)}` : "Ready to start"}</Pill><p className="text-glass-number">{sessionSpan(booking.start)}</p><p className="text-glass-note text-fg-muted">{b.names} · {sessionText(b)}</p></Card>
        {early ? <Note icon="clock">You can start a session from an hour before it begins, at {timeOf(new Date(Date.parse(booking.start) - HOUR).toISOString())} on the day.</Note>
          : other ? <Note tone="warning">Finish your session with {describe(other, view).names} first.</Note>
          : !template ? <StateCard icon="workouts" title="No template to train from" actions={<Btn href="/trainer/workouts/templates/new">Create a template</Btn>}><p>A session follows one of your templates.</p></StateCard>
          : <>
            <Choice label="Template for this session" value={template.id} onChange={setChosen} options={view.templates.map((t) => [t.id, t.name] as const)} />
            <Card className="py-1"><dl className="divide-y divide-divider">{template.exercises.map((e) => <KV key={e.name} label={e.name}>{dose(e)}</KV>)}</dl></Card>
            {!booking.checkedIn && <Note>{name} hasn’t checked in at the desk yet. You can still start.</Note>}
            {problem && <Note tone="danger" live>{problem}</Note>}
            <Cta disabled={busy} onClick={() => void go({ type: "start", id: booking.id, templateId: template.id })}>Start session</Cta>
          </>}
        {other && <Btn href={`/trainer/workouts/live/${other.id}`}>Go to that session</Btn>}
      </Page></div>
    );
  }

  const template = view.templates.find((t) => t.id === live.templateId)!;
  const list = template.exercises;
  const isDone = (i: number) => (live.sets[i]?.length ?? 0) >= list[i]!.sets;
  const nextUp = list.findIndex((_, i) => !isDone(i));
  const current = picked ?? (nextUp < 0 ? list.length - 1 : nextUp);
  const e = list[current]!;
  const sets = live.sets[current] ?? [];
  const last = sets.at(-1);
  const weight = draft.weight ?? String(last?.weight ?? 0);
  const reps = draft.reps ?? String(last?.reps ?? e.reps);
  const logged = live.sets.reduce((n, s) => n + s.length, 0);
  const valid = weight !== "" && Number(weight) >= 0 && Number(weight) <= 500 && Number.isInteger(Number(reps)) && Number(reps) >= 1 && Number(reps) <= 600;
  const logSet = () => void go({ type: "set", exercise: current, weight: Number(weight), reps: Number(reps) }).then((ok) => { if (!ok) return; if (sets.length + 1 >= e.sets) { setPicked(null); setDraft({}); } });

  return (
    <div className="space-y-4">
      <Page title={title} back={back} close wide>
        <Split
          className="lg:grid-cols-2"
          left={<>
            <Card tone="strong" className="space-y-1.5"><div className="flex flex-wrap gap-2"><Pill tone="success">In progress</Pill><Pill {...(!booking.checkedIn && { tone: "warning" as const })}>{booking.checkedIn ? `Checked in ${timeOf(booking.checkedIn)}` : "No check-in yet"}</Pill></div><Timer key={view.now} from={Date.parse(view.now) - Date.parse(live.started)} /><p className="text-glass-note text-fg-muted">{template.name} · exercise {current + 1} of {list.length}</p></Card>
            <Card className="py-1"><ol className="divide-y divide-divider">{list.map((x, i) => {
              const done = isDone(i);
              const s = live.sets[i] ?? [];
              return <li key={`${i}${x.name}`}><button type="button" aria-current={i === current ? "step" : undefined} onClick={() => { setPicked(i); setDraft({}); }} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left">{done ? <IconDisc name="check" size={28} tone="success" /> : i === current ? <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-accent-fg text-glass-chip">{i + 1}</span> : <span aria-hidden className="size-7 shrink-0 rounded-full border border-border bg-surface-raised" />}<span className="min-w-0"><span className={cn("block text-glass-body font-medium", !done && i !== current && "text-fg-muted")}>{x.name}{done && <span className="sr-only"> (done)</span>}</span><span className="block text-glass-caption text-fg-muted">{s.length ? s.map((y) => setText(y, x)).join(" · ") : dose(x)}{!done && i === current && ` · set ${s.length + 1} of ${x.sets}`}</span></span></button></li>;
            })}</ol></Card>
          </>}
          right={<>
            <Card className="space-y-3">
              <h2 className="text-glass-overline text-fg-overline uppercase">{e.name} · set {sets.length + 1}{sets.length >= e.sets && " (extra)"}</h2>
              {e.note && <p className="text-glass-note text-fg-muted">{e.note}</p>}
              <form className="space-y-3" onSubmit={(ev) => { ev.preventDefault(); if (valid && !busy) logSet(); }}>
                <div className="grid grid-cols-2 gap-2"><Field label="Weight (kg)" type="number" inputMode="decimal" min={0} max={500} step="any" value={weight} onChange={(v) => setDraft({ ...draft, weight: v })} /><Field label={e.unit === "s" ? "Seconds" : "Reps"} type="number" inputMode="numeric" min={1} max={600} value={reps} onChange={(v) => setDraft({ ...draft, reps: v })} /></div>
                <Cta type="submit" disabled={!valid || busy}>Log set</Cta>
              </form>
              <p className="text-glass-caption text-fg-muted">Rest {e.rest} s between sets. Use 0 kg for bodyweight.</p>
            </Card>
            <Note tone="info">Sets are saved as you log them. {name} sees the workout in their history after you finish.</Note>
            {problem && !finishing && <Note tone="danger" live>{problem}</Note>}
            <Btn look="glass" onClick={() => setFinishing(true)}>Finish session</Btn>
          </>}
        />
      </Page>
      {finishing && (
        <Sheet title="Finish this session?" center onClose={() => setFinishing(false)}>
          <p className="text-glass-note text-fg-muted">{logged ? `${logged} ${logged === 1 ? "set" : "sets"} logged. ` : "No sets logged yet. "}Finishing marks the booking complete and uses 1 session from {b.pack.id}.</p>
          {problem && <Note tone="danger" live>{problem}</Note>}
          <Btn disabled={busy} onClick={() => void go({ type: "finish" }, `Session with ${name} complete`).then((ok) => ok && router.push(dayOf(booking.start) === dayOf(view.now) ? "/trainer/schedule" : back))}>Finish session</Btn>
          <Btn look="ghost" onClick={() => setFinishing(false)}>Keep training</Btn>
        </Sheet>
      )}
    </div>
  );
});
