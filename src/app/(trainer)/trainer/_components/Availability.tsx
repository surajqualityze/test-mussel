"use client";

import { useState } from "react";
import { describe, hoursText, sessionText, shortDay, timeOf, weekdayShort, WEEKDAYS, when } from "@/features/trainer/format";
import { addDays, isoWeekday } from "@/lib/iso-date";
import { BOOKING_DAYS, dayOf, EXPIRY_HOURS, insideHours, isOff, isOpen, minuteOf, NOTICE_HOURS, rangeProblem, SESSION_MINUTES, slotsFor, type Slot } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TimeOff as Leave, TimeRange, TrainerAction, TrainerView } from "@/services/contracts/trainer";
import { portalScreen, usePortal } from "./portal";
import { Faces, StatusPill } from "./rows";
import { Btn, Card, Cta, Icon, IconDisc, KV, List, Note, Pill, RoundButton, Row, Section, StateCard } from "./ui/base";
import { Field, Toggle } from "./ui/forms";
import { Page, Split } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

const usual: TimeRange[] = [{ from: "06:30", to: "11:00" }, { from: "17:00", to: "20:30" }];

/** Weekly hours, the gym's booking rules and leave (Figma 07; tablet 539:65698 shows the member view beside them). */
export const Availability = portalScreen(function AvailabilityScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <Split
      left={
        <Page title="Availability" back="/trainer/schedule" wide>
          <p className="text-glass-note text-fg-muted">When members can request personal training with you. Your gym shift is set separately by the owner.</p>
          <Section title="Weekly hours">
            <List>
              {WEEKDAYS.map((name, day) => {
                const ranges = view.week[day]!;
                return (
                  <div key={name} className="flex items-center gap-3 py-2">
                    <button type="button" onClick={() => setEditing(day)} className="min-w-0 flex-1 cursor-pointer py-1 text-left"><span className="block text-glass-body font-medium">{name}</span><span className={cn("block text-glass-caption", ranges.length ? "text-fg-muted" : "text-fg-subtle")}>{hoursText(ranges)}</span></button>
                    {/* Turning a day off asks first when it has hours, because they would be lost. */}
                    <Toggle label={`${name} open`} checked={ranges.length > 0} onChange={(on) => (on && !busy ? void go({ type: "hours", day, ranges: usual }, `${name} is open`) : setEditing(day))} />
                    <button type="button" aria-label={`Edit ${name}`} onClick={() => setEditing(day)} className="-mr-3 grid size-11 cursor-pointer place-items-center rounded-full text-fg-muted hover:bg-surface"><Icon name="chevron-right" size={16} /></button>
                  </div>
                );
              })}
            </List>
          </Section>
          {problem && <Note tone="danger" live>{problem}</Note>}
          <Section title="Booking rules">
            <Card className="py-1"><dl className="divide-y divide-divider">
              <KV label="Session length" icon="lock">{SESSION_MINUTES} min</KV><KV label="Members book up to" icon="lock">{BOOKING_DAYS} days ahead</KV><KV label="Minimum notice" icon="lock">{NOTICE_HOURS} hours</KV><KV label="Requests expire" icon="lock">{EXPIRY_HOURS} h before start</KV><KV label="Break between sessions" icon="lock">None</KV>
            </dl></Card>
            <p className="px-0.5 text-glass-caption text-fg-muted">The gym owner sets these rules for every trainer.</p>
          </Section>
          <List>
            <Row href="/trainer/schedule/time-off" lead={<IconDisc name="snowflake" />} title="Time off and leave" sub={leaveSummary(view)} />
          </List>
          <List className="lg:hidden">
            <Row href="/trainer/schedule/slots" lead={<IconDisc name="eye" />} title="See what members see" sub="Your open slots, day by day" />
          </List>
          {editing !== null && <EditDay key={editing} day={editing} onClose={() => setEditing(null)} />}
        </Page>
      }
      right={<div className="space-y-4 max-lg:hidden"><h2 className="text-glass-section">What members see</h2><SlotPreview view={view} /></div>}
    />
  );
});
function leaveSummary(view: TrainerView) {
  const waiting = view.timeOff.filter((t) => t.status === "waiting").length;
  return waiting ? `${waiting} waiting for the owner` : "Ask the owner for days off";
}

const problems = { order: "Each range must end after it starts.", short: "A range needs at least 60 minutes, the length of one session.", overlap: "These ranges overlap. Merge them or change one.", gym: "Stay inside gym opening hours, 5:30 am – 10:30 pm." };

function EditDay({ day, onClose }: { day: number; onClose: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const name = WEEKDAYS[day]!;
  const [on, setOn] = useState(view.week[day]!.length > 0);
  const [ranges, setRanges] = useState<TimeRange[]>(() => (view.week[day]!.length ? view.week[day]! : usual).map((r) => ({ ...r })));
  const next = on ? ranges : [];
  const wrong = rangeProblem(next);
  const change = (i: number, part: Partial<TimeRange>) => setRanges(ranges.map((r, n) => (n === i ? { ...r, ...part } : r)));
  const week = view.week.map((w, i) => (i === day ? next : w));
  const outside = view.bookings.filter((b) => b.status === "confirmed" && b.start > view.now && isoWeekday(dayOf(b.start)) - 1 === day && !insideHours(b.start, { week })).map((b) => describe(b, view));
  const addRange = () => {
    const last = ranges.reduce((m, r) => (r.to > m ? r.to : m), "05:30");
    const from = last < "21:30" ? last : "05:30";
    setRanges([...ranges, { from, to: `${String(Number(from.slice(0, 2)) + 1).padStart(2, "0")}${from.slice(2)}` }]);
  };
  return (
    <Sheet title={`${name} hours`} hideTitle onClose={onClose}>
      <div className="flex items-center justify-between"><h2 className="text-glass-heading">{name}</h2><Toggle label={`${name} open`} checked={on} onChange={(v) => { setOn(v); if (v && !ranges.length) setRanges(usual); }} /></div>
      {on ? ranges.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <Field label="From" type="time" step={900} value={r.from} onChange={(from) => change(i, { from })} className={cn("flex-1", wrong && "[&_[data-field]]:border-danger")} />
          <Field label="To" type="time" step={900} value={r.to} onChange={(to) => change(i, { to })} className={cn("flex-1", wrong && "[&_[data-field]]:border-danger")} />
          <RoundButton icon="close" label={`Remove range ${i + 1}`} onClick={() => { const left = ranges.filter((_, n) => n !== i); setRanges(left); if (!left.length) setOn(false); }} />
        </div>
      )) : <p className="text-glass-note text-fg-muted">{name} is a day off. Members can’t request it.</p>}
      {on && ranges.length < 4 && <button type="button" onClick={addRange} className="flex min-h-11 cursor-pointer items-center gap-2.5 self-start rounded-full px-1.5 text-glass-lead"><Icon name="plus" size={16} />Add a range</button>}
      {wrong && <p role="alert" className="flex gap-2 text-glass-note text-danger-text"><Icon name="alert" size={16} />{problems[wrong]}</p>}
      {outside.length > 0 && <Note tone="warning">{outside.length === 1 ? "1 booking falls" : `${outside.length} bookings fall`} outside the new hours: {outside.map((b) => `${b.names}, ${shortDay(dayOf(b.booking.start))}, ${timeOf(b.booking.start)}`).join("; ")}. {outside.length === 1 ? "It stays" : "They stay"} booked. You can keep {outside.length === 1 ? "it" : "them"} or ask to move; nothing is cancelled automatically.</Note>}
      {!wrong && on && <Note>Times must sit inside gym opening hours (5:30 am – 10:30 pm, demo), in 15-minute steps. Members see 60-minute slots that fit inside each range.</Note>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={!!wrong || busy} onClick={() => void go({ type: "hours", day, ranges: next }, `${name} saved`).then((ok) => ok && onClose())}>Save {name}</Cta>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

const parts = [["Before 6 AM", 0, 360], ["6 AM – 9 AM", 360, 540], ["9 AM – 12 PM", 540, 720], ["12 PM – 3 PM", 720, 900], ["3 PM – 6 PM", 900, 1080], ["6 PM – 9 PM", 1080, 1260], ["After 9 PM", 1260, 1440]] as const;
const slotLook = { open: ["bg-surface-raised border-border-strong", "Open", null], booked: ["bg-slot-taken border-border text-fg-subtle", "Booked", "lock"], pending: ["bg-warning-bg border-warning text-warning-text", "Pending", "clock"], unavailable: ["border-dashed border-border-strong text-fg-subtle", "Unavailable", "close"] } as const;

/** A day's slots exactly as members see them, without names. */
function SlotPreview({ view }: { view: TrainerView }) {
  const today = dayOf(view.now);
  const days = Array.from({ length: 5 }, (_, i) => addDays(today, i));
  const [day, setDay] = useState(days[1]!);
  const slots = slotsFor(day, view, view.now);
  const tile = (s: Slot) => { const [style, label, icon] = slotLook[s.state]; return <li key={s.start} className={cn("flex h-[60px] flex-col items-center justify-center rounded-[16px] border text-glass-body font-medium", style)}>{timeOf(s.start)}<span className="flex items-center gap-1 text-glass-caption font-normal">{icon && <Icon name={icon} size={12} />}{label}</span></li>; };
  return (
    <>
      <Pill tone="info" icon="eye">Preview of the member view</Pill>
      <p className="text-glass-note text-fg-muted">This is how members see your availability when they request a session.</p>
      <div role="group" aria-label="Day" className="flex gap-1.5">{days.map((d) => <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)} className={cn("flex h-[54px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-center rounded-[16px] border text-glass-body font-medium", d === day ? "border-accent bg-accent text-accent-fg" : "border-border-strong bg-surface")}>{Number(d.slice(8))}<span className={cn("text-glass-caption font-normal uppercase", d !== day && "text-fg-muted")}>{weekdayShort(d)}</span></button>)}</div>
      {slots.length ? parts.map(([label, from, to]) => { const rows = slots.filter((s) => minuteOf(s.start) >= from && minuteOf(s.start) < to); return rows.length > 0 && <section key={label} className="space-y-2"><h3 className="text-glass-body font-medium">{label}</h3><ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">{rows.map(tile)}</ul></section>; })
        : <StateCard icon="attendance" title={`No open slots on ${shortDay(day)}`}><p>{isOff(day, view) ? "You have approved time off." : "This day is outside your availability."}</p></StateCard>}
      <Card className="py-3"><dl className="space-y-1.5 text-glass-caption">{[["Available", "Open for a request"], ["Booked", "Taken; members don’t see who"], ["Pending", "Someone has requested it"], ["Unavailable", `Too soon: members need ${NOTICE_HOURS} hours’ notice`]].map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-glass-note">{k}</dt><dd className="pt-px text-fg-muted">· {v}</dd></div>)}</dl></Card>
    </>
  );
}
export const OpenSlots = portalScreen(function OpenSlotsScreen() {
  const { view } = usePortal();
  return <Page title="Your open slots" back="/trainer/schedule/availability"><SlotPreview view={view} /></Page>;
});

const leaveDays = (t: Pick<Leave, "from" | "to">) => (t.from === t.to ? shortDay(t.from) : `${shortDay(t.from)} – ${shortDay(t.to)}`);
const affected = (from: string, to: string, view: TrainerView) => view.bookings.filter((b) => isOpen(b) && b.start > view.now && dayOf(b.start) >= from && dayOf(b.start) <= to).sort((a, b) => a.start.localeCompare(b.start));

/** Leave requests go to the owner; nothing changes until they answer (Figma 07). */
export const TimeOff = portalScreen(function TimeOffScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [asking, setAsking] = useState(false);
  const today = dayOf(view.now);
  const current = view.timeOff.filter((t) => t.status !== "withdrawn" && t.to >= today);
  const past = view.timeOff.filter((t) => t.status === "withdrawn" || t.to < today);
  const line = (t: Leave) => { const n = affected(t.from, t.to, view).length; return `${t.reason}${t.to >= today ? ` · ${n ? `${n} booking${n === 1 ? "" : "s"} affected` : "no bookings affected"}` : ""}`; };
  return (
    <Page title="Time off and leave" back="/trainer/schedule/availability">
      <p className="text-glass-note text-fg-muted">Leave needs the owner’s approval. Members can’t request sessions on approved days off.</p>
      <Section title="Requests">
        {current.length ? <List>{current.map((t) => <div key={t.id} className="pb-1"><Row lead={<IconDisc name="snowflake" />} title={leaveDays(t)} sub={line(t)} end={t.status === "waiting" ? <Pill tone="warning" icon="clock">Waiting for owner</Pill> : <Pill tone="success" icon="check">Approved</Pill>} />{t.status === "waiting" && <Btn look="ghost" className="h-11" disabled={busy} onClick={() => void go({ type: "withdraw-leave", id: t.id }, "Request withdrawn")}>Withdraw request</Btn>}</div>)}</List> : <Card><p className="text-glass-note text-fg-muted">No time off coming up.</p></Card>}
      </Section>
      {past.length > 0 && <Section title="Past"><List>{past.map((t) => <Row key={t.id} lead={<IconDisc name={t.status === "withdrawn" ? "close" : "check"} />} title={leaveDays(t)} sub={line(t)} end={t.status === "withdrawn" ? <Pill>Withdrawn</Pill> : t.status === "waiting" ? <Pill>Not answered</Pill> : <Pill icon="check">Approved</Pill>} />)}</List></Section>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Btn onClick={() => setAsking(true)}>Request time off</Btn>
      {asking && <LeaveSheet onClose={() => setAsking(false)} />}
    </Page>
  );
});

function LeaveSheet({ onClose }: { onClose: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem, errors } = useRun();
  const today = dayOf(view.now);
  const [from, setFrom] = useState<string>(addDays(today, 7));
  const [to, setTo] = useState<string>(addDays(today, 7));
  const [reason, setReason] = useState("");
  const hit = from <= to ? affected(from, to, view) : [];
  return (
    <Sheet title="Request time off" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2"><Field label="From" type="date" min={today} value={from} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} error={errors.from} /><Field label="To" type="date" min={from} value={to} onChange={setTo} error={errors.to} /></div>
      <Field label="Reason (owner only)" value={reason} onChange={setReason} maxLength={120} error={errors.reason} placeholder="For example, family event" />
      <h3 className="text-glass-heading">Bookings affected</h3>
      {hit.length ? <div className="max-h-56 divide-y divide-divider overflow-y-auto">{hit.map((b) => { const d = describe(b, view); return <Row key={b.id} lead={<Faces names={d.clients.map((c) => c.name)} />} title={d.names} sub={`${when(b.start, view.now)} · ${sessionText(d)}`} end={<StatusPill booking={b} />} />; })}</div> : <p className="text-glass-note text-fg-muted">No bookings on these days.</p>}
      <Note tone="info">Nothing changes until the owner approves.{hit.length > 0 && ` Then you’ll be asked to move or cancel ${hit.length === 1 ? "this booking" : "these bookings"}; your clients are told only at that point, and no session is used.`}</Note>
      {problem && !Object.keys(errors).length && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "leave", from, to, reason } as TrainerAction, "Sent to the owner").then((ok) => ok && onClose())}>{busy ? "Sending…" : "Send to owner"}</Cta>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}
