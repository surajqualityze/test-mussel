// Member Home: pure shaping of service data for display (MEMBER-APPLICATION §4). No business rules
// live here: membership status comes from `memberships.validity`, streaks from
// `progress.memberStreaks`, closed days from `gym.dayHours`. This only turns those answers into
// words and grids, so Phase 1B changes nothing here.

import { addDays, daysBetween, isoWeekStart, monthEnd, monthStart } from "@/lib/iso-date";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { MembershipView, MemberValidity } from "@/types/domain/memberships";
import type { IsoDate, IsoInstant } from "@/types/primitives";

/** COMPONENT-SYSTEM § Status pill: a membership ending within 7 days shows as expiring. */
export const EXPIRING_SOON_DAYS = 7;

const MINUTE = 60_000;

/** "Good morning" before noon, "Good afternoon" before 5 pm, then "Good evening" (gym-local). */
export function greeting(now: IsoInstant, timeZone: string): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(new Date(now)));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[0] ?? fullName;

/** "Fri, 4 Dec" style dates and "7:42 am" style times, in the gym's time zone. */
export function formatDay(date: IsoDate, options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}
export function formatTime(instant: IsoInstant | string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(instant)).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toLowerCase()}`);
}
/** "48 min", "1 h 23 min". */
export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

export interface MembershipSummary {
  tone: Tone;
  /** The status pill. */
  label: string;
  /** The plan the status is about, when there is one. */
  plan: string | null;
  /** One line under it. */
  detail: string;
  /** Shown when the member should act (grace, expiring with nothing queued, expired). */
  action: string | null;
}

/**
 * The status strip (MEMBER-APPLICATION §4): status pill, plan and validity. `memberships` tells
 * whether a renewal is already queued, so a member who has renewed isn't asked to renew again.
 */
export function membershipSummary(validity: MemberValidity, memberships: readonly MembershipView[]): MembershipSummary {
  const renewal = memberships.find((m) => m.status === "upcoming" && m.id !== validity.membershipId);
  const renewed = renewal ? `Renewed: next term starts ${formatDay(renewal.startDate, { day: "numeric", month: "short" })}` : null;
  const until = (date: IsoDate) => formatDay(date, { day: "numeric", month: "short", year: "numeric" });
  switch (validity.status) {
    case "none":
      return { tone: "neutral", label: "No membership", plan: null, detail: "You don't have a membership yet.", action: "Ask at reception to start one." };
    case "active": {
      const left = validity.daysLeft === 1 ? "1 day left" : `${validity.daysLeft} days left`;
      const expiring = validity.daysLeft <= EXPIRING_SOON_DAYS && !renewal;
      return {
        tone: expiring ? "warning" : "success",
        label: expiring ? "Expiring soon" : "Active",
        plan: validity.planName,
        detail: `Valid until ${until(validity.effectiveEndDate)} · ${left}`,
        action: expiring ? "Renew at reception" : renewed,
      };
    }
    case "grace":
      return {
        tone: "warning",
        label: "Grace period",
        plan: validity.planName,
        detail: `Ended ${until(validity.effectiveEndDate)}${validity.graceUntil ? ` · grace until ${until(validity.graceUntil)}` : ""}`,
        action: renewed ?? "Renew at reception",
      };
    case "expired":
      return { tone: "danger", label: "Expired", plan: validity.planName, detail: `Ended ${until(validity.effectiveEndDate)}`, action: renewed ?? "Renew at reception" };
    case "frozen":
      return {
        tone: "info",
        label: "Frozen",
        plan: validity.planName,
        detail: `${validity.frozenUntil ? `Frozen until ${until(validity.frozenUntil)} · ` : ""}Valid until ${until(validity.effectiveEndDate)}`,
        action: null,
      };
    case "upcoming":
      return { tone: "info", label: "Starts soon", plan: validity.planName, detail: validity.startsOn ? `Starts ${until(validity.startsOn)}` : "Starts soon", action: null };
    case "cancelled":
      return { tone: "neutral", label: "Cancelled", plan: validity.planName, detail: "This membership was cancelled", action: "Ask at reception about a new membership." };
  }
}

/** Sessions that count as a visit: all but voided ones, which earn no attendance credit (BR-14). */
const counted = (sessions: readonly AttendanceSession[]) => sessions.filter((s) => s.status !== "voided");

export type TodayVisit =
  | { kind: "inside"; checkInAt: IsoInstant; minutes: number }
  | { kind: "visited"; checkInAt: IsoInstant; checkOutAt: IsoInstant | null; minutes: number | null; autoClosed: boolean }
  | { kind: "not_yet"; lastVisit: IsoDate | null };

/**
 * Live attendance (MEMBER-APPLICATION §4): inside now (open session), visited today, or not yet
 * with the last visit. Times and durations come from the sessions as the service returns them.
 */
export function todayVisit(sessions: readonly AttendanceSession[], today: IsoDate, now: IsoInstant): TodayVisit {
  const visits = counted(sessions).sort((a, b) => Date.parse(b.checkInAt) - Date.parse(a.checkInAt));
  const open = visits.find((s) => s.status === "open");
  if (open) return { kind: "inside", checkInAt: open.checkInAt, minutes: (Date.parse(now) - Date.parse(open.checkInAt)) / MINUTE };
  const todays = visits.filter((s) => s.gymDate === today);
  if (todays.length > 0) {
    const first = todays.at(-1)!;
    const last = todays[0]!;
    const seconds = todays.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0);
    return { kind: "visited", checkInAt: first.checkInAt, checkOutAt: last.checkOutAt, minutes: seconds > 0 ? seconds / 60 : null, autoClosed: last.status === "auto_closed" };
  }
  const before = visits.find((s) => s.gymDate < today);
  return { kind: "not_yet", lastVisit: before?.gymDate ?? null };
}

/** "today", "yesterday", "on Mon, 30 Nov". */
export function relativeDay(date: IsoDate, today: IsoDate): string {
  const ago = daysBetween(date, today);
  return ago === 0 ? "today" : ago === 1 ? "yesterday" : `on ${formatDay(date)}`;
}

export interface CalendarDay {
  date: IsoDate;
  visited: boolean;
  /** No opening hours that day (weekday closed or a closed override); unknown while loading. */
  closed: boolean | null;
  isToday: boolean;
  isFuture: boolean;
}

/** The days a calendar grid covers: this ISO week (Mon–Sun), or this calendar month. */
export const weekDates = (today: IsoDate): IsoDate[] => Array.from({ length: 7 }, (_, i) => addDays(isoWeekStart(today), i));
export function monthDates(today: IsoDate): IsoDate[] {
  const start = monthStart(today);
  return Array.from({ length: daysBetween(start, monthEnd(today)) + 1 }, (_, i) => addDays(start, i));
}

export function calendarDays(dates: readonly IsoDate[], today: IsoDate, sessions: readonly AttendanceSession[], closedDays: ReadonlyMap<IsoDate, boolean> | null): CalendarDay[] {
  const visited = new Set(counted(sessions).map((s) => s.gymDate));
  return dates.map((date) => ({ date, visited: visited.has(date), closed: closedDays?.get(date) ?? null, isToday: date === today, isFuture: date > today }));
}

/** Days visited so far in the grid (one per day, however many sessions: BR-3). */
export const visitCount = (days: readonly CalendarDay[]): number => days.filter((d) => d.visited && !d.isFuture).length;
/** Open days so far, today included, for "3 of 5 open days". */
export const openDaysSoFar = (days: readonly CalendarDay[]): number => days.filter((d) => !d.isFuture && d.closed === false).length;
