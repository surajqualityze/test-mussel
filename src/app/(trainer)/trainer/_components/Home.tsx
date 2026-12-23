"use client";

import type { ReactNode } from "react";
import { agendaFor, onDay } from "@/features/trainer/agenda";
import { clock12, dayMonth, describe, duration, first, greeting, longDay, packOf, packSize, midDay, plural, sessionText, timeOf, until, balanceOf, weekOf } from "@/features/trainer/format";
import { addDays } from "@/lib/iso-date";
import { clientState, dayOf, HOUR, isOpen, minutes, openShift, profileComplete } from "@/lib/trainer/rules";
import type { TrainerView } from "@/services/contracts/trainer";
import { photoOf, portalScreen, usePortal } from "./portal";
import { Agenda, BookingRow, Faces, StatusPill, WeekDots } from "./rows";
import { Avatar, Btn, Card, Checklist, Cta, IconDisc, List, Note, Pill, RoundButton, Row, Section, Title } from "./ui/base";
import { Split, Tiles } from "./ui/layout";
import { useRun } from "./use-run";
import Link from "next/link";

/** Trainer Home (Figma 313:38527 phone, 365:139 tablet, desktop from the same columns). */
export const TrainerHome = portalScreen(function Home() {
  const { view } = usePortal();
  const today = dayOf(view.now);
  const todays = onDay(today, view);
  const week = weekOf(today).map((d) => onDay(d, view));
  const done = week.flat().filter((b) => b.status === "completed").length;
  const doneToday = todays.filter((b) => !isOpen(b)).length;
  const active = view.clients.filter((c) => ["active", "expiring"].includes(clientState(c, view, today))).length;
  const coming = view.bookings.filter((b) => isOpen(b) && dayOf(b.start) > today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 3);
  const next = todays.find((b) => isOpen(b) && Date.parse(b.start) + HOUR > Date.parse(view.now));
  const unread = view.notifications.filter((n) => !n.read).length;

  const top = (
    <>
      <div className="flex items-center gap-2 lg:hidden">
        <Link href="/trainer/profile" aria-label="Your profile" className="rounded-full"><Avatar name={view.name} photo={photoOf(view)} size={46} /></Link>
        <span className="flex-1" />
        <ShiftPill view={view} />
        <RoundButton icon="bell" label={unread ? `Notifications, ${unread} unread` : "Notifications"} href="/trainer/notifications" dot={unread > 0} />
      </div>
      <Title overline={`${longDay(today).replace(" ", ", ")} · ${timeOf(view.now)}`} light={`${greeting(view.now)},`} bold={first(view.name)} sub={`@${view.profile.username} · Personal trainer · ${view.gym}`} />
      <ShiftCard view={view} />
    </>
  );

  if (!view.clients.length) return <Split left={top} right={<NoClients view={view} />} />;

  const tiles = (
    <Tiles items={[
      { value: view.clients.length, label: "clients", sub: `${active} active PT` },
      doneToday ? { value: `${todays.length - doneToday} left`, label: "sessions today", sub: `${doneToday} completed` } : { value: todays.length, label: "sessions today" },
      { value: `${done} of ${week.flat().length}`, label: "done this week" },
    ]} />
  );
  return (
    <div className="space-y-4">
      <Split
        left={<>
          {top}
          {next && <NextSession id={next.id} />}
          <div className="lg:hidden">{tiles}</div>
          <Section title="Today’s schedule" link={{ label: "Schedule", href: "/trainer/schedule" }}>
            {todays.length ? <><div className="max-lg:hidden"><Agenda rows={agendaFor(today, view)} view={view} /></div><div className="lg:hidden"><List>{todays.map((b) => { const d = describe(b, view); return <BookingRow key={b.id} booking={b} view={view} today sub={`${b.focus} · ${d.number === d.pack.sessions ? "Last session" : `${sessionText(d)} · ${balanceOf(d.pack, view).left} left`}`} />; })}</List></div></> : (
              <Card className="space-y-3 p-5">
                <h3 className="text-glass-heading">No sessions booked today</h3>
                <p className="text-glass-lead text-fg-muted">Your open slots are visible to your clients. Bookings you receive appear here and in Schedule.</p>
                <div className="grid grid-cols-2 gap-2.5"><Btn href="/trainer/schedule/availability">My availability</Btn><Btn look="glass" href="/trainer/clients">View clients</Btn></div>
              </Card>
            )}
          </Section>
        </>}
        right={<>
          <div className="hidden items-center justify-end gap-2 lg:flex"><ShiftPill view={view} /><RoundButton icon="bell" label={unread ? `Notifications, ${unread} unread` : "Notifications"} href="/trainer/notifications" dot={unread > 0} /></div>
          <div className="max-lg:hidden">{tiles}</div>
          <Attention view={view} />
          <Section title="Upcoming bookings" link={{ label: "Bookings", href: "/trainer/bookings" }}>
            {coming.length ? <List>{coming.map((b) => <BookingRow key={b.id} booking={b} view={view} dated />)}</List> : <Card><p className="text-glass-lead text-fg-muted">Nothing booked after today yet.</p></Card>}
          </Section>
          <Section title="This week" link={{ label: "My activity", href: "/trainer/profile/activity" }}>
            <Card className="space-y-3"><WeekDots days={weekOf(today)} bookings={week} today={today} /><p className="text-glass-caption text-fg-muted">{done} done · {week.flat().length - done} still to come</p></Card>
          </Section>
        </>}
      />
    </div>
  );
});

function ShiftPill({ view }: { view: TrainerView }) {
  const shift = openShift(view);
  return <Pill tone={shift ? "success" : "neutral"} className="h-[30px] self-center pr-3 pl-2.5">{shift ? `On shift · since ${timeOf(shift.in!)}` : "Not checked in"}</Pill>;
}

function ShiftCard({ view }: { view: TrainerView }) {
  const shift = openShift(view);
  const today = dayOf(view.now);
  const finished = !shift && view.shifts.find((s) => s.date === today && s.out);
  const [from, to] = [clock12(minutes(view.shiftHours.from)), clock12(minutes(view.shiftHours.to))];
  return (
    <Card tone="strong" className="space-y-3.5 rounded-[32px] p-4">
      <div className="flex items-center gap-3">
        <IconDisc name="qr" size={44} />
        <p className="min-w-0">
          <span className="block text-glass-body font-medium">{shift ? `Checked in at ${timeOf(shift.in!)}` : finished ? `Checked out at ${timeOf(finished.out!)}` : `Your shift starts ${from}`}</span>
          <span className="block text-glass-caption text-fg-muted">{shift ? `${duration(Date.parse(view.now) - Date.parse(shift.in!))} on shift · ends ${to}` : `${from} – ${to} · show your QR at the desk`}</span>
        </p>
      </div>
      <Cta href="/trainer/qr">{shift ? "Show QR to check out" : "Show my QR"}</Cta>
    </Card>
  );
}

function NextSession({ id }: { id: string }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const b = describe(view.bookings.find((x) => x.id === id)!, view);
  const left = balanceOf(b.pack, view).left;
  const buddy = b.clients.length > 1;
  const pending = b.booking.status === "pending";
  const soon = Date.parse(b.booking.start) - Date.parse(view.now) <= HOUR;
  return (
    <Card className="space-y-3.5 rounded-[28px]">
      <p className="text-glass-overline text-fg-overline uppercase">Next session · {until(b.booking.start, view.now)}</p>
      <div className="flex items-center gap-3">
        <Faces names={b.clients.map((c) => c.name)} size={48} />
        <div className="min-w-0 flex-1">
          <p className="text-glass-body font-medium">{b.names}</p>
          <p className="text-glass-caption text-fg-muted">{buddy && "Buddy · "}{b.handles} · {b.booking.focus} · {sessionText(b)}</p>
          <p className="text-glass-caption text-fg-subtle">{packSize(b.pack)} · {plural(left, "session")} left{buddy ? " (shared)" : ` · valid to ${dayMonth(b.pack.expires)}`}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1"><span className="text-glass-body font-medium">{timeOf(b.booking.start)}</span><StatusPill booking={b.booking} /></div>
      </div>
      {problem && <Note tone="danger" live>{problem} <Link href={`/trainer/bookings/${id}`} className="font-semibold underline">See what to check</Link></Note>}
      <div className="grid grid-cols-2 gap-2.5">
        {pending ? <Btn disabled={busy} onClick={() => void go({ type: "confirm", id }, "Booking confirmed")}>Confirm booking</Btn> : <Btn href={soon ? `/trainer/workouts/live/${id}` : `/trainer/bookings/${id}`}>{soon ? "Open session" : "Booking details"}</Btn>}
        {pending ? <Btn look="glass" href={`/trainer/bookings/${id}`}>Details</Btn> : <Btn look="glass" href={`/trainer/clients/${b.clients[0]!.id}`}>Client profile</Btn>}
      </div>
    </Card>
  );
}

/** What needs the trainer: packages running out, requests for today, recent no-shows, clients who stopped coming. */
function Attention({ view }: { view: TrainerView }) {
  const today = dayOf(view.now);
  const rows: { key: string; names: string[]; title: string; sub: string; pill: ReactNode; href: string }[] = [];
  for (const b of onDay(today, view).filter((x) => x.status === "pending")) {
    const d = describe(b, view);
    rows.push({ key: b.id, names: d.clients.map((c) => c.name), title: d.clients.map((c) => first(c.name)).join(" + "), sub: `${d.clients.length > 1 ? "Buddy booking" : "Booking"} ${timeOf(b.start)} awaits your confirmation`, pill: <Pill tone="info" icon="clock">Confirm</Pill>, href: `/trainer/bookings/${b.id}` });
  }
  for (const c of view.clients) {
    const pack = packOf(c, view);
    if (!pack || pack.clientIds[0] !== c.id) continue;
    const use = balanceOf(pack, view);
    if (use.state === "expiring" && (use.left <= 1 || pack.expires <= addDays(today, 7))) rows.push({ key: `p${c.id}`, names: [c.name], title: c.name, sub: `${plural(use.left, "session")} left · package ends ${dayMonth(pack.expires)}`, pill: <Pill tone="warning" icon="alert">Renewal due</Pill>, href: `/trainer/packages/clients/${pack.id}` });
    const missed = view.bookings.find((b) => b.packId === pack.id && b.status === "no_show" && !b.review && dayOf(b.start) >= addDays(today, -7));
    if (missed) rows.push({ key: missed.id, names: [c.name], title: c.name, sub: `Missed ${midDay(dayOf(missed.start), view.now)}’s ${timeOf(missed.start)} session`, pill: <Pill tone="danger" icon="alert">No-show</Pill>, href: `/trainer/bookings/${missed.id}` });
    if (use.state === "active" && c.lastVisit && c.lastVisit <= addDays(today, -10)) rows.push({ key: `v${c.id}`, names: [c.name], title: c.name, sub: `No gym visit since ${dayMonth(c.lastVisit)}`, pill: <Pill icon="info">Check in</Pill>, href: `/trainer/clients/${c.id}` });
  }
  return (
    <Section title="Clients needing attention" link={{ label: "All clients", href: "/trainer/clients" }}>
      {rows.length ? <List>{rows.slice(0, 4).map((r) => <Row key={r.key} href={r.href} lead={<Faces names={r.names} />} title={r.title} sub={r.sub} end={r.pill} />)}</List> : <Card><p className="text-glass-lead text-fg-muted">Nobody needs you right now.</p></Card>}
    </Section>
  );
}

function NoClients({ view }: { view: TrainerView }) {
  const ready = profileComplete(view) && !!view.profile.photo;
  return (
    <Card className="flex flex-col gap-3.5 p-5">
      <IconDisc name="group" size={52} />
      <h2 className="text-glass-heading">No clients yet</h2>
      <p className="text-glass-lead text-fg-muted">The gym owner assigns clients to you. Members can also book you once the owner approves packages for you to deliver.</p>
      <Checklist items={[
        { state: "yes", text: "Account approved by the owner" },
        { state: ready ? "yes" : "wait", text: "Profile photo and bio complete" },
        { state: view.hoursSet ? "yes" : "wait", text: "Working hours set" },
        { state: "wait", text: "No approved packages yet (owner)" },
      ]} />
      <Btn href="/trainer/profile/edit">{ready ? "Edit my profile" : "Complete my profile"}</Btn>
      <Btn look="glass" href="/trainer/schedule/availability">{view.hoursSet ? "Change working hours" : "Set working hours"}</Btn>
    </Card>
  );
}
