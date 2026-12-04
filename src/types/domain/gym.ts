// Gym, settings and opening hours (DATABASE-SCHEMA §3, GYM-SETTINGS §3).

import type { GymId, IsoDate, LocalTime, PhoneE164, PlanId, UserId, IsoInstant } from "@/types/primitives";

export interface GymAddress {
  line1: string | null;
  line2: string | null;
  locality: string | null;
  city: string | null;
  state: string | null;
  /** 6-digit Indian PIN code. */
  postalCode: string | null;
  /** ISO 3166-1 alpha-2, default `IN`. */
  country: string;
}

export interface Gym {
  id: GymId;
  slug: string;
  name: string;
  legalName: string | null;
  /** IANA zone, default `Asia/Kolkata`. Business dates are computed in it. */
  timezone: string;
  /** ISO 4217, default `INR`. */
  currency: string;
  address: GymAddress;
  latitude: number | null;
  longitude: number | null;
  phone: PhoneE164 | null;
  whatsapp: PhoneE164 | null;
  email: string | null;
  googleBusinessUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
}

export interface GymSettings {
  gymId: GymId;
  /** C-07: 0–60, default 0. */
  graceDays: number;
  /** A-12: 1–60, default 7. */
  expiringSoonDays: number;
  /** A-13: 1–180, default 30. */
  renewalWindowDays: number;
  /** A-05: 0–120, default 15. */
  checkinEarlyMinutes: number;
  /** C-05: 10–600, default 60. */
  duplicateScanSeconds: number;
  /** A-15: default `RCP`. */
  receiptPrefix: string;
  /** C-13: default `MH`; read-only after the first member. */
  memberCodePrefix: string;
  floorAreaSqm: number | null;
  zonesCount: number | null;
  showPublicMemberCount: boolean;
  // GYM-SETTINGS §3 fields not yet in DATABASE-SCHEMA §3 (columns to add in Phase 1B).
  receiptFooter: string | null;
  receiptShowLegalName: boolean;
  receiptShowAddress: boolean;
  scannerSoundsDefault: boolean;
  featuredPlanId: PlanId | null;
  updatedAt: IsoInstant;
  updatedBy: UserId | null;
}

/** ISO weekday, Monday = 1 … Sunday = 7. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Open or closed; when open, closing is after opening on the same date (no overnight hours, C-04). */
export type DayHours = { isClosed: true } | { isClosed: false; opensAt: LocalTime; closesAt: LocalTime };

export type OpeningHours = DayHours & { weekday: Weekday };

/** A special date (holiday, event) that takes precedence over weekday hours. */
export type HoursOverride = DayHours & { date: IsoDate; note: string | null };

/** The hours that apply on one gym date, after overrides. */
export type GymDayHours = DayHours & { date: IsoDate; source: "weekday" | "override"; note: string | null };

/**
 * `gymProfile(slug)` for the public website: published facts only. Server-safe, deterministic
 * data in Phase 1A (src/services/fixtures), never browser demo state.
 */
export interface PublicGymProfile {
  name: string;
  address: GymAddress;
  latitude: number | null;
  longitude: number | null;
  phone: PhoneE164 | null;
  whatsapp: PhoneE164 | null;
  email: string | null;
  googleBusinessUrl: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  hours: OpeningHours[];
  floorAreaSqm: number | null;
  zonesCount: number | null;
  /** Null unless the owner turned on "Show public member count". */
  memberCount: number | null;
}
