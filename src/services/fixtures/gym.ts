// Gym seed data (FRONTEND-DATA-STRATEGY §2). Deterministic and server-safe: plain constants, no
// browser APIs, no demo store. Real facts the owner hasn't supplied (address, phone, hours: Q-01)
// are null here, and the website hides what is null (CONTENT-PLACEHOLDERS).

import type { Gym, GymSettings, OpeningHours, PublicGymProfile } from "@/types/domain/gym";
import type { GymId, LocalTime } from "@/types/primitives";

export const GYM_ID = "6d1f6c2a-3b0e-4f53-9a51-0c7b7a1e2d01" as GymId;
export const GYM_SLUG = "mussel-hub";

export const gym: Gym = {
  id: GYM_ID,
  slug: GYM_SLUG,
  name: "Mussel Hub",
  legalName: null,
  timezone: "Asia/Kolkata",
  currency: "INR",
  address: { line1: null, line2: null, locality: null, city: null, state: null, postalCode: null, country: "IN" },
  latitude: null,
  longitude: null,
  phone: null,
  whatsapp: null,
  email: null,
  googleBusinessUrl: null,
  instagramUrl: null,
  youtubeUrl: null,
};

/** DATABASE-SCHEMA §3 defaults. */
export const defaultSettings: Omit<GymSettings, "updatedAt"> = {
  gymId: GYM_ID,
  graceDays: 0,
  expiringSoonDays: 7,
  renewalWindowDays: 30,
  checkinEarlyMinutes: 15,
  duplicateScanSeconds: 60,
  receiptPrefix: "RCP",
  memberCodePrefix: "MH",
  floorAreaSqm: null,
  zonesCount: null,
  showPublicMemberCount: false,
  receiptFooter: null,
  receiptShowLegalName: true,
  receiptShowAddress: true,
  scannerSoundsDefault: true,
  featuredPlanId: null,
  updatedBy: null,
};

const open = (opensAt: string, closesAt: string) => ({ isClosed: false as const, opensAt: opensAt as LocalTime, closesAt: closesAt as LocalTime });

/**
 * DEMO HOURS, not the gym's: invented so the demo scanner has a check-in window (C-51). Used only
 * in browser demo data, never on the public website, which shows no hours until Q-01 is answered.
 */
export const demoOpeningHours: OpeningHours[] = [
  { weekday: 1, ...open("06:00", "22:00") },
  { weekday: 2, ...open("06:00", "22:00") },
  { weekday: 3, ...open("06:00", "22:00") },
  { weekday: 4, ...open("06:00", "22:00") },
  { weekday: 5, ...open("06:00", "22:00") },
  { weekday: 6, ...open("06:00", "22:00") },
  { weekday: 7, isClosed: true },
];

/** What the public website may show today: only published facts, so almost everything is null. */
export const publicGymProfile: PublicGymProfile = {
  name: gym.name,
  address: gym.address,
  latitude: null,
  longitude: null,
  phone: null,
  whatsapp: null,
  email: null,
  googleBusinessUrl: null,
  instagramUrl: null,
  youtubeUrl: null,
  hours: [],
  floorAreaSqm: null,
  zonesCount: null,
  memberCount: null,
};
