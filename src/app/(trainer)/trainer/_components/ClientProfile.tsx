"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { balanceOf, dayMonth, describe, duration, first, fullDate, handle, midDay, monthYear, nextBooking, packName, packOf, plural, relativeDay, timeOf, weekdayShort, when } from "@/features/trainer/format";
import { clientState, dayOf, HOUR, isOpen, isLate, usesSession } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TrainerBooking, TrainerClient, TrainerView } from "@/services/contracts/trainer";
import { portalScreen, usePortal } from "./portal";
import { ClientPill, meterTone, StatusPill } from "./rows";
import { ContactSheet, NoteSheet, TimesSheet } from "./sheets";
import { Avatar, Btn, Card, Icon, IconDisc, KV, List, Meter, Note, Pill, Row, Section, StateCard, type TrainerIconName } from "./ui/base";
import { CategoryDot } from "./ui/category";
import { Chips } from "./ui/forms";
import { Page } from "./ui/layout";
import { useRun } from "./use-run";

const bookingsOf = (client: TrainerClient, view: TrainerView) => {
  const packs = view.packs.filter((p) => p.clientIds.includes(client.id)).map((p) => p.id);
  return view.bookings.filter((b) => packs.includes(b.packId)).sort((a, b) => b.start.localeCompare(a.start));
};

function DateCol({ booking, view }: { booking: TrainerBooking; view: TrainerView }) {
  const day = dayOf(booking.start);
  const near = day === dayOf(view.now);
  return <span className="w-14 shrink-0"><span className="block text-glass-body font-medium">{near ? "Today" : weekdayShort(day)}</span>{!near && <span className="block text-glass-caption text-fg-subtle">{dayMonth(day)}</span>}</span>;
}

/** One line on how a finished booking ended and what it used (C-71). */
export function outcomeText(b: TrainerBooking): string {
  const used = usesSession(b) ? "1 used" : "none used";
  switch (b.status) {
    case "completed": return b.checkedIn ? `Completed · checked in ${timeOf(b.checkedIn)}` : "Completed";
    case "no_show": return `No-show at ${timeOf(b.start)} · ${used}`;
    case "cancelled_late": return `Cancelled ${b.decided ? `${duration(Math.max(0, Date.parse(b.start) - Date.parse(b.decided)))} before` : "late"} · ${used}`;
    case "cancelled_early": return `Cancelled more than 12 h ahead · ${used}`;
    case "cancelled_by_trainer": return `Cancelled by you${b.reason ? ` (${b.reason.toLowerCase()})` : ""} · ${used}`;
    case "declined": return `Declined${b.reason ? `: ${b.reason}` : ""} · ${used}`;
    case "expired": return `Not answered in time · ${used}`;
    default: return b.focus;
  }
}

function SessionRow({ booking, view }: { booking: TrainerBooking; view: TrainerView }) {
  const b = describe(booking, view);
  return <Row href={`/trainer/bookings/${booking.id}`} lead={<DateCol booking={booking} view={view} />} title={`Session ${b.number} · ${timeOf(booking.start)}`} sub={isOpen(booking) ? (booking.status === "pending" ? "Requested · needs your confirmation" : booking.focus) : outcomeText(booking)} end={<StatusPill booking={booking} />} />;
}

/** Everything a trainer may see about one client (Figma 05; no payments or staff notes: TR-2). */
export function ClientProfile({ client }: { client: TrainerClient }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [sheet, setSheet] = useState<"note" | "contact" | "change" | null>(null);
  const today = dayOf(view.now);
  const pack = packOf(client, view);
  const use = pack && balanceOf(pack, view);
  const state = clientState(client, view, today);
  const buddy = pack && view.clients.find((c) => c.id !== client.id && pack.clientIds.includes(c.id));
  const all = bookingsOf(client, view);
  const upcoming = all.filter((b) => isOpen(b) && Date.parse(b.start) + HOUR > Date.parse(view.now)).reverse();
  const past = all.filter((b) => !isOpen(b) || Date.parse(b.start) + HOUR <= Date.parse(view.now));
  const missed = all.filter((b) => ["no_show", "cancelled_late", "cancelled_early", "cancelled_by_trainer"].includes(b.status));
  const done = all.filter((b) => b.status === "completed").length;
  const notes = view.notes.filter((n) => n.clientId === client.id);
  const logs = view.logs.filter((l) => l.clientId === client.id);
  const recs = view.recommendations.filter((r) => r.clientId === client.id);
  const next = nextBooking(pack, view);
  const change = next && !isLate(next.start, view.now) ? next : upcoming.find((b) => !isLate(b.start, view.now));
  const name = first(client.name);
  const base = `/trainer/clients/${client.id}`;
  const active = state === "active" || state === "expiring";

  const actions: { icon: TrainerIconName; label: string; href?: string; onClick?: () => void; off?: boolean }[] = [
    { icon: "history", label: "Bookings", href: `${base}/bookings` },
    { icon: "library", label: "Package", href: pack ? `/trainer/packages/clients/${pack.id}` : "/trainer/packages" },
    { icon: "workouts", label: "Workout plan", href: `/trainer/workouts/recommend?client=${client.id}` },
    { icon: "note", label: "Add note", onClick: () => setSheet("note") },
    { icon: "attendance", label: "Change booking", onClick: () => setSheet("change"), off: !change },
    { icon: "phone", label: "Contact", onClick: () => setSheet("contact"), off: state === "inactive" },
  ];
  const tile = "flex min-h-[68px] min-w-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[20px] border border-border bg-surface px-0.5 text-center text-glass-caption tracking-normal backdrop-blur-[24px] hover:bg-surface-raised disabled:cursor-not-allowed disabled:text-fg-subtle disabled:hover:bg-surface";

  return (
    <div className="space-y-4">
      <Card tone="strong" className="flex flex-col items-center gap-2.5 text-center lg:flex-row lg:gap-[18px] lg:text-left">
        <Avatar name={client.name} size={72} />
        <div className="flex min-w-0 flex-col items-center gap-1.5 lg:items-start">
          <h2 className="text-glass-title">{client.name}</h2>
          <p className="text-glass-lead text-fg-muted">{client.username ? `@${client.username} · ${client.memberCode}` : client.memberCode}</p>
          <div className="flex flex-wrap justify-center gap-2 lg:justify-start">{active ? <Pill tone={state === "active" ? "success" : "warning"}>{state === "active" ? `Active PT${buddy ? " · Buddy" : ""}` : "Expiring soon"}</Pill> : <ClientPill client={client} view={view} />}<Pill>Joined {monthYear(client.joined)}</Pill><Pill icon="lock" className="max-lg:hidden">{client.planUntil ? `Gym: ${client.plan} to ${fullDate(client.planUntil)}` : "No gym membership"}</Pill></div>
        </div>
        <div className="flex w-full items-center gap-3 rounded-[18px] border border-border bg-surface px-3 py-3 text-left lg:hidden">
          <Icon name="membership" size={18} className="text-fg-muted" />
          <p className="min-w-0 flex-1 text-glass-note">{client.planUntil ? `Gym membership · ${client.plan}, ${client.planUntil < dayOf(view.now) ? "ended" : "active to"} ${fullDate(client.planUntil)}` : "No gym membership on record"}<span className="block text-glass-caption text-fg-muted">Separate from training packages. Reception manages it; you can’t edit it.</span></p>
          <Icon name="lock" size={16} className="text-fg-subtle" />
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2 min-[1180px]:grid-cols-6">
        {actions.map((a) => a.href ? <Link key={a.label} href={a.href} className={tile}><Icon name={a.icon} />{a.label}</Link> : <button key={a.label} type="button" disabled={a.off} onClick={a.onClick} className={tile}><Icon name={a.icon} />{a.label}</button>)}
      </div>

      <div className="grid items-start gap-x-4 gap-y-5 min-[1180px]:grid-cols-2">
        <div className="min-w-0 space-y-5">
          {pack && use && state !== "inactive" ? (
            <Section title={state === "completed" ? "Last package" : buddy ? "Shared Buddy package" : "Active package"} link={{ label: "Details", href: `/trainer/packages/clients/${pack.id}` }}>
              <Card className="space-y-2">
                <p className="flex items-center gap-2 text-glass-body font-medium"><CategoryDot category={pack.category} /><span className="min-w-0 flex-1">{packName(pack)}</span><span className="text-glass-note font-medium text-fg-subtle">{pack.id}</span></p>
                <p className="flex items-baseline gap-2"><span className={cn("text-glass-number", use.state === "expiring" && "text-warning-text", use.left === 0 && pack.expires >= today && "text-danger-text")}>{use.left}</span><span className="text-glass-lead text-fg-muted">{use.left === 1 ? "session" : "sessions"} left of {pack.sessions}</span></p>
                <Meter label="Sessions used" value={use.used / pack.sessions} tone={meterTone(use.state, use.left)} />
                <dl className="divide-y divide-divider">
                  {buddy && <KV label="Members">{client.name} + {buddy.name}</KV>}
                  <KV label="Valid">{dayMonth(pack.start)} – {fullDate(pack.expires)}</KV>
                  <KV label="Used">{use.used} of {pack.sessions}</KV>
                  <KV label="Booked">{use.booked}{use.requested > 0 && ` · ${use.requested} requested`}</KV>
                </dl>
              </Card>
              {use.state !== "active" && (
                <Card className="space-y-3">
                  <p className="text-glass-body font-medium">{use.left === 0 ? "All sessions are used" : "This package is ending"}</p>
                  <p className="text-glass-note text-fg-muted">Packages never renew on their own. {name} buys a new one at the front desk; you can send one reminder.</p>
                  {pack.reminded ? <Pill tone="success" icon="check">Reminder sent {midDay(dayOf(pack.reminded), view.now)}</Pill> : <Btn look="glass" disabled={busy} onClick={() => void go({ type: "remind", packId: pack.id }, `Reminder sent to ${name}`)}>Send renewal reminder</Btn>}
                </Card>
              )}
            </Section>
          ) : (
            <Section title="Training package">
              <Card className="space-y-2"><p className="text-glass-body font-medium">No active package</p><p className="text-glass-note text-fg-muted">{pack && use ? `Last package: ${packName(pack)} (${pack.id}) expired ${fullDate(pack.expires)}${use.left ? ` with ${plural(use.left, "session")} unused. Whether unused sessions can be extended is the owner’s decision` : ""}. ` : ""}The gym membership is still active.</p></Card>
            </Section>
          )}
          {buddy && <Section title="Buddy partner"><List><Row href={`/trainer/clients/${buddy.id}`} lead={<Avatar name={buddy.name} />} title={buddy.name} sub={`${handle(buddy)} · shares ${pack!.id}`} /></List></Section>}
          <Section title="Workouts" link={{ label: "Recommendations", href: "/trainer/workouts/recommendations" }}>
            <List>
              <Row lead={<IconDisc name="workouts" />} title="Goal" sub={client.goal} />
              {recs.slice(0, 2).map((r) => <Row key={r.id} href={`/trainer/workouts/recommendations/${r.id}`} lead={<IconDisc name="note" />} title={r.name} sub={`Recommended ${midDay(dayOf(r.sent), view.now)} · ${r.status}`} />)}
              {client.sharesLogs ? (logs.length ? logs.slice(0, 2).map((l) => <Row key={l.id} href={`/trainer/workouts/logs/${l.id}`} lead={<IconDisc name="metrics" />} title={l.title} sub={`${when(l.at, view.now)} · ${l.minutes} min`} />) : <Row lead={<IconDisc name="metrics" />} title="No shared workouts yet" sub={`${name} shares workout logs with you`} />)
                : <Row lead={<IconDisc name="lock" />} title="Workout logs are private" sub={client.askedToShare ? "You asked. They choose whether to share." : `${name} hasn’t shared their logs`} end={client.askedToShare ? <Pill icon="check">Asked</Pill> : <button type="button" disabled={busy} onClick={() => void go({ type: "ask-share", clientId: client.id }, `${name} gets one notification`)} className="h-11 cursor-pointer rounded-full border border-border bg-surface-raised px-4 text-glass-chip hover:bg-surface-glass">Ask to share</button>} />}
            </List>
          </Section>
        </div>

        <div className="min-w-0 space-y-5">
          <Section title="Upcoming sessions" link={{ label: "Bookings", href: `${base}/bookings` }}>
            {upcoming.length ? <List>{upcoming.slice(0, 3).map((b) => <SessionRow key={b.id} booking={b} view={view} />)}</List> : <Card><p className="text-glass-note text-fg-muted">{active ? `Nothing booked. ${name} can request one of your open slots.` : "New bookings need an active package."}</p></Card>}
          </Section>
          <Section title="Trainer notes">
            {notes.length ? <div className="space-y-2">{notes.map((n) => <Card key={n.id} className="space-y-1.5"><p className="flex items-center justify-between gap-2 text-glass-caption text-fg-muted">{when(n.at, view.now)}<Pill icon={n.visibility === "private" ? "lock" : n.visibility === "staff" ? "shield" : "eye"}>{n.visibility === "private" ? "Private" : n.visibility === "staff" ? "Staff" : `Shared with ${name}`}</Pill></p><p className="text-glass-note whitespace-pre-line">{n.text}</p></Card>)}</div> : <Card><p className="text-glass-note text-fg-muted">No notes yet. New notes are private unless you choose otherwise.</p></Card>}
            <Btn look="glass" onClick={() => setSheet("note")}>Add a note</Btn>
          </Section>
          <Section title="Session history" link={{ label: "All bookings", href: `${base}/bookings` }}>
            {past.length ? <List>{past.slice(0, 3).map((b) => <SessionRow key={b.id} booking={b} view={view} />)}</List> : <Card><p className="text-glass-note text-fg-muted">No sessions yet.</p></Card>}
          </Section>
          <Section title="Progress">
            <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Sessions completed with you">{done}</KV><KV label="Missed or cancelled">{missed.length}</KV><KV label="Last gym visit">{client.lastVisit ? relativeDay(client.lastVisit, view.now) : "No visits yet"}</KV></dl></Card>
          </Section>
          {missed.length > 0 && <Section title="Missed and cancelled"><List>{missed.slice(0, 3).map((b) => <SessionRow key={b.id} booking={b} view={view} />)}</List><p className="px-0.5 text-glass-caption text-fg-muted">Cancelling 12 hours or more ahead uses no session. A late cancellation or a no-show uses 1.</p></Section>}
        </div>
      </div>
      {problem && <Note tone="danger" live>{problem}</Note>}
      {sheet === "note" && <NoteSheet client={client} onClose={() => setSheet(null)} />}
      {sheet === "contact" && <ContactSheet client={client} onClose={() => setSheet(null)} />}
      {sheet === "change" && change && <TimesSheet booking={change} onClose={() => setSheet(null)} />}
    </div>
  );
}

const groups = { all: "All", upcoming: "Upcoming", done: "Done", cancelled: "Cancelled", missed: "No-show" } as const;
type Group = keyof typeof groups;
const groupOf = (b: TrainerBooking): Group => (isOpen(b) ? "upcoming" : b.status === "completed" ? "done" : b.status === "no_show" ? "missed" : "cancelled");

/** A client's whole booking history (Figma 05 "Bookings · Sara Shah"). */
export const ClientBookings = portalScreen(function ClientBookingsScreen() {
  const { view } = usePortal();
  const id = useParams<{ id: string }>().id;
  const [group, setGroup] = useState<Group>("all");
  const client = view.clients.find((c) => c.id === id);
  if (!client) return <Page title="Bookings" back="/trainer/clients"><StateCard icon="search" title="This client isn’t yours" actions={<Btn href="/trainer/clients">See your clients</Btn>} /></Page>;
  const all = bookingsOf(client, view);
  const pack = packOf(client, view);
  const shown = all.filter((b) => group === "all" || groupOf(b) === group);
  const parts = [["Upcoming", shown.filter(isOpen).reverse()], ["Past", shown.filter((b) => !isOpen(b))]] as const;
  return (
    <Page title={`Bookings · ${client.name}`} back={`/trainer/clients/${client.id}`}>
      <p className="text-glass-note text-fg-muted">{handle(client)}{pack && ` · ${packName(pack)} (${pack.id})`}</p>
      <Chips label="Show" value={group} onChange={setGroup} options={(Object.keys(groups) as Group[]).map((g) => [g, `${groups[g]} ${g === "all" ? all.length : all.filter((b) => groupOf(b) === g).length}`] as const)} />
      {parts.map(([title, rows]) => rows.length > 0 && <Section key={title} title={title}><List>{rows.map((b) => <SessionRow key={b.id} booking={b} view={view} />)}</List></Section>)}
      {!shown.length && <StateCard icon="attendance" title={`No ${group === "all" ? "" : `${groups[group].toLowerCase()} `}bookings`}><p>Bookings appear here as soon as {first(client.name)} requests one.</p></StateCard>}
    </Page>
  );
});
