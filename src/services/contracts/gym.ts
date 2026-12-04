// GymService: gym profile, settings, opening hours and overrides (GYM-SETTINGS, DATABASE-SCHEMA §3).

import { z } from "zod";
import type { Gym, GymDayHours, GymSettings, HoursOverride, OpeningHours } from "@/types/domain/gym";
import type { GymId, IsoDate } from "@/types/primitives";
import {
  isoDateSchema,
  localTimeSchema,
  optionalEmailSchema,
  optionalHttpsUrlSchema,
  optionalPhoneSchema,
  optionalTextSchema,
  planIdSchema,
  textSchema,
  type DateRange,
} from "./common";

const pinSchema = z
  .union([z.literal(""), z.null(), z.undefined(), z.string().trim().regex(/^\d{6}$/, { error: "PIN code is 6 digits." })])
  .optional()
  .transform((v) => (v ? v : null));

const coordinate = (limit: number, label: string) =>
  z
    .number()
    .min(-limit, { error: `${label} must be between −${limit} and ${limit}.` })
    .max(limit, { error: `${label} must be between −${limit} and ${limit}.` })
    .nullable();

export const gymProfileSchema = z.object({
  name: textSchema(2, 120, "Gym name"),
  legalName: optionalTextSchema(200, "Legal name"),
  address: z.object({
    line1: optionalTextSchema(200, "Address line 1"),
    line2: optionalTextSchema(200, "Address line 2"),
    locality: optionalTextSchema(120, "Locality"),
    city: optionalTextSchema(120, "City"),
    state: optionalTextSchema(120, "State"),
    postalCode: pinSchema,
    country: z.string().regex(/^[A-Z]{2}$/).default("IN"),
  }),
  latitude: coordinate(90, "Latitude"),
  longitude: coordinate(180, "Longitude"),
  phone: optionalPhoneSchema,
  whatsapp: optionalPhoneSchema,
  email: optionalEmailSchema,
  googleBusinessUrl: optionalHttpsUrlSchema,
  instagramUrl: optionalHttpsUrlSchema,
  youtubeUrl: optionalHttpsUrlSchema,
});
export type GymProfileInput = z.output<typeof gymProfileSchema>;

/** Every field optional: a settings section saves only its own fields. Ranges from DATABASE-SCHEMA §3. */
export const gymSettingsPatchSchema = z
  .object({
    graceDays: z.number().int().min(0).max(60),
    expiringSoonDays: z.number().int().min(1).max(60),
    renewalWindowDays: z.number().int().min(1).max(180),
    checkinEarlyMinutes: z.number().int().min(0).max(120),
    duplicateScanSeconds: z.number().int().min(10).max(600),
    receiptPrefix: z.string().trim().regex(/^[A-Z0-9]{1,8}$/, { error: "Use 1–8 capital letters or digits." }),
    memberCodePrefix: z.string().trim().regex(/^[A-Z]{1,4}$/, { error: "Use 1–4 capital letters." }),
    floorAreaSqm: z.number().int().positive().nullable(),
    zonesCount: z.number().int().positive().nullable(),
    showPublicMemberCount: z.boolean(),
    receiptFooter: optionalTextSchema(300, "Receipt footer"),
    receiptShowLegalName: z.boolean(),
    receiptShowAddress: z.boolean(),
    scannerSoundsDefault: z.boolean(),
    featuredPlanId: planIdSchema.nullable(),
  })
  .partial();
export type GymSettingsPatch = z.output<typeof gymSettingsPatchSchema>;

/** Open with closing after opening on the same day, or closed (C-04: no overnight hours). */
export const dayHoursSchema = z
  .discriminatedUnion("isClosed", [
    z.object({ isClosed: z.literal(true) }),
    z.object({ isClosed: z.literal(false), opensAt: localTimeSchema, closesAt: localTimeSchema }),
  ])
  .refine((h) => h.isClosed || h.closesAt > h.opensAt, { error: "Closing time must be after opening time.", path: ["closesAt"] });

const weekdaySchema = z.literal([1, 2, 3, 4, 5, 6, 7]);

/** All seven days, Monday (1) to Sunday (7), each exactly once. */
export const weekHoursSchema = z
  .array(z.intersection(dayHoursSchema, z.object({ weekday: weekdaySchema })))
  .length(7)
  .refine((days) => new Set(days.map((d) => d.weekday)).size === 7, { error: "Each weekday must appear once." });
export type WeekHoursInput = z.output<typeof weekHoursSchema>;

export const hoursOverrideSchema = z.intersection(
  dayHoursSchema,
  z.object({ date: isoDateSchema, note: optionalTextSchema(80, "Note") }),
);
export type HoursOverrideInput = z.output<typeof hoursOverrideSchema>;

export interface GymService {
  getGym(gymId: GymId): Promise<Gym>;
  updateProfile(gymId: GymId, input: GymProfileInput): Promise<Gym>;
  getSettings(gymId: GymId): Promise<GymSettings>;
  updateSettings(gymId: GymId, patch: GymSettingsPatch): Promise<GymSettings>;
  getHours(gymId: GymId): Promise<OpeningHours[]>;
  setHours(gymId: GymId, input: WeekHoursInput): Promise<OpeningHours[]>;
  listOverrides(gymId: GymId, range: DateRange): Promise<HoursOverride[]>;
  setOverride(gymId: GymId, input: HoursOverrideInput): Promise<HoursOverride>;
  removeOverride(gymId: GymId, date: IsoDate): Promise<void>;
  /** The hours in force on a gym date, overrides first. */
  dayHours(gymId: GymId, date: IsoDate): Promise<GymDayHours>;
}
