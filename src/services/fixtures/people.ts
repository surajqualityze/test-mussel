// Fictional people for the browser demo (FRONTEND-DATA-STRATEGY §4 "Fictional data").
// Every phone is in the reserved fake range +91 90000 0xxxx. Every email is @example.com, except the
// three role demo accounts the owner chose (C-84, @musclehub.com); the demo never sends email, so
// no demo record can reach a real person. Names are invented (Sara Shah is the Figma member).

import type { AppRole } from "@/types/enums";
import type { UserId } from "@/types/primitives";

/** Fake phone number n (1–99999) in the reserved demo range. */
export const demoPhone = (n: number) => `+9190000${String(n).padStart(5, "0")}`;
export const DEMO_PHONE_PATTERN = /^\+9190000\d{5}$/;
export const DEMO_EMAIL_PATTERN = /^[a-z0-9.+-]+@(example|musclehub)\.com$/;

export const personaKeys = ["owner", "receptionist", "trainer", "memberA", "memberB"] as const;
export type PersonaKey = (typeof personaKeys)[number];

export interface DemoPersona {
  key: PersonaKey;
  label: string;
  userId: UserId;
  email: string;
  fullName: string;
  staffRoles: AppRole[];
  /** Index into the generated member list (members sorted by join date) for member personas. */
  memberIndex: number | null;
}

/** AUTHENTICATION §3 demo personas, signed in by the mock auth service; there is no real security. */
export const personas: readonly DemoPersona[] = [
  {
    key: "owner",
    label: "Owner",
    userId: "a1b2c3d4-0001-4000-8000-000000000001" as UserId,
    email: "suraj@musclehub.com",
    fullName: "Suraj",
    staffRoles: ["owner"],
    memberIndex: null,
  },
  {
    key: "receptionist",
    label: "Receptionist",
    userId: "a1b2c3d4-0002-4000-8000-000000000002" as UserId,
    email: "desk.demo@example.com",
    fullName: "Arjun Menon",
    staffRoles: ["receptionist"],
    memberIndex: null,
  },
  {
    key: "trainer",
    label: "Trainer",
    userId: "a1b2c3d4-0005-4000-8000-000000000005" as UserId,
    email: "bharat@musclehub.com",
    fullName: "Bharat",
    staffRoles: ["trainer"],
    memberIndex: null,
  },
  {
    key: "memberA",
    label: "Member A",
    userId: "a1b2c3d4-0003-4000-8000-000000000003" as UserId,
    email: "sara@musclehub.com",
    fullName: "Sara Shah",
    staffRoles: [],
    memberIndex: 0,
  },
  {
    key: "memberB",
    label: "Member B",
    userId: "a1b2c3d4-0004-4000-8000-000000000004" as UserId,
    email: "member.b@example.com",
    fullName: "Rahul Desai",
    staffRoles: [],
    memberIndex: 1,
  },
];


export const DEMO_MEMBER_COUNT = 40;

const firstNames = [
  "Aditi", "Neel", "Sana", "Vikram", "Isha", "Karan", "Tara", "Dev", "Nisha", "Rohan",
  "Anaya", "Kabir", "Pooja", "Siddharth", "Leela", "Yash", "Divya", "Aman", "Ritu", "Farhan",
  "Gauri", "Manav", "Zoya", "Harsh", "Ira", "Varun", "Esha", "Nikhil", "Mira", "Om",
  "Shreya", "Tanvi", "Aarav", "Diya", "Kunal", "Lavanya", "Ved", "Prisha",
];
const lastNames = ["Bose", "Chawla", "Dutta", "Gill", "Joshi", "Kulkarni", "Mathur", "Naidu", "Rao", "Saxena", "Thakur", "Verma"];

/** 38 invented names after the two member personas; same order every time. */
export const demoMemberNames: readonly string[] = firstNames.map((f, i) => `${f} ${lastNames[(i * 5) % lastNames.length]}`);

export const emailFor = (fullName: string) => `${fullName.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`;

/** Trainer accounts that show each account state after sign-in (Figma 311:38696…38846). They use DEMO_PASSWORD. */
export const trainerStates = {
  "pending.trainer@musclehub.demo": { fullName: "Rohan Iyer", status: "pending_approval", username: "rohan.coaches" },
  "suspended.trainer@musclehub.demo": { fullName: "Naina Shetty", status: "suspended", username: "naina.lifts" },
  "inactive.trainer@musclehub.demo": { fullName: "Imran Qureshi", status: "inactive", username: "imran.trains" },
} as const;
