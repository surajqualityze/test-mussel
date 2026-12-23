"use client";

import { useState, type ReactNode } from "react";
import { balanceOf, dayMonth, describe, duration, first, fullDate, handle, hoursText, longDay, midDay, midWhen, nextBooking, packName, plural, sessionSpan, sessionText, shortDay, timeOf, type Booked, until, weekdayShort, when } from "@/features/trainer/format";
import { onDay } from "@/features/trainer/agenda";
import { bookingChecks, dayOf, endOf, EXPIRY_HOURS, HOUR, isLate, isOpen, MINUTE, NO_SHOW_MINUTES, NOTICE_HOURS, rangesFor, usesSession } from "@/lib/trainer/rules";
import type { TrainerBooking, TrainerView } from "@/services/contracts/trainer";
import { declineReasons } from "@/types/trainer";
import { usePortal } from "./portal";
import { StatusPill } from "./rows";
import { NoteSheet, TimesSheet } from "./sheets";
import { Avatar, Btn, Card, Checklist, Cta, IconDisc, KV, List, Note, Pill, Row, Section, StateCard, Title } from "./ui/base";
import { Chips, Field } from "./ui/forms";
import { Page } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

type Open = "decline" | "suggest" | "cancel" | "complete" | "no-show" | "note" | null;

/** One booking in every state: request, confirmed, ready to close, closed (Figma 08). */
export function BookingDetail({ booking }: { booking: TrainerBooking | undefined }) {
  const { view } = usePortal();
  const [open, setOpen] = useState<Open>(null);
  const [result, setResult] = useState<"confirmed" | "completed" | null>(null);
  if (!booking) return <Page title="Booking" back="/trainer/bookings"><StateCard icon="attendance" title="This booking isn’t here" actions={<Btn href="/trainer/bookings">See your bookings</Btn>}><p>It may belong to another trainer, or the link is out of date.</p></StateCard></Page>;
  const b = describe(booking, view);
  const close = () => setOpen(null);
  const sheets = (
    <>
      {open === "decline" && <DeclineSheet booking={booking} onClose={close} />}
      {open === "suggest" && <TimesSheet booking={booking} onClose={close} />}
      {open === "note" && <NoteSheet client={b.clients[0]!} onClose={close} />}
      {(open === "complete" || open === "no-show") && <CloseSheet b={b} kind={open} onClose={close} onDone={() => { close(); if (open === "complete") setResult("completed"); }} />}
      {open === "cancel" && <CancelSheet b={b} onClose={close} />}
    </>
  );
  if (result) return <><Result b={b} kind={result} back={() => setResult(null)} note={() => setOpen("note")} />{sheets}</>;
  return (
    <Page pane="Booking details" title={booking.status === "pending" ? "Booking request" : "Booking"} back="/trainer/bookings">
      <Hero b={b} view={view} />
      <List>{b.clients.map((c) => <Row key={c.id} href={`/trainer/clients/${c.id}`} lead={<Avatar name={c.name} />} title={c.name} sub={`${handle(c)} · ${packName(b.pack)}`} />)}</List>
      {booking.status === "pending" ? <Request b={b} open={setOpen} confirmed={() => setResult("confirmed")} /> : booking.status === "confirmed" ? <Confirmed b={b} open={setOpen} /> : <Closed b={b} />}
      {sheets}
    </Page>
  );
}

function Hero({ b: { booking }, view }: { b: Booked; view: TrainerView }) {
  const day = dayOf(booking.start);
  const today = day === dayOf(view.now);
  const now = Date.parse(view.now);
  const start = Date.parse(booking.start);
  const failed = booking.status === "pending" && bookingChecks(booking, view, view.now).filter((c) => !c.ok);
  let pills: ReactNode;
  if (booking.status === "pending") pills = failed && failed.length ? <Pill tone="danger" icon="alert">{failed.some((c) => c.key === "clash") ? "Clash" : "Can’t confirm"}</Pill> : <Pill tone="warning" icon="clock">Pending · needs you</Pill>;
  else if (booking.status !== "confirmed") pills = <><StatusPill booking={booking} /><Pill>{usesSession(booking) ? "1 session used" : "No session used"}</Pill></>;
  else if (now < start) pills = <><StatusPill booking={booking} /><Pill icon="clock">Starts {until(booking.start, view.now)}</Pill></>;
  else pills = <>{now >= endOf(booking) ? <Pill icon="clock">Ended</Pill> : <Pill tone="warning" icon="clock">Started {duration(now - start)} ago</Pill>}{booking.checkedIn ? <Pill tone="success">Checked in {timeOf(booking.checkedIn)}</Pill> : <Pill tone="danger" icon="alert">No check-in</Pill>}</>;
  return (
    <Card tone="strong" className="space-y-2.5">
      <p className="text-glass-overline text-fg-overline uppercase">{today ? `Today · now ${timeOf(view.now)}` : longDay(day).replace(" ", ", ")}</p>
      <p className="text-glass-number">{sessionSpan(booking.start)}</p>
      <div className="flex flex-wrap gap-2">{pills}</div>
    </Card>
  );
}

function Request({ b, open, confirmed }: { b: Booked; open: (o: Open) => void; confirmed: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const { booking, pack, clients } = b;
  const day = dayOf(booking.start);
  const checks = bookingChecks(booking, view, view.now);
  const ok = Object.fromEntries(checks.map((c) => [c.key, c.ok]));
  const clash = checks.find((c) => c.clash)?.clash;
  const use = balanceOf(pack, view);
  const nearest = onDay(day, view).filter((x) => x.id !== booking.id && x.status === "confirmed").map((x) => `${describe(x, view).names}, ${timeOf(x.start)}`)[0];
  const lapse = new Date(Date.parse(booking.start) - EXPIRY_HOURS * HOUR).toISOString();
  const good = checks.every((c) => c.ok);
  const movable = !ok.hours || !ok.leave || !ok.clash;
  const state = (yes: boolean | undefined) => (yes ? "yes" : "warn") as "yes" | "warn";
  const name = clients.map((c) => first(c.name)).join(" and ");
  return (
    <>
      <Section title="Checks">
        <Card>
          <Checklist items={[
            ...(clients.length > 1 ? [{ state: "yes" as const, text: "Both members are on the request", sub: "Two separate accounts; each confirmed their place" }] : []),
            { state: state(ok.hours && ok.leave), text: ok.leave ? (ok.hours ? "Inside your availability" : "Outside your availability") : "You have approved time off", sub: `${weekdayShort(day)} ${hoursText(rangesFor(day, view.week))}` },
            { state: state(ok.clash), text: clash ? "Clashes with a confirmed booking" : "No clash with other bookings", sub: clash ? `${describe(clash, view).names}, ${sessionSpan(clash.start)}` : nearest ? `Also that day: ${nearest}` : "Nothing else confirmed that day" },
            { state: state(ok.expiry), text: ok.expiry ? `Package ${pack.id} is valid on ${dayMonth(day)}` : `Package ${pack.id} ends ${shortDay(pack.expires)}`, sub: ok.expiry ? `Valid until ${fullDate(pack.expires)}` : "This session is after the expiry date" },
            { state: state(ok.sessions), text: ok.sessions ? "Sessions available" : "No sessions left to book", sub: `${use.left} left · ${use.booked} already booked · ${use.free} free to book` },
            { state: "wait", text: `Requested ${midWhen(booking.requested, view.now)}`, sub: `Expires ${midWhen(lapse, view.now)} if you don’t answer` },
          ]} />
        </Card>
      </Section>
      {!ok.expiry || !ok.sessions ? <Note>{name} can renew at the desk. Once reception records the payment, they can request this time again.</Note> : <Note>When the session happens: completed, a late cancellation (under {NOTICE_HOURS} h) or a no-show uses 1 session{clients.length > 1 && ` from the shared pool of ${pack.sessions}`}.</Note>}
      {booking.suggested.length > 0 && <Note tone="info" icon="clock">You suggested {booking.suggested.map((t) => when(t, view.now)).join(" · ")}. Waiting for {name}.</Note>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={!good || busy} onClick={() => void go({ type: "confirm", id: booking.id }).then((done) => done && confirmed())}>{busy ? "Confirming…" : "Confirm booking"}</Cta>
      <Btn look={movable ? "white" : "glass"} onClick={() => open("suggest")}>Suggest another time</Btn>
      <Btn look="ghost" onClick={() => open("decline")}>Decline</Btn>
    </>
  );
}

function Confirmed({ b, open }: { b: Booked; open: (o: Open) => void }) {
  const { view } = usePortal();
  const { booking, pack, clients } = b;
  const now = Date.parse(view.now);
  const start = Date.parse(booking.start);
  const use = balanceOf(pack, view);
  const name = clients.map((c) => first(c.name)).join(" and ");
  const started = now >= start;
  const noShowAt = start + NO_SHOW_MINUTES * MINUTE;
  const cutoff = new Date(start - NOTICE_HOURS * HOUR).toISOString();
  const missed = started && !booking.checkedIn;
  return (
    <>
      <Card className="py-1"><dl className="divide-y divide-divider">
        <KV label="Package">{pack.id} · {sessionText(b).toLowerCase()}</KV>
        {started ? <><KV label="Balance now">{use.left} left</KV>{!missed && <KV label="After closing">{use.left - 1} left</KV>}<KV label="Check-in">{booking.checkedIn ? `${timeOf(booking.checkedIn)} at the desk` : "None recorded at the desk"}</KV>{missed && <KV label="No-show allowed from">{timeOf(new Date(noShowAt).toISOString())} ({NO_SHOW_MINUTES} min after start)</KV>}</>
          : <><KV label="Balance">{use.left} left · {use.booked} booked</KV><KV label="Confirmed">by you{booking.decided && `, ${midDay(dayOf(booking.decided), view.now)}`}</KV><KV label="Free to cancel until">{when(cutoff, view.now)}{isLate(booking.start, view.now) && " (passed)"}</KV></>}
      </dl></Card>
      {booking.suggested.length > 0 && <Note tone="info" icon="clock">You asked to move this to {booking.suggested.map((t) => when(t, view.now)).join(" or ")}. It stays as booked until {name} accepts.</Note>}
      {started ? (
        <>
          <Note {...(!missed && { tone: "info" as const })}>{missed ? `If ${name} trained but forgot to scan, mark it complete instead; the owner sees that there was no check-in.` : `${name} checked in at the desk, so no-show isn’t available. Closing the session uses 1 from the package; they see it straight away.`}</Note>
          {missed ? <><Btn disabled={now < noShowAt} onClick={() => open("no-show")}>Mark no-show</Btn><Btn look="ghost" onClick={() => open("complete")}>Mark complete anyway</Btn></> : <><Cta onClick={() => open("complete")}>Mark complete</Cta><Btn look="glass" disabled>Mark no-show</Btn></>}
          <Btn look="glass" href={`/trainer/workouts/live/${booking.id}`}>Open live session</Btn>
        </>
      ) : (
        <>
          <Note>If you cancel, no session is used, even this late: the rule protects members when the trainer cancels.</Note>
          {start - now <= HOUR && <Cta href={`/trainer/workouts/live/${booking.id}`}>Open session</Cta>}
          <Btn look="glass" onClick={() => open("suggest")}>Request a new time</Btn>
          <Btn look="ghost" onClick={() => open("cancel")}>Cancel booking</Btn>
        </>
      )}
    </>
  );
}

function Closed({ b }: { b: Booked }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const { booking, pack, clients } = b;
  const used = usesSession(booking);
  const { left } = balanceOf(pack, view);
  const name = clients.map((c) => first(c.name)).join(" and ");
  const rule = { completed: "Completed session uses 1", no_show: "No-show uses 1", cancelled_late: "Under 12 h: 1 used", cancelled_early: "12 h or more ahead: none used", cancelled_by_trainer: "Cancelled by you: none used", declined: "Declined: none used", expired: "Not answered: none used", pending: "", confirmed: "" }[booking.status];
  const who = booking.status === "cancelled_late" || booking.status === "cancelled_early" ? ["Cancelled by", name] : booking.status === "expired" ? ["Lapsed", "Automatically"] : [booking.status === "declined" ? "Declined by" : booking.status === "cancelled_by_trainer" ? "Cancelled by" : "Marked by", "You"];
  return (
    <>
      <Card className="py-1"><dl className="divide-y divide-divider">
        <KV label="Package">{pack.id}{used && ` · ${sessionText(b).toLowerCase()}`}</KV>
        <KV label="Rule applied">{rule}</KV>
        <KV label={who[0]}>{who[1]}{booking.decided && `, ${when(booking.decided, view.now)}`}</KV>
        {booking.reason && <KV label={`Reason (${name} sees this)`}>{booking.reason}</KV>}
        {booking.message && <KV label="Message">{booking.message}</KV>}
        {booking.checkedIn && <KV label="Check-in">{timeOf(booking.checkedIn)} at the desk</KV>}
        <KV label={`${pack.id} balance now`}>{left} left</KV>
        {used && <KV label="Review">{booking.review ? "Sent to the owner" : "None requested"}</KV>}
      </dl></Card>
      {left === 0 && used && <Note tone="warning">{name} has no sessions left on this package, so new bookings are paused until they renew at the desk.</Note>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      {used && !booking.review && <Btn look="ghost" disabled={busy} onClick={() => void go({ type: "review", id: booking.id }, "Sent to the owner")}>Ask the owner to correct this</Btn>}
    </>
  );
}

function Result({ b, kind, back, note }: { b: Booked; kind: "confirmed" | "completed"; back: () => void; note: () => void }) {
  const { view } = usePortal();
  const use = balanceOf(b.pack, view);
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  const next = nextBooking(b.pack, view);
  const confirmed = kind === "confirmed";
  return (
    <Page title="Booking" back="/trainer/bookings" close>
      <Card tone="strong" role="status" className="flex flex-col items-center gap-3 rounded-[32px] p-[22px] text-center">
        <IconDisc name="check" size={64} tone="success" />
        <Title light={confirmed ? "Booking" : "Session"} bold={confirmed ? "confirmed" : "complete"} />
        <p className="text-glass-lead text-fg-muted">{confirmed ? `${name} sees it as Confirmed in the app. No session is used until the session happens.` : `Session ${b.number} is recorded for ${name}. ${b.pack.id} now has ${plural(use.left, "session")} left.`}</p>
        <dl className="w-full divide-y divide-divider">
          {confirmed ? <><KV label="Client">{b.names}</KV><KV label="When">{when(b.booking.start, view.now)}</KV><KV label="Package">{b.pack.id} · {sessionText(b).toLowerCase()}</KV><KV label="Balance">{use.left} left · {use.booked} booked</KV></>
            : <><KV label="Used">{use.used} of {b.pack.sessions}</KV><KV label="Left">{use.left}</KV><KV label="Next">{next && isOpen(next) ? when(next.start, view.now) : "Nothing booked"}</KV></>}
        </dl>
        <Btn href={confirmed ? "/trainer/bookings" : "/trainer/schedule"}>{confirmed ? "Back to requests" : "Back to schedule"}</Btn>
        {confirmed ? <Btn look="ghost" onClick={back}>View booking</Btn> : <Btn look="ghost" onClick={note}>Add a note</Btn>}
      </Card>
    </Page>
  );
}

/** Figma 08 "Decline Sara's request?". */
export function DeclineSheet({ booking, onClose }: { booking: TrainerBooking; onClose: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [reason, setReason] = useState<(typeof declineReasons)[number]>(declineReasons[0]);
  const [message, setMessage] = useState("");
  const b = describe(booking, view);
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  return (
    <Sheet title={`Decline ${name}’s request?`} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{when(booking.start, view.now)} · {b.handles}</p>
      <h3 className="text-glass-label text-fg-muted">Reason ({name} sees this)</h3>
      <Chips label="Reason" value={reason} onChange={setReason} options={declineReasons.map((r) => [r, r] as const)} />
      <Field label="Message (optional)" value={message} onChange={setMessage} maxLength={300} />
      <Note>No session is used. {name} is notified and can request another time.</Note>
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Btn look="danger" disabled={busy} onClick={() => void go({ type: "decline", id: booking.id, reason, message }, "Request declined").then((ok) => ok && onClose())}>Decline request</Btn>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

function CloseSheet({ b, kind, onClose, onDone }: { b: Booked; kind: "complete" | "no-show"; onClose: () => void; onDone: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const { left } = balanceOf(b.pack, view);
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  const complete = kind === "complete";
  const run = () => void go({ type: kind, id: b.booking.id }, complete ? undefined : "Marked as a no-show").then((ok) => ok && onDone());
  return (
    <Sheet title={complete ? `Mark session ${b.number} complete?` : `Mark ${name} as a no-show?`} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{b.names} · {b.handles} · {when(b.booking.start, view.now)}</p>
      <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Rule">{complete ? "Completed session uses 1" : "No-show uses 1 (owner setting)"}</KV><KV label={`${b.pack.id} balance`}>{left} → {Math.max(0, left - 1)} left</KV><KV label="Check-in"><span className={b.booking.checkedIn ? "text-success" : "text-danger-text"}>{b.booking.checkedIn ? `${timeOf(b.booking.checkedIn)} at the desk` : "None recorded"}</span></KV></dl></Card>
      {complete ? <Note tone="info">{name} sees this in their history straight away. Mistakes are corrected by the owner, never deleted.</Note> : <Note tone="warning">{name} is notified with the rule that was applied and can ask the owner to review it.</Note>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      {complete ? <Cta disabled={busy} onClick={run}>Mark complete</Cta> : <Btn look="danger" disabled={busy} onClick={run}>Mark as no-show</Btn>}
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

function CancelSheet({ b, onClose }: { b: Booked; onClose: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem, errors } = useRun();
  const [reason, setReason] = useState("");
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  return (
    <Sheet title={`Cancel ${name}’s session?`} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{b.names} · {b.handles} · {when(b.booking.start, view.now)}</p>
      <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Rule">Cancelled by you: none used</KV><KV label={`${b.pack.id} balance`}>Stays at {balanceOf(b.pack, view).left} left</KV></dl></Card>
      <Field look="above" label={`Reason (${name} sees it)`} value={reason} onChange={setReason} maxLength={300} error={errors.reason} placeholder="For example, covering a class" />
      <Note>{name} is notified and can pick another time. The booking stays in history as “Cancelled by trainer”.</Note>
      {problem && !errors.reason && <Note tone="danger" live>{problem}</Note>}
      <Btn look="danger" disabled={busy || !reason.trim()} onClick={() => void go({ type: "cancel", id: b.booking.id, reason }, "Session cancelled").then((ok) => ok && onClose())}>Cancel booking</Btn>
      <Btn look="ghost" onClick={onClose}>Keep booking</Btn>
    </Sheet>
  );
}
