// Kept apart from the personas (people.ts) on purpose: the website's on-demand enquiry code reaches
// the seed data, and must never carry the demo passwords (C-57 E7, public boundary checks).
//
// DEMO ONLY. These are public values in client-side code: they are not secrets, protect nothing
// and must never be reused for a real account or in production. Phase 1B replaces mock sign-in
// with Supabase Auth and deletes this file.

/** C-53 D1: the documented password of the supporting personas and of invited members (D2). */
export const DEMO_PASSWORD = "demo-password";

/** C-84: the owner-chosen passwords of the three role demo accounts (Member, Trainer, Owner). */
const ACCOUNT_PASSWORDS: Readonly<Record<string, string>> = {
  "sara@musclehub.com": "sara@123",
  "bharat@musclehub.com": "bharat@123",
  "suraj@musclehub.com": "suraj@123#2027",
};

/** The demo password an account signs in with. */
export const demoPasswordFor = (email: string): string => ACCOUNT_PASSWORDS[email] ?? DEMO_PASSWORD;

/** Fixed staff-issued demo credentials for the first visit only. */
export const firstVisit = { email: "member@musclehub.demo", fullName: "Sara Shah", temporary: "MuscleHub@123" };
