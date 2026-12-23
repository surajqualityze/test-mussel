// A trainer's day as rows: bookings in order, with the free and closed stretches between them.

import { at, dayOf, isOff, isOpen, minuteOf, minutes, rangesFor, SESSION_MINUTES, usesSession } from "@/lib/trainer/rules";
import type { TrainerBooking, TrainerView } from "@/services/contracts/trainer";
import type { IsoDate } from "@/types/primitives";
import { clock12 } from "./format";

export type AgendaRow =
  | { kind: "booking"; start: number; booking: TrainerBooking }
  | { kind: "open" | "closed"; start: number; text: string; sub?: string };

/** Cancelled and declined requests leave the day; everything that happened or will happen stays. */
export const onDay = (day: IsoDate, v: TrainerView) => v.bookings.filter((b) => dayOf(b.start) === day && (isOpen(b) || usesSession(b))).sort((a, b) => a.start.localeCompare(b.start));

export function agendaFor(day: IsoDate, v: TrainerView): AgendaRow[] {
  const booked = onDay(day, v);
  const rows: AgendaRow[] = booked.map((booking) => ({ kind: "booking", start: minuteOf(booking.start), booking }));
  const ranges = isOff(day, v) ? [] : rangesFor(day, v.week).map((r) => [minutes(r.from), minutes(r.to)] as const);
  const shift = [minutes(v.shiftHours.from), minutes(v.shiftHours.to)] as const;
  ranges.forEach(([from, to], i) => {
    let t = from;
    const gap = (end: number) => {
      if (end <= t) return;
      const bookable = end - t >= SESSION_MINUTES && Date.parse(at(day, end)) > Date.parse(v.now);
      rows.push({ kind: "open", start: t, text: bookable ? `Open slot · until ${clock12(end)}` : `Free until ${clock12(end)}` });
    };
    for (const b of booked) {
      const start = minuteOf(b.start);
      if (start >= from && start < to) { gap(start); t = Math.max(t, start + SESSION_MINUTES); }
    }
    gap(to);
    const next = ranges[i + 1];
    if (next && next[0] > to) rows.push({ kind: "closed", start: to, text: `No PT availability until ${clock12(next[0])}`, ...(shift[1] > to && shift[0] < next[0] && { sub: `Gym floor shift until ${clock12(shift[1])}` }) });
    if (!next) rows.push({ kind: "closed", start: to, text: `Availability ends ${clock12(to)}` });
  });
  return rows.sort((a, b) => a.start - b.start);
}
