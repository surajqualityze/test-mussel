"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { describe, duration, first, longDay, clock12, shortDay, timeOf } from "@/features/trainer/format";
import { onDay } from "@/features/trainer/agenda";
import { dayOf, isOpen, minuteOf, minutes, openShift, QR_SECONDS } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { Shift, TrainerAction, TrainerView } from "@/services/contracts/trainer";
import type { IsoDate } from "@/types/primitives";
import { correctionKinds } from "@/types/trainer";
import { photoOf, portalScreen, usePortal } from "./portal";
import { Avatar, Btn, Card, Checklist, Cta, Icon, IconDisc, KV, List, Note, Pill, RoundButton, Title, type TrainerIconName } from "./ui/base";
import { Choice, Field } from "./ui/forms";
import { Page, Split, Tiles } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

type Outcome = "in" | "out" | "refused" | "again-in" | "again-out" | "scanner" | "offline";
const demoScans = [["accept", "Desk accepts the code"], ["refused", "Desk refuses the code"], ["again", "Same code scanned twice"], ["scanner", "Scanner is offline"], ["offline", "Phone has no connection"]] as const;

const rules = (out: boolean): readonly (readonly [TrainerIconName, string])[] => [
  out ? ["logout", "Scan at the desk to end your shift. You can’t check out from the app alone."] : ["user-check", "Reception matches you with your registered staff photo."],
  ["lock", "Codes rotate every 20 seconds and work only once. A screenshot or an old code is refused."],
  ["clock", "Times use the gym’s local time (IST). One active shift per trainer per gym."],
];

/** The staff pass (Figma 03): a code that changes every 20 s, checked by the desk (C-76). */
export const ShiftPass = portalScreen(function Pass() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [outcome, setOutcome] = useState<{ kind: Outcome; at: string } | null>(null);
  const [scan, setScan] = useState<(typeof demoScans)[number][0]>("accept");
  const [fixing, setFixing] = useState(false);
  const shift = openShift(view);
  const today = dayOf(view.now);

  if (outcome) return <Result outcome={outcome} close={() => setOutcome(null)} />;

  const simulate = async () => {
    const at = view.now;
    if (scan === "accept") { if (await go({ type: "scan" })) setOutcome({ kind: shift ? "out" : "in", at }); }
    else setOutcome({ kind: scan === "again" ? (shift || !view.shifts.some((s) => s.date === today && s.out) ? "again-in" : "again-out") : scan, at });
  };
  return (
    <Split
      left={
        <Page title="Shift pass" back="/trainer" end={<RoundButton icon="history" label="My attendance" href="/trainer/attendance" />} wide>
          <p className="text-glass-note text-fg-muted">{shift ? `Checked in ${timeOf(shift.in!)} · ${duration(Date.parse(view.now) - Date.parse(shift.in!))} on shift` : `${longDay(today).replace(" ", ", ")} · Shift ${clock12(minutes(view.shiftHours.from))} – ${clock12(minutes(view.shiftHours.to))}`}</p>
          <Code view={view} out={!!shift} />
          <ul className="space-y-3 px-1 text-glass-note text-fg-muted">
            {rules(!!shift).map(([icon, text]) => <li key={text} className="flex gap-2.5"><Icon name={icon} size={18} />{text}</li>)}
          </ul>
          <Card className="space-y-3">
            <p className="text-glass-note text-fg-muted">Demo: there is no scanner here, so choose what the desk does.</p>
            <Choice label="At the desk" value={scan} onChange={(v) => setScan(v as typeof scan)} options={demoScans} />
            {problem && <Note tone="danger" live>{problem}</Note>}
            <Btn look="glass" disabled={busy} onClick={() => void simulate()}>Simulate scan</Btn>
          </Card>
        </Page>
      }
      right={<div className="hidden space-y-4 lg:block"><h2 className="text-glass-section">Today and this month</h2><ShiftHistory view={view} /><Btn look="glass" onClick={() => setFixing(true)}>Request a correction</Btn>{fixing && <CorrectionSheet onClose={() => setFixing(false)} />}</div>}
    />
  );
});

const seconds = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

function Code({ view, out }: { view: TrainerView; out: boolean }) {
  const [opened] = useState(view.now);
  // Milliseconds since the pass opened: now, and when the current code stops working.
  const [{ now, until }, setCode] = useState({ now: 0, until: QR_SECONDS * 1000 });
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      const t = Date.now() - start;
      // A pass on screen gets a fresh code in time. One left in the background times out.
      setCode((c) => ({ now: t, until: t >= c.until && t - c.until < 3000 && document.visibilityState === "visible" ? t + QR_SECONDS * 1000 : c.until }));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const expired = now >= until;
  const time = seconds.format(Date.parse(opened) + now);
  return (
    <Card tone="strong" className="space-y-3.5 rounded-[32px] p-[18px]">
      <div className="flex justify-between gap-2"><Pill tone="white" icon="shield">Staff · Trainer</Pill><Pill tone={out ? "success" : "info"}>{out ? "Check-out" : "Check-in"}</Pill></div>
      <div className="flex items-center gap-3"><Avatar name={view.name} photo={photoOf(view)} size={48} /><p><span className="block text-glass-body font-medium">{view.name}</span><span className="text-glass-caption text-fg-muted">@{view.profile.username} · {view.gym}</span></p></div>
      <div className={cn("grid place-items-center rounded-[24px] bg-accent p-[18px]", expired && "bg-surface opacity-40")}><Image src="/images/member/attendance/plate.svg" alt={expired ? "Expired staff code" : "Simulated staff QR code"} width={232} height={232} priority /></div>
      <div className="flex items-center justify-between gap-3 text-glass-note"><span className="flex items-center gap-2"><span aria-hidden className={cn("size-2 rounded-full", expired ? "bg-danger" : "bg-live")} />{expired ? "Expired" : "Live"} · {time}</span><span className="text-glass-caption text-fg-muted">{expired ? "Refresh to get a new code" : `New code in ${Math.ceil((until - now) / 1000)} s`}</span></div>
      {expired && <Btn onClick={() => setCode({ now, until: now + QR_SECONDS * 1000 })}>Refresh code</Btn>}
    </Card>
  );
}

function Result({ outcome: { kind, at }, close }: { outcome: { kind: Outcome; at: string }; close: () => void }) {
  const { view } = usePortal();
  const [correct, setCorrect] = useState(false);
  const today = dayOf(view.now);
  const todays = onDay(today, view);
  const next = todays.find((b) => isOpen(b) && b.start > view.now);
  const latest = view.shifts.find((s) => s.in);
  const pair = (label: string, value: string) => <KV key={label} label={label}>{value}</KV>;
  const inAt = latest?.in ? timeOf(latest.in) : "—";
  const outAt = latest?.out ? timeOf(latest.out) : "—";
  const home = <Btn href="/trainer">Back to Home</Btn>;
  const history = <Btn look="ghost" href="/trainer/attendance">Attendance history</Btn>;
  const again = (label: string, look: "white" | "ghost" = "white") => <Btn look={look} onClick={close}>{label}</Btn>;
  const screens: Record<Outcome, { icon: TrainerIconName; tone?: "success" | "danger" | "warning"; light: string; bold: string; text: string; rows?: ReactNode; actions: ReactNode }> = {
    in: { icon: "check", tone: "success", light: "Checked", bold: "in", text: `Have a good shift, ${first(view.name)}.${next ? ` Your next session is at ${timeOf(next.start)} with ${describe(next, view).names}.` : ""}`, rows: <>{pair("Checked in", timeOf(at))}{pair("Scanned at", "Front desk · Desk 1")}{pair("Recorded by", "Demo scanner")}{pair("Status", "On shift")}</>, actions: <>{home}{history}</> },
    out: { icon: "logout", tone: "success", light: "Checked", bold: "out", text: `Shift recorded. Thanks, ${first(view.name)}.`, rows: <>{pair("Checked in", inAt)}{pair("Checked out", outAt)}{pair("Time on shift", latest?.in && latest.out ? duration(Date.parse(latest.out) - Date.parse(latest.in)) : "—")}{pair("Sessions completed", `${todays.filter((b) => b.status === "completed").length} of ${todays.length}`)}</>, actions: <><Btn href="/trainer">Done</Btn>{history}</> },
    refused: { icon: "alert", tone: "danger", light: "Code not", bold: "accepted", text: "The desk scanner refused this code. It may be an old code, a screenshot, or a code from another device.", rows: <div className="py-1 text-left"><Checklist items={[{ state: "yes", text: "Open the pass in this app, not a screenshot" }, { state: "yes", text: "Keep the app open while you scan" }, { state: "yes", text: "Make sure your phone time is set automatically" }]} /></div>, actions: <>{again("Show a fresh code")}<Btn look="ghost" onClick={() => setCorrect(true)}>Ask reception for help</Btn></> },
    "again-in": { icon: "info", tone: "warning", light: "Already", bold: "checked in", text: latest?.out === null ? `You checked in at ${inAt}. This second scan was ignored, so your shift time is unchanged.` : "This code was already used, so the second scan was ignored.", rows: <>{pair("Active shift", latest?.out === null ? `Since ${inAt}` : "None")}{pair("Duplicate scan", `${timeOf(at)} · ignored`)}</>, actions: <>{home}{again("Show check-out pass", "ghost")}</> },
    "again-out": { icon: "info", tone: "warning", light: "Already", bold: "checked out", text: `Today’s shift ended at ${outAt}. To start a second shift today, ask the owner or reception; extra shifts are recorded separately.`, rows: <>{pair("Shift", `${inAt} – ${outAt}`)}{pair("Scan", `${timeOf(at)} · ignored`)}</>, actions: home },
    scanner: { icon: "camera", light: "Scanner", bold: "unavailable", text: "The front-desk scanner is offline. Reception can record your arrival manually; the owner sees it marked as a manual entry.", rows: <>{pair("Your code", "Still valid")}{pair("Manual entry", "Needs owner review")}</>, actions: <><Btn onClick={() => setCorrect(true)}>Request manual check-in</Btn>{again("Try again", "ghost")}</> },
    offline: { icon: "offline", tone: "danger", light: "No", bold: "connection", text: "We couldn’t get a fresh code. Connect to Wi-Fi or mobile data and try again. Codes never work offline, which stops replayed screenshots.", actions: <>{again("Try again")}<Btn look="ghost" href="/trainer">Back to Home</Btn></> },
  };
  const s = screens[kind];
  return (
    <Page title="Attendance" back="/trainer" close>
      <Card tone="strong" role="status" className="flex flex-col items-center gap-3 rounded-[32px] p-[22px] text-center">
        <IconDisc name={s.icon} size={64} {...(s.tone && { tone: s.tone })} />
        <Title light={s.light} bold={s.bold} />
        <p className="text-glass-lead text-fg-muted">{s.text}</p>
        {s.rows && (kind === "refused" ? s.rows : <dl className="w-full divide-y divide-divider">{s.rows}</dl>)}
        <div className="w-full space-y-1">{s.actions}</div>
      </Card>
      {correct && <CorrectionSheet onClose={() => setCorrect(false)} initial={{ kind: "Forgot to check in", time: view.now, date: today }} />}
    </Page>
  );
}

function ShiftHistory({ view }: { view: TrainerView }) {
  const month = dayOf(view.now).slice(0, 7);
  const rows = view.shifts.filter((s) => s.date.startsWith(month) || view.shifts.indexOf(s) < 6);
  const worked = view.shifts.filter((s) => s.in && s.date.startsWith(month));
  const total = worked.reduce((sum, s) => sum + Date.parse(s.out ?? view.now) - Date.parse(s.in!), 0);
  const corrections = view.corrections.filter((c) => c.date.startsWith(month)).length;
  if (!rows.length) return <Card><p className="text-glass-lead text-fg-muted">No shifts yet. Your first check-in at the desk appears here.</p></Card>;
  return (
    <>
      <Tiles items={[{ value: worked.length, label: worked.length === 1 ? "shift" : "shifts" }, { value: `${Math.round(total / 3_600_000)} h`, label: "on shift" }, { value: corrections, label: corrections === 1 ? "correction" : "corrections" }]} />
      <List>{rows.map((s) => <ShiftRow key={s.id} shift={s} view={view} />)}</List>
    </>
  );
}

function ShiftRow({ shift: s, view }: { shift: Shift; view: TrainerView }) {
  const fix = view.corrections.find((c) => c.date === s.date);
  return (
    <div className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-glass-body font-medium">{shortDay(s.date)}</p>
        <p className="text-glass-caption text-fg-muted">In {s.in ? timeOf(s.in) : "—"} · Out {s.out ? timeOf(s.out) : "—"}</p>
        {fix && <p className="text-glass-caption text-fg-muted">{fix.kind} · correction sent to the owner</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-glass-body font-medium">{s.leave ? "Leave" : s.in && s.out ? duration(Date.parse(s.out) - Date.parse(s.in)) : "On shift"}</span>
        {fix ? <Pill tone="info" icon="clock">In review</Pill> : s.leave ? <Pill icon="info">Approved leave</Pill> : s.out ? <Pill icon="check">Complete</Pill> : <Pill tone="success">On shift</Pill>}
      </div>
    </div>
  );
}

/** My attendance (Figma 03 "Your shifts"; tablet 539:64319 keeps the correction form beside it). */
export const Attendance = portalScreen(function AttendanceScreen() {
  const { view } = usePortal();
  const [open, setOpen] = useState(false);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${dayOf(view.now)}T00:00:00Z`));
  return (
    <Split
      left={
        <Page title="My attendance" back="/trainer/profile" wide>
          <Title overline={month} light="Your" bold="shifts" />
          <ShiftHistory view={view} />
          <Btn look="glass" className="lg:hidden" onClick={() => setOpen(true)}>Request a correction</Btn>
          <p className="text-glass-caption text-fg-subtle">Trainer attendance is separate from member attendance and visible to the owner.</p>
          {open && <CorrectionSheet onClose={() => setOpen(false)} />}
        </Page>
      }
      right={<Card className="hidden space-y-3.5 rounded-[28px] bg-sheet p-5 lg:block"><h2 className="text-glass-heading">Request a correction</h2><CorrectionForm /></Card>}
    />
  );
});

interface Start { kind: (typeof correctionKinds)[number]; time: string; date: IsoDate }
function CorrectionSheet({ onClose, initial }: { onClose: () => void; initial?: Start }) {
  return <Sheet title="Request a correction" onClose={onClose}><CorrectionForm onDone={onClose} {...(initial && { initial })} /></Sheet>;
}

function CorrectionForm({ onDone, initial }: { onDone?: () => void; initial?: Start }) {
  const { view } = usePortal();
  const { go, busy, problem, errors } = useRun();
  const today = dayOf(view.now);
  const [date, setDate] = useState<string>(initial?.date ?? view.shifts.find((s) => s.out)?.date ?? today);
  const [kind, setKind] = useState<string>(initial?.kind ?? correctionKinds[0]);
  const [time, setTime] = useState(initial ? roundTime(initial.time) : view.shiftHours.to);
  const [note, setNote] = useState("");
  const send = async () => {
    const ok = await go({ type: "correct", date, kind, time, note } as TrainerAction, "Correction sent to the owner");
    if (ok) { setNote(""); onDone?.(); }
  };
  return (
    <>
      <p className="text-glass-note text-fg-muted">The owner reviews every correction. Your original scan stays in the audit history.</p>
      <Field look="above" label="Date" type="date" value={date} max={today} onChange={setDate} error={errors.date} />
      <Choice look="above" label="What happened" value={kind} onChange={setKind} options={correctionKinds} />
      <Field look="above" label={kind === "Forgot to check in" ? "Correct check-in time" : "Correct check-out time"} type="time" step={900} value={time} onChange={setTime} error={errors.time} />
      <Field look="above" label="Note for the owner (optional)" value={note} onChange={setNote} maxLength={300} />
      {problem && !Object.keys(errors).length && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Send to owner"}</Cta>
      {onDone && <Btn look="ghost" onClick={onDone}>Cancel</Btn>}
    </>
  );
}
/** The nearest earlier quarter hour, as the form's 15-minute steps need. */
const roundTime = (at: string) => { const m = Math.floor(minuteOf(at) / 15) * 15; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
