// The Trainer Portal's rules as pure functions: the demo service enforces them and the screens show
// them, so both read one copy (like src/lib/auth/portals.ts). "Now" is always passed in.

import { addDays, daysBetween, isoWeekday } from "@/lib/iso-date";
import type { ClientPack, TimeRange, TrainerBooking, TrainerClient, TrainerRecord } from "@/services/contracts/trainer";
import type { IsoDate, IsoInstant } from "@/types/primitives";

export const SESSION_MINUTES = 60;
/** SA-11: members ask up to 14 days ahead and at least 12 hours before; requests lapse 2 hours before. */
export const BOOKING_DAYS = 14;
export const NOTICE_HOURS = 12;
export const EXPIRY_HOURS = 2;
/** BK-9: a no-show can be recorded 15 minutes after the start. */
export const NO_SHOW_MINUTES = 15;
/** SA-13: "expiring" is at most 14 days or 3 sessions. */
export const EXPIRING_DAYS = 14;
export const EXPIRING_SESSIONS = 3;
/** SA-14 */
export const RECOMMENDATION_DAYS = 14;
/** C-76: the staff QR changes every 20 s and works for 30 s. */
export const QR_SECONDS = 20;
export const QR_VALID_SECONDS = 30;

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const IST = 330 * MINUTE;

const ms = (t: string) => Date.parse(t);
/** Gym-local (IST, no daylight saving) date and minutes since midnight. */
export const dayOf = (at: string): IsoDate => new Date(ms(at) + IST).toISOString().slice(0, 10) as IsoDate;
export const minuteOf = (at: string): number => Math.floor(((ms(at) + IST) % (24 * HOUR)) / MINUTE);
export const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const clock = (total: number): string => `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
export const at = (day: IsoDate, minute: number): IsoInstant => new Date(ms(`${day}T00:00:00Z`) - IST + minute * MINUTE).toISOString() as IsoInstant;
export const endOf = (b: Pick<TrainerBooking, "start">): number => ms(b.start) + SESSION_MINUTES * MINUTE;

/** C-71: a completed session, a late cancellation and a no-show each use one session. */
export const usesSession = (b: Pick<TrainerBooking, "status">) => b.status === "completed" || b.status === "cancelled_late" || b.status === "no_show";
export const isOpen = (b: Pick<TrainerBooking, "status">) => b.status === "pending" || b.status === "confirmed";

export interface PackUse { used: number; left: number; booked: number; requested: number; free: number; state: "active" | "expiring" | "completed" | "expired" }

export function packUse(pack: ClientPack, bookings: readonly TrainerBooking[], today: IsoDate): PackUse {
  const own = bookings.filter((b) => b.packId === pack.id);
  const used = own.filter(usesSession).length;
  const booked = own.filter((b) => b.status === "confirmed").length;
  const left = Math.max(0, pack.sessions - used);
  const state = left === 0 ? "completed" : pack.expires < today ? "expired" : left <= EXPIRING_SESSIONS || daysBetween(today, pack.expires) <= EXPIRING_DAYS ? "expiring" : "active";
  return { used, left, booked, requested: own.filter((b) => b.status === "pending").length, free: Math.max(0, left - booked), state };
}

/** 1-based place of a booking in its pack, counting used and planned sessions in date order. */
export function sessionNumber(booking: TrainerBooking, bookings: readonly TrainerBooking[]): number {
  return bookings.filter((b) => b.packId === booking.packId && b.id !== booking.id && (usesSession(b) || isOpen(b)) && b.start < booking.start).length + 1;
}

export type ClientState = "active" | "expiring" | "completed" | "inactive";
export function clientPack(client: Pick<TrainerClient, "id">, packs: readonly ClientPack[]): ClientPack | undefined {
  return packs.filter((p) => p.clientIds.includes(client.id)).sort((a, b) => b.start.localeCompare(a.start))[0];
}
export function clientState(client: Pick<TrainerClient, "id">, r: Pick<TrainerRecord, "packs" | "bookings">, today: IsoDate): ClientState {
  const pack = clientPack(client, r.packs);
  if (!pack) return "inactive";
  const { state } = packUse(pack, r.bookings, today);
  return state === "expired" ? "inactive" : state;
}

export const rangesFor = (day: IsoDate, week: readonly TimeRange[][]): TimeRange[] => week[isoWeekday(day) - 1] ?? [];
export const isOff = (day: IsoDate, r: Pick<TrainerRecord, "timeOff">) => r.timeOff.some((t) => t.status === "approved" && t.from <= day && day <= t.to);
export function insideHours(start: string, r: Pick<TrainerRecord, "week">): boolean {
  const from = minuteOf(start);
  return rangesFor(dayOf(start), r.week).some((x) => minutes(x.from) <= from && from + SESSION_MINUTES <= minutes(x.to));
}
export const overlaps = (a: string, b: string) => Math.abs(ms(a) - ms(b)) < SESSION_MINUTES * MINUTE;

export interface Slot { start: IsoInstant; state: "open" | "booked" | "pending" | "unavailable" }
/** Every hour that fits a day's ranges, as members see it. Booked and requested times keep their own start. */
export function slotsFor(day: IsoDate, r: TrainerRecord, now: string): Slot[] {
  const taken = r.bookings.filter((b) => isOpen(b) && dayOf(b.start) === day).map((b): Slot => ({ start: b.start, state: b.status === "pending" ? "pending" : "booked" }));
  const free: Slot[] = [];
  for (const x of isOff(day, r) ? [] : rangesFor(day, r.week)) {
    let t = minutes(x.from);
    while (t + SESSION_MINUTES <= minutes(x.to)) {
      const start = at(day, t);
      const clash = taken.find((s) => overlaps(s.start, start));
      if (clash) { t = Math.max(t + 30, minuteOf(clash.start) + SESSION_MINUTES); continue; }
      const lead = ms(start) - ms(now);
      free.push({ start, state: lead >= NOTICE_HOURS * HOUR && lead <= BOOKING_DAYS * 24 * HOUR ? "open" : "unavailable" });
      t += SESSION_MINUTES;
    }
  }
  return [...taken, ...free].sort((a, b) => a.start.localeCompare(b.start));
}

export type CheckKey = "hours" | "leave" | "clash" | "expiry" | "sessions" | "lapsed";
export interface Check { key: CheckKey; ok: boolean; clash?: TrainerBooking }
/** What must hold before a request can be confirmed (BK-3…BK-7). */
export function bookingChecks(b: TrainerBooking, r: TrainerRecord, now: string): Check[] {
  const pack = r.packs.find((p) => p.id === b.packId)!;
  const clash = r.bookings.find((x) => x.id !== b.id && x.status === "confirmed" && overlaps(x.start, b.start));
  return [
    { key: "hours", ok: insideHours(b.start, r) },
    { key: "leave", ok: !isOff(dayOf(b.start), r) },
    { key: "clash", ok: !clash, ...(clash && { clash }) },
    { key: "expiry", ok: dayOf(b.start) <= pack.expires },
    { key: "sessions", ok: packUse(pack, r.bookings, dayOf(now)).free > 0 },
    { key: "lapsed", ok: ms(b.start) - ms(now) > EXPIRY_HOURS * HOUR },
  ];
}

/** Whether a cancellation this close to the start would use the member's session (C-71). */
export const isLate = (start: string, now: string) => ms(start) - ms(now) < NOTICE_HOURS * HOUR;

/** First problem with a day's ranges, or null. */
export function rangeProblem(ranges: readonly TimeRange[], open = "05:30", close = "22:30"): "order" | "short" | "overlap" | "gym" | null {
  const sorted = [...ranges].sort((a, b) => a.from.localeCompare(b.from));
  if (sorted.some((x) => x.to <= x.from)) return "order";
  if (sorted.some((x) => minutes(x.to) - minutes(x.from) < SESSION_MINUTES)) return "short";
  if (sorted.some((x, i) => i > 0 && x.from < sorted[i - 1]!.to)) return "overlap";
  if (sorted.some((x) => x.from < open || x.to > close)) return "gym";
  return null;
}

export const recommendationEnds = (sent: string): IsoDate => addDays(dayOf(sent), RECOMMENDATION_DAYS);
export const openShift = (r: Pick<TrainerRecord, "shifts">) => r.shifts.find((s) => s.in && !s.out);
export const profileComplete = (r: Pick<TrainerRecord, "profile">) => !!r.profile.bio && r.profile.specialisations.length > 0 && r.profile.languages.length > 0 && !!r.profile.experience;
/** A request nobody answered lapses 2 hours before it starts (SA-11). */
export const hasLapsed = (b: Pick<TrainerBooking, "status" | "start">, now: string) => b.status === "pending" && ms(b.start) - ms(now) <= EXPIRY_HOURS * HOUR;
