// Kept apart from the personas (people.ts) on purpose: the website's on-demand enquiry code reaches
// the seed data, and must never carry the demo password (C-57 E7, public boundary checks).
/**
 * DEMO ONLY (C-53 D1): the one documented password every persona signs in with. It is not a
 * secret and protects nothing; no password is ever stored. Invited members use it too (D2).
 */
export const DEMO_PASSWORD = "demo-password";
