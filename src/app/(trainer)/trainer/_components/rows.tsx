import type { ReactNode } from "react";
import { clock12, describe, first, sessionText, statusLook, packOf, timeOf, weekdayShort, when } from "@/features/trainer/format";
import type { AgendaRow } from "@/features/trainer/agenda";
import { clientState, dayOf, type ClientState } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TrainerBooking, TrainerClient, TrainerView } from "@/services/contracts/trainer";
import { Avatar, Icon, List, Pill, Row, rowLink } from "./ui/base";
import { TimeCol } from "./ui/layout";
import Link from "next/link";

export function StatusPill({ booking, needsYou }: { booking: TrainerBooking; needsYou?: boolean }) {
  // On a day's list a finished session reads "Completed" in green; in a history it is a quiet "Done" (Figma 02, 05, 08).
  const look = needsYou && booking.status === "completed" ? { label: "Completed", tone: "success", icon: "check" } as const : statusLook[booking.status];
  return <Pill tone={look.tone} icon={look.icon}>{booking.status === "pending" && needsYou ? "Needs you" : look.label}</Pill>;
}

/** One buddy pair shares an avatar with both initials. */
export const Faces = ({ names, size = 40 }: { names: readonly string[]; size?: 40 | 44 | 48 }) => <Avatar name={names.length > 1 ? names.map(first).join(" ") : names[0]!} size={size} {...(size === 44 && { className: "text-glass-chip" })} />;

/** Start time, client, session and status. The whole row opens the booking. */
export function BookingRow({ booking, view, sub, selected, dated, today }: { today?: boolean; booking: TrainerBooking; view: TrainerView; sub?: ReactNode; selected?: boolean; dated?: boolean }) {
  const b = describe(booking, view);
  const last = b.number === b.pack.sessions ? " · last" : "";
  return (
    <Row
      href={`/trainer/bookings/${booking.id}`}
      className={cn("flex-wrap", selected && "before:bg-glass-selected")}
      lead={<TimeCol>{timeOf(booking.start)}</TimeCol>}
      title={b.names}
      sub={sub ?? <>{dated && `${when(booking.start, view.now).split(",")[0]} · `}{sessionText(b)}{last}</>}
      end={<span className="flex items-center gap-3"><StatusPill booking={booking} needsYou={!!today && booking.status === "completed"} /><Icon name="chevron-right" size={16} className="text-fg-subtle max-[400px]:hidden" /></span>}
    />
  );
}

/** A day's agenda: bookings with a coloured bar, free stretches and closed hours (Figma 07 Schedule). */
export function Agenda({ rows, view }: { rows: readonly AgendaRow[]; view: TrainerView }) {
  return (
    <List>
      {rows.map((row) => {
        if (row.kind !== "booking") {
          return (
            <div key={`${row.kind}${row.start}`} className="flex min-h-14 items-center gap-3 py-3">
              <TimeCol muted>{clock12(row.start)}</TimeCol>
              <span aria-hidden className={cn("h-7 w-[3px] shrink-0 rounded-full", row.kind === "open" ? "bg-border-strong" : "bg-track")} />
              <span className="min-w-0"><span className="block text-glass-note text-fg-subtle">{row.text}</span>{row.sub && <span className="block text-glass-caption text-fg-muted">{row.sub}</span>}</span>
            </div>
          );
        }
        const b = describe(row.booking, view);
        const buddy = b.clients.length > 1;
        return (
          <Link key={row.booking.id} href={`/trainer/bookings/${row.booking.id}`} className={cn(rowLink, "flex items-center gap-3 py-3")}>
            <TimeCol>{timeOf(row.booking.start)}</TimeCol>
            <span aria-hidden className={cn("w-[3px] shrink-0 self-stretch rounded-full", row.booking.status === "pending" ? "bg-warning" : row.booking.status === "confirmed" ? "bg-info-text" : "bg-track")} />
            <span className="min-w-0 space-y-0.5">
              <span className="block text-glass-body font-medium">{b.names}</span>
              <span className="block text-glass-caption text-fg-muted">{buddy ? "Buddy" : b.handles} · {row.booking.focus} · {sessionText(b)}{b.number === b.pack.sessions && " · last"}</span>
              <StatusPill booking={row.booking} needsYou />
            </span>
          </Link>
        );
      })}
    </List>
  );
}

/** Seven days of dots: filled when done, a ring when booked. */
export function WeekDots({ days, bookings, today }: { days: readonly string[]; bookings: readonly (readonly TrainerBooking[])[]; today: string }) {
  return (
    <ul className="grid grid-cols-7 gap-1">
      {days.map((day, i) => {
        const list = bookings[i]!;
        const done = list.filter((b) => b.status === "completed").length;
        return (
          <li key={day} className="flex flex-col items-center gap-[5px]">
            <span className="sr-only">{weekdayShort(day)}: {done} done, {list.length - done} booked</span>
            {Array.from({ length: 5 }, (_, n) => { const b = list[4 - n]; return <span key={n} aria-hidden className={cn("size-[9px] rounded-full", !b ? "bg-surface" : b.status === "completed" ? "bg-fg" : "border-[1.5px] border-border-selected")} />; })}
            <span aria-hidden className={cn("pt-1 text-glass-caption", day === today ? "font-semibold" : "text-fg-subtle")}>{weekdayShort(day).slice(0, 1)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function ClientPill({ client, view }: { client: TrainerClient; view: TrainerView }) {
  const pack = packOf(client, view);
  const state = clientState(client, view, dayOf(view.now));
  if (state === "active") return <Pill tone="success">Active</Pill>;
  if (state === "expiring") return <Pill tone="warning">Expiring soon</Pill>;
  if (state === "completed") return pack && pack.expires >= dayOf(view.now) ? <Pill tone="danger">0 sessions left</Pill> : <Pill>Completed</Pill>;
  return <Pill>Inactive</Pill>;
}
export const meterTone = (state: ClientState | "expired", left: number) => (state === "expiring" ? "warning" : state === "expired" ? "muted" : left === 0 ? "danger" : "white");
