"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { agendaFor, onDay } from "@/features/trainer/agenda";
import { clock12, dayMonth, describe, first as firstName, hoursText, longDay, midWhen, plural, sessionText, shortDay, timeOf, until, weekdayShort, weekOf, when, balanceOf, packSize, categoryName } from "@/features/trainer/format";
import { addDays } from "@/lib/iso-date";
import { bookingChecks, dayOf, EXPIRY_HOURS, HOUR, isOff, isOpen, minutes, rangesFor, slotsFor } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TrainerBooking, TrainerView } from "@/services/contracts/trainer";
import type { IsoDate } from "@/types/primitives";
import { BookingDetail, DeclineSheet } from "./BookingDetail";
import { outcomeText } from "./ClientProfile";
import { portalScreen, usePortal } from "./portal";
import { Agenda, BookingRow, Faces, StatusPill } from "./rows";
import { TimesSheet } from "./sheets";
import { Btn, Card, Icon, List, Note, Pill, RoundButton, Row, rowLink, Section, Skeleton, StateCard, Title } from "./ui/base";
import { Chips, Segments } from "./ui/forms";
import { Split, Tiles } from "./ui/layout";
import { useRun } from "./use-run";

const requestsOf = (v: TrainerView) => v.bookings.filter((b) => b.status === "pending").sort((a, b) => a.start.localeCompare(b.start));

function Head({ caption, tab }: { caption: string; tab: "calendar" | "bookings" }) {
  const { view } = usePortal();
  const router = useRouter();
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <div><p className="px-0.5 text-glass-caption text-fg-muted">{caption}</p><Title light="Your" bold="schedule" /></div>
        <RoundButton icon="settings" label="Availability" href="/trainer/schedule/availability" />
      </div>
      <Segments label="Schedule view" value={tab} onChange={(t) => router.push(t === "calendar" ? "/trainer/schedule" : "/trainer/bookings")} options={[{ value: "calendar", label: "Calendar" }, { value: "bookings", label: "Bookings", badge: requestsOf(view).length }]} />
    </>
  );
}

/** Seven day keys with a dot per booking, up to three (Figma 07). */
export function DayStrip({ days, value, onChange, now, dots }: { days: readonly IsoDate[]; value: IsoDate; onChange: (d: IsoDate) => void; now: string; dots?: (d: IsoDate) => number }) {
  return (
    <div role="group" aria-label="Day" className="flex gap-1.5">
      {days.map((d) => {
        const on = d === value;
        const n = dots?.(d) ?? 0;
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => onChange(d)} className={cn("flex h-[66px] min-w-0 flex-1 cursor-pointer flex-col items-center gap-[3px] rounded-[18px] border pt-[9px] text-glass-caption tracking-normal", on ? "border-accent bg-accent text-accent-fg" : "border-border bg-surface hover:bg-surface-raised")}>
            <span className={cn(!on && "text-fg-muted")}>{d === dayOf(now) ? "Today" : weekdayShort(d)}</span>
            <span className="text-glass-body font-medium">{Number(d.slice(8))}</span>
            <span aria-hidden className="flex h-1 gap-0.5">{Array.from({ length: Math.min(3, n) }, (_, i) => <span key={i} className="size-1 rounded-full bg-current" />)}</span>
            <span className="sr-only">{dots && plural(n, "session")}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The calendar: a day's agenda or the whole week, with requests beside it from 1024 px. */
export const Schedule = portalScreen(function ScheduleScreen() {
  const { view } = usePortal();
  const today = dayOf(view.now);
  const [day, setDay] = useState<IsoDate>(today);
  const [mode, setMode] = useState<"day" | "week">("day");
  const days = weekOf(day);
  const week = days.map((d) => onDay(d, view));
  const total = week.flat().length;
  const open = agendaFor(day, view);
  const list = onDay(day, view);
  const off = isOff(day, view);
  const ranges = rangesFor(day, view.week);
  const name = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

  return (
    <Split
      left={<>
        <Head tab="calendar" caption={mode === "week" ? `${dayMonth(days[0]!)} – ${dayMonth(days[6]!)} · ${plural(total, "session")}` : `${longDay(day).replace(" ", ", ")} · ${plural(total, "session")} this week`} />
        <DayStrip days={days} value={day} onChange={(d) => { setDay(d); setMode("day"); }} now={view.now} dots={(d) => onDay(d, view).length} />
        <div className="flex items-center justify-between gap-2">
          <Chips label="View" value={mode} onChange={setMode} options={[["day", "Day"], ["week", "Week"]]} />
          <div className="flex items-center gap-1 text-glass-caption text-fg-muted">
            <button type="button" aria-label="Previous week" onClick={() => setDay(addDays(day, -7))} className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-surface"><Icon name="chevron-left" size={16} /></button>
            Week of {dayMonth(days[0]!)}
            <button type="button" aria-label="Next week" onClick={() => setDay(addDays(day, 7))} className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-full hover:bg-surface"><Icon name="chevron-right" size={16} /></button>
          </div>
        </div>
        {mode === "week" ? <Week days={days} view={view} pick={(d) => { setDay(d); setMode("day"); }} /> : !list.length && (off || !ranges.length) ? (
          <StateCard className="rounded-[28px]" icon="attendance" title={`No sessions on ${name}`} actions={<Btn href={off ? "/trainer/schedule/time-off" : "/trainer/schedule/availability"}>{off ? "See time off" : "Edit availability"}</Btn>}><p>{off ? "You have approved time off, so members can’t request it." : view.hoursSet ? `${name} is outside your availability, so members can’t request it.` : "Set your working hours first. Members can request the times you open."}</p></StateCard>
        ) : <>
          <Note icon="clock">Gym shift {clock12(minutes(view.shiftHours.from))} – {clock12(minutes(view.shiftHours.to))}, set by the owner. {ranges.length ? `PT sessions run inside your availability: ${hoursText(ranges).replace(" · ", " and ")}.` : "This day is outside your PT availability."}</Note>
          <Agenda rows={open} view={view} />
          <p className="px-0.5 text-glass-caption text-fg-muted">{plural(list.length, "session")} · {plural(list.filter((b) => b.status === "completed").length, "session")} completed</p>
        </>}
      </>}
      right={<div className="space-y-3 max-lg:hidden"><h2 className="flex items-center gap-2 text-glass-section">Requests{requestsOf(view).length > 0 && <span className="rounded-full bg-warning px-2 text-glass-chip text-accent-fg">{requestsOf(view).length}</span>}</h2><Requests /></div>}
    />
  );
}, <Skeleton heights={[48, 64, 36, 64, 420]} />);

function Week({ days, view, pick }: { days: readonly IsoDate[]; view: TrainerView; pick: (d: IsoDate) => void }) {
  const today = dayOf(view.now);
  const all = days.flatMap((d) => onDay(d, view));
  const slots = days.filter((d) => d >= today).flatMap((d) => slotsFor(d, view, view.now)).filter((s) => s.state === "open").length;
  const pillFor = (list: TrainerBooking[]): ReactNode => {
    const pending = list.filter((b) => b.status === "pending");
    const failed = pending.map((b) => bookingChecks(b, view, view.now).filter((c) => !c.ok)).filter((c) => c.length);
    if (failed.length) return <Pill tone="danger" icon="alert">{failed.every((c) => c.some((x) => x.clash)) ? `${failed.length} ${failed.length === 1 ? "clash" : "clashes"}` : `${failed.length} to fix`}</Pill>;
    if (pending.length) return <Pill tone="warning" icon="clock">{dayOf(pending[0]!.start) === today ? `${pending.length} needs you` : plural(pending.length, "request")}</Pill>;
    return list.every((b) => !isOpen(b)) ? <Pill icon="check">All done</Pill> : <Pill tone="info" icon="check">Confirmed</Pill>;
  };
  return (
    <>
      <List>
        {days.map((d) => {
          const list = onDay(d, view);
          const people = list.map((b) => describe(b, view).clients.map((c) => firstName(c.name)).join(" + "));
          return (
            <button key={d} type="button" onClick={() => pick(d)} className="flex w-full cursor-pointer items-center gap-3 py-3 text-left">
              <span className="min-w-0 flex-1 space-y-0.5"><span className="block text-glass-body font-medium">{shortDay(d)}{d === today && " · Today"}</span><span className="block text-glass-caption text-fg-muted">{list.length ? `${plural(list.length, "session")} · ${people.slice(0, 4).join(", ")}${people.length > 4 ? ` and ${people.length - 4} more` : ""}` : rangesFor(d, view.week).length && !isOff(d, view) ? "No sessions yet" : "Day off · outside your availability"}</span></span>
              {list.length > 0 && pillFor(list)}
              <Icon name="chevron-right" size={16} className="text-fg-muted" />
            </button>
          );
        })}
      </List>
      <Tiles cols={4} items={[{ value: all.length, label: "sessions" }, { value: all.filter((b) => b.status === "completed").length, label: "done" }, { value: all.filter((b) => b.status === "pending").length, label: "requests" }, { value: slots, label: "open slots" }]} />
    </>
  );
}

/** Waiting requests with their checks already run (Figma 08). */
function Requests({ onUpcoming }: { onUpcoming?: () => void }) {
  const { view } = usePortal();
  const requests = requestsOf(view);
  return (
    <div className="space-y-3">
      <Note tone="info">Nothing is booked until you confirm. Members see Pending until then; no session is used by a request.</Note>
      {requests.map((b) => <RequestCard key={b.id} booking={b} />)}
      {!requests.length && <StateCard icon="check" title="No requests waiting" actions={onUpcoming ? <Btn onClick={onUpcoming}>See upcoming bookings</Btn> : <Btn href="/trainer/bookings">See upcoming bookings</Btn>}><p>New requests from your clients appear here. You’ll also get a notification.</p></StateCard>}
    </div>
  );
}

function RequestCard({ booking }: { booking: TrainerBooking }) {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const [sheet, setSheet] = useState<"decline" | "suggest" | null>(null);
  const b = describe(booking, view);
  const failed = bookingChecks(booking, view, view.now).filter((c) => !c.ok);
  const clash = failed.find((c) => c.clash)?.clash;
  const buddy = b.clients.length > 1;
  const soon = Date.parse(booking.start) - Date.parse(view.now) < 24 * HOUR;
  return (
    <Card aria-label={`Request from ${b.names}`} className="space-y-2.5">
      <Link href={`/trainer/bookings/${booking.id}`} aria-label={`Request from ${b.names}: details`} className={cn(rowLink, "flex items-center gap-3")}>
        <Faces names={b.clients.map((c) => c.name)} size={44} />
        <p className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{b.names}</span><span className="block text-glass-caption text-fg-muted">{b.clients.map((c) => `@${c.username}`).join(" · ")}</span></p>
        {failed.length ? <Pill tone="danger" icon="alert">{clash ? "Clash" : "Can’t confirm"}</Pill> : buddy ? <Pill tone="info" icon="group">Both joined</Pill> : <Pill tone="success">All checks pass</Pill>}
      </Link>
      <p className="flex items-center gap-2 text-glass-body"><Icon name="attendance" size={16} />{when(booking.start, view.now)}{soon && ` · ${until(booking.start, view.now)}`}</p>
      <p className="text-glass-caption text-fg-muted">{categoryName[b.pack.category]} · {packSize(b.pack)} ({b.pack.id}) · session {b.number} · {balanceOf(b.pack, view).left} left{buddy && ", shared"}</p>
      <p className={cn("text-glass-caption", failed.length ? "text-danger-text" : soon ? "text-warning-text" : "text-fg-muted")}>
        {clash ? `You already have ${describe(clash, view).names} at ${timeOf(clash.start)}` : failed.length ? checkProblem(failed[0]!.key, b.pack.expires) : `Requested ${midWhen(booking.requested, view.now)}${soon ? ` · expires ${timeOf(new Date(Date.parse(booking.start) - EXPIRY_HOURS * HOUR).toISOString())}` : ""}`}
      </p>
      {booking.suggested.length > 0 && <Pill tone="info" icon="clock">You suggested {plural(booking.suggested.length, "time")}</Pill>}
      {problem && <Note tone="danger" live>{problem}</Note>}
      <div className="grid grid-cols-2 gap-2.5">
        <Btn look="ghost" onClick={() => setSheet("decline")}>Decline</Btn>
        {!failed.length ? <Btn disabled={busy} onClick={() => void go({ type: "confirm", id: booking.id }, "Booking confirmed")}>Confirm</Btn> : clash || failed[0]!.key === "hours" || failed[0]!.key === "leave" ? <Btn look="glass" onClick={() => setSheet("suggest")}>Suggest a time</Btn> : <Btn look="glass" href={`/trainer/bookings/${booking.id}`}>See why</Btn>}
      </div>
      {sheet === "decline" && <DeclineSheet booking={booking} onClose={() => setSheet(null)} />}
      {sheet === "suggest" && <TimesSheet booking={booking} onClose={() => setSheet(null)} />}
    </Card>
  );
}
const checkProblem = (key: string, expires: string) => ({ hours: "Outside your availability", leave: "You have approved time off that day", expiry: `The package ends ${shortDay(expires)}`, sessions: "No free sessions left in the package", lapsed: "Too close to the start" })[key] ?? "Something needs a look";

type Group = "requests" | "upcoming" | "past";

/** Requests, upcoming and past; the chosen booking sits beside the list from 1024 px (Figma 539:64704). */
export const Bookings = portalScreen(function BookingsScreen() {
  const { view } = usePortal();
  const id = useParams<{ id?: string }>().id;
  const chosen = view.bookings.find((b) => b.id === id);
  const [group, setGroup] = useState<Group>(() => (chosen ? (chosen.status === "pending" ? "requests" : isOpen(chosen) ? "upcoming" : "past") : requestsOf(view).length ? "requests" : "upcoming"));
  const upcoming = view.bookings.filter((b) => b.status === "confirmed").sort((a, b) => a.start.localeCompare(b.start));
  const past = view.bookings.filter((b) => !isOpen(b)).sort((a, b) => b.start.localeCompare(a.start));
  const [all, setAll] = useState(false);
  const days = [...new Set(upcoming.map((b) => dayOf(b.start)))];
  const today = dayOf(view.now);
  // Wide screens show a booking beside the list from the start, like the client list.
  const first = requestsOf(view)[0] ?? upcoming[0];
  return (
    <Split
      className={cn("lg:grid-cols-[520fr_510fr] xl:grid-cols-[680fr_568fr]", id && "max-lg:gap-0")}
      left={
        <div className={cn("space-y-4", id && "max-lg:hidden")}>
          <Head tab="bookings" caption={longDay(today).replace(" ", ", ")} />
          <Chips label="Show" value={group} onChange={setGroup} options={[["requests", `Requests ${requestsOf(view).length}`], ["upcoming", `Upcoming ${upcoming.length}`], ["past", `Past ${past.length}`]]} />
          {group === "requests" && <Requests onUpcoming={() => setGroup("upcoming")} />}
          {group === "upcoming" && (days.length ? days.map((d) => <Section key={d} title={d === today ? "Today" : shortDay(d)}><List>{upcoming.filter((b) => dayOf(b.start) === d).map((b) => <BookingRow key={b.id} booking={b} view={view} selected={b.id === id} />)}</List></Section>) : <StateCard icon="attendance" title="Nothing booked yet" actions={<Btn href="/trainer/schedule/availability">Check your availability</Btn>}><p>Sessions you confirm appear here.</p></StateCard>)}
          {group === "past" && (past.length ? <>
            <List>{(all ? past : past.slice(0, 15)).map((b) => { const d = describe(b, view); const day = dayOf(b.start); return <Row key={b.id} href={`/trainer/bookings/${b.id}`} lead={<span className="w-14 shrink-0"><span className="block text-glass-body font-medium">{day === today ? "Today" : weekdayShort(day)}</span>{day !== today && <span className="block text-glass-caption text-fg-subtle">{dayMonth(day)}</span>}</span>} title={d.names} sub={b.status === "completed" ? `Completed · ${sessionText(d).toLowerCase()} · 1 used` : outcomeText(b)} end={<StatusPill booking={b} />} className={cn(b.id === id && "before:bg-glass-selected")} />; })}</List>
            {!all && past.length > 15 && <Btn look="glass" onClick={() => setAll(true)}>Show all {past.length}</Btn>}
            <p className="px-0.5 text-glass-caption text-fg-muted">Past bookings can’t be edited. Corrections go through the owner and keep an audit trail.</p>
          </> : <StateCard icon="history" title="No past bookings yet"><p>Completed and cancelled sessions appear here.</p></StateCard>)}
        </div>
      }
      right={id ? <BookingDetail key={id} booking={chosen} /> : first && <div className="max-lg:hidden"><BookingDetail key={first.id} booking={first} /></div>}
    />
  );
}, <Skeleton heights={[48, 36, 120, 220, 220]} />);
