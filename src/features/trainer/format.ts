// How the Trainer Portal words dates, times, packages and states. Pure; "now" is always passed in.

import { addDays, daysBetween, isoWeekday } from "@/lib/iso-date";
import { clientPack, dayOf, HOUR, isOpen, MINUTE, minuteOf, minutes, packUse, SESSION_MINUTES, sessionNumber } from "@/lib/trainer/rules";
import type { BookingStatus, ClientPack, PackCategory, TemplateExercise, TimeRange, TrainerBooking, TrainerClient, TrainerView } from "@/services/contracts/trainer";
import type { IsoDate } from "@/types/primitives";

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
  return (day: string) => f.format(new Date(`${day.slice(0, 10)}T00:00:00Z`)).replace(",", "").replace("Sept", "Sep");
};
/** "Tue 8 Dec" */
export const shortDay = format({ weekday: "short", day: "numeric", month: "short" });
/** "Tuesday 8 December" */
export const longDay = format({ weekday: "long", day: "numeric", month: "long" });
/** "13 Feb" and "13 Feb 2027" */
export const dayMonth = format({ day: "numeric", month: "short" });
export const fullDate = format({ day: "numeric", month: "short", year: "numeric" });
/** "Mar 2025" */
export const monthYear = format({ month: "short", year: "numeric" });
export const weekdayShort = format({ weekday: "short" });
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** Minutes since midnight as "7:00 am". */
export const clock12 = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m % 1440 < 720 ? "am" : "pm"}`;
export const timeOf = (at: string) => clock12(minuteOf(at));
/** "7:00 – 8:00 am": the first half drops its am/pm when both match. */
export function span(from: number, to: number, dash = " – "): string {
  const [a, b] = [clock12(from), clock12(to)];
  return `${a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a}${dash}${b}`;
}
export const sessionSpan = (start: string) => span(minuteOf(start), minuteOf(start) + SESSION_MINUTES);
export const rangeText = (r: TimeRange) => span(minutes(r.from), minutes(r.to), "–");
export const hoursText = (ranges: readonly TimeRange[]) => ranges.map(rangeText).join(" · ") || "Day off";

export function relativeDay(day: IsoDate, now: string): string {
  const n = daysBetween(dayOf(now), day);
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : shortDay(day);
}
/** The same inside a sentence: "today", but still "Fri 4 Dec". */
export const midDay = (day: IsoDate, now: string) => relativeDay(day, now).replace(/^(To|Yes)/, (t) => t.toLowerCase());
/** "Today, 7:00 am" */
export const when = (at: string, now: string) => `${relativeDay(dayOf(at), now)}, ${timeOf(at)}`;
export const midWhen = (at: string, now: string) => `${midDay(dayOf(at), now)}, ${timeOf(at)}`;
export function duration(ms: number): string {
  const m = Math.max(0, Math.round(ms / MINUTE));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ""}`;
}
export const until = (at: string, now: string) => {
  const left = Date.parse(at) - Date.parse(now);
  return left <= 0 ? "now" : left < 24 * HOUR ? `in ${duration(left)}` : `in ${Math.round(left / (24 * HOUR))} days`;
};
export const greeting = (now: string) => (minuteOf(now) < 720 ? "Good morning" : minuteOf(now) < 1020 ? "Good afternoon" : "Good evening");
export const weekOf = (day: IsoDate): IsoDate[] => Array.from({ length: 7 }, (_, i) => addDays(day, i + 1 - isoWeekday(day)));

export const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const first = (name: string) => name.split(" ")[0]!;
/** "@sara.shah", or the member code for a gym member without a username. */
export const handle = (c: Pick<TrainerClient, "username" | "memberCode">) => (c.username ? `@${c.username}` : c.memberCode);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const categoryName: Record<PackCategory, string> = {
  personal: "Personal Training", strength: "Strength Training", weight: "Weight Loss", muscle: "Muscle Building",
  functional: "Functional Training", sports: "Sports Conditioning", mobility: "Rehabilitation / Mobility", custom: "Custom Package",
};
export const packSize = (p: ClientPack) => `${p.clientIds.length > 1 ? "Buddy" : "Single"} ${p.sessions}`;
export const packName = (p: ClientPack) => `${categoryName[p.category]} · ${packSize(p)}`;

export type Tone = "success" | "info" | "warning" | "danger" | "neutral";
export const statusLook: Record<BookingStatus, { label: string; tone: Tone; icon?: "check" | "clock" | "close" | "alert" }> = {
  pending: { label: "Pending", tone: "warning", icon: "clock" },
  confirmed: { label: "Confirmed", tone: "info", icon: "check" },
  completed: { label: "Done", tone: "neutral", icon: "check" },
  no_show: { label: "No-show", tone: "danger", icon: "alert" },
  cancelled_late: { label: "Late cancel", tone: "warning", icon: "alert" },
  cancelled_early: { label: "Cancelled", tone: "neutral", icon: "close" },
  cancelled_by_trainer: { label: "You cancelled", tone: "neutral", icon: "close" },
  declined: { label: "Declined", tone: "neutral", icon: "close" },
  expired: { label: "Expired", tone: "neutral", icon: "clock" },
};

export interface Booked { booking: TrainerBooking; pack: ClientPack; clients: TrainerClient[]; names: string; handles: string; number: number }
/** A booking with its package and people, for any row or screen. */
export function describe(booking: TrainerBooking, v: TrainerView): Booked {
  const pack = v.packs.find((p) => p.id === booking.packId)!;
  const clients = pack.clientIds.map((id) => v.clients.find((c) => c.id === id)!);
  return { booking, pack, clients, names: clients.map((c) => c.name).join(" + "), handles: clients.map(handle).join(", "), number: sessionNumber(booking, v.bookings) };
}
export const sessionText = (b: Booked) => `Session ${b.number} of ${b.pack.sessions}`;
export const balanceOf = (pack: ClientPack, v: TrainerView) => packUse(pack, v.bookings, dayOf(v.now));
export const packOf = (client: TrainerClient, v: TrainerView) => clientPack(client, v.packs);
export const nextBooking = (pack: ClientPack | undefined, v: TrainerView) => pack && v.bookings.find((b) => b.packId === pack.id && isOpen(b) && Date.parse(b.start) + HOUR > Date.parse(v.now));
export const dose = (e: Pick<TemplateExercise, "sets" | "reps" | "unit">) => `${e.sets} × ${e.reps}${e.unit === "s" ? " s" : ""}`;
