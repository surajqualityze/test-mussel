"use client";

import { useState } from "react";
import { describe, first, handle, sessionText, shortDay, timeOf, weekdayShort, when } from "@/features/trainer/format";
import { addDays } from "@/lib/iso-date";
import { BOOKING_DAYS, dayOf, slotsFor } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TrainerBooking, TrainerClient } from "@/services/contracts/trainer";
import type { IsoDate, IsoInstant } from "@/types/primitives";
import { noteVisibilities } from "@/types/trainer";
import { usePortal } from "./portal";
import { Btn, Cta, Icon, IconDisc, Note, Pill, Row } from "./ui/base";
import { Area, RadioCards } from "./ui/forms";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

// Sheets that more than one Trainer section opens.

/** Figma 05 "Add a note". */
export function NoteSheet({ client, onClose }: { client: TrainerClient; onClose: () => void }) {
  const { go, busy, problem, errors } = useRun();
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<(typeof noteVisibilities)[number]>("private");
  const name = first(client.name);
  return (
    <Sheet title={`Add a note for ${client.name}`} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{handle(client)}</p>
      <Area label="Note" value={text} onChange={setText} max={500} error={errors.text} />
      <h3 className="text-glass-note">Who can see this?</h3>
      <RadioCards label="Who can see this?" value={visibility} onChange={setVisibility} options={[{ value: "private", label: "Private", sub: "Only you" }, { value: "staff", label: "Staff", sub: "You and the gym owner" }, { value: "shared", label: `Shared with ${name}`, sub: `${name} sees it in the MuscleHub app` }]} />
      <Note icon="lock">Notes default to Private. Other trainers never see your notes. Avoid medical details; the gym’s policy applies.</Note>
      {problem && !errors.text && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "note", clientId: client.id, text, visibility }, "Note saved").then((ok) => ok && onClose())}>{busy ? "Saving…" : "Save note"}</Cta>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

/** Figma 05 "Contact". The number stays masked; the call opens the phone's dialler. */
export function ContactSheet({ client, onClose }: { client: TrainerClient; onClose: () => void }) {
  const name = first(client.name);
  const masked = `${client.phone.slice(0, 6)}••• ••${client.phone.slice(-3)}`;
  return (
    <Sheet title={`Contact ${client.name}`} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{handle(client)}</p>
      <div className="divide-y divide-divider">
        {client.phone ? <a href={`tel:${client.phone.replace(/\s/g, "")}`} className="flex items-center gap-3 py-3"><IconDisc name="phone" /><span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">Call</span><span className="block text-glass-caption text-fg-muted">{masked} · {name} shares this number with their trainer</span></span><Icon name="chevron-right" size={16} /></a> : <Row lead={<IconDisc name="phone" />} title="Call" sub={`${name} hasn’t given the gym a phone number`} />}
        <Row lead={<IconDisc name="mail" />} title="Email" sub={`Not shared by ${name}`} end={<Pill icon="lock">Hidden</Pill>} />
        <Row lead={<IconDisc name="announcement" />} title="In-app messages" sub="Not available yet. Planned for a later release." end={<Pill icon="clock">Coming later</Pill>} />
      </div>
      <Note>MuscleHub doesn’t have messaging yet, so nothing here sends a chat. Calls open your phone’s dialler. Demo numbers don’t connect.</Note>
      <Btn look="ghost" onClick={onClose}>Close</Btn>
    </Sheet>
  );
}

/** Up to three free times for one booking (Figma 05 "Request a change", 08 "Suggest another time"). The member picks. */
export function TimesSheet({ booking, onClose }: { booking: TrainerBooking; onClose: () => void }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const today = dayOf(view.now);
  // The booking's own time counts as free, so a nearby hour can be offered.
  const others = { ...view, bookings: view.bookings.filter((b) => b.id !== booking.id) };
  const days = Array.from({ length: BOOKING_DAYS + 1 }, (_, i) => addDays(today, i)).map((day) => ({ day, slots: slotsFor(day, others, view.now) })).filter((d) => d.slots.some((s) => s.state === "open" && s.start !== booking.start)).slice(0, 7);
  const [day, setDay] = useState<IsoDate | null>(() => (days.find((d) => d.day >= dayOf(booking.start)) ?? days[0])?.day ?? null);
  const [times, setTimes] = useState<IsoInstant[]>([]);
  const [message, setMessage] = useState("");
  const b = describe(booking, view);
  const name = b.clients.map((c) => first(c.name)).join(" and ");
  const pending = booking.status === "pending";
  const slots = days.find((d) => d.day === day)?.slots.filter((s) => s.state !== "unavailable") ?? [];
  const toggle = (t: IsoInstant) => setTimes((list) => (list.includes(t) ? list.filter((x) => x !== t) : list.length < 3 ? [...list, t].sort() : list));
  return (
    <Sheet title={pending ? "Suggest another time" : "Request a change"} onClose={onClose}>
      <p className="text-glass-note text-fg-muted">{pending ? `${b.names} asked for ${when(booking.start, view.now)}` : `${shortDay(dayOf(booking.start))} · ${timeOf(booking.start)} · ${sessionText(b)} with ${b.names}`}</p>
      {!day ? <Note tone="warning">You have no free times in the next {BOOKING_DAYS} days. Open more hours in Availability first.</Note> : <>
        <div role="group" aria-label="Day" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {days.map(({ day: d }) => <button key={d} type="button" aria-pressed={d === day} onClick={() => setDay(d)} className={cn("flex h-[60px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[18px] border text-glass-caption", d === day ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface text-fg-muted")}>{weekdayShort(d)}<span className="text-glass-body font-medium">{Number(d.slice(8))}</span></button>)}
        </div>
        <div role="group" aria-label="Times" className="grid grid-cols-3 gap-2">
          {slots.map((s) => {
            const on = times.includes(s.start);
            const open = s.state === "open" && s.start !== booking.start;
            return <button key={s.start} type="button" disabled={!open} aria-pressed={on} onClick={() => toggle(s.start)} className={cn("flex h-[60px] flex-col items-center justify-center rounded-[16px] border text-glass-body font-medium", on ? "cursor-pointer border-accent bg-accent text-accent-fg" : open ? "cursor-pointer border-border bg-surface-raised" : "border-border bg-slot-taken text-fg-subtle")}>{timeOf(s.start)}<span className="flex items-center gap-1 text-glass-caption font-normal">{on ? <><Icon name="check" size={12} />Selected</> : s.start === booking.start ? "Now" : open ? "Open" : <><Icon name="lock" size={12} />{s.state === "pending" ? "Requested" : "Booked"}</>}</span></button>;
          })}
        </div>
        <p className="text-glass-caption text-fg-muted">Choose up to 3 times. {times.length > 0 && `Chosen: ${times.map((t) => `${shortDay(dayOf(t))} ${timeOf(t)}`).join(", ")}.`}</p>
        <Area label={`Reason (${name} sees this)`} value={message} onChange={setMessage} max={300} rows={2} />
        <Note tone="info">{name} must accept before anything changes. Until then the booking stays {pending ? "Pending" : `at ${when(booking.start, view.now)}`}, and no session is used.</Note>
        {problem && <Note tone="danger" live>{problem}</Note>}
        <Cta disabled={busy || !times.length} onClick={() => void go({ type: "suggest", id: booking.id, times, message }, `Sent to ${name}`).then((ok) => ok && onClose())}>{busy ? "Sending…" : `Send to ${name}`}</Cta>
      </>}
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}
