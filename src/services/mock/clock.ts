// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The demo clock (FRONTEND-DATA-STRATEGY §4–6). Business dates are gym-local (Asia/Kolkata).
// "Set mock clock" pins "now" to a fixed instant, stored under `…:clock`, so reviewers can try
// expiry, grace and auto-checkout without waiting. Read only after mount, never during render.

import { z } from "zod";
import type { IsoDate, IsoInstant } from "@/types/primitives";

export const GYM_TIME_ZONE = "Asia/Kolkata";

export const clockSettingSchema = z.object({ fixedNow: z.iso.datetime({ offset: true }).nullable() });
export type ClockSetting = { fixedNow: IsoInstant | null };
export const REAL_CLOCK: ClockSetting = { fixedNow: null };

const dateInZone = new Intl.DateTimeFormat("en-CA", { timeZone: GYM_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Gym-local calendar date of an instant: `YYYY-MM-DD`. */
export const gymDateOf = (instant: Date | number | string): IsoDate => dateInZone.format(new Date(instant)) as IsoDate;

export interface DemoClock {
  now(): IsoInstant;
  today(): IsoDate;
}

export function createClock(setting: ClockSetting, realNow: () => number = Date.now): DemoClock {
  const now = () => (setting.fixedNow ? new Date(setting.fixedNow) : new Date(realNow())).toISOString() as IsoInstant;
  return { now, today: () => gymDateOf(now()) };
}

/** An instant at a gym-local wall-clock time on a gym date (IST has no daylight saving: +05:30). */
export const gymInstant = (date: IsoDate, time: string): IsoInstant =>
  new Date(`${date}T${time.length === 5 ? `${time}:00` : time}+05:30`).toISOString() as IsoInstant;
