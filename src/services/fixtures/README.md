# Seed data (fixtures)

Deterministic seed data for the Phase 1A browser demo, and the source for tests and a future
staging seed (FRONTEND-DATA-STRATEGY §2, §7). Everything here is **server-safe**: plain constants
and pure functions, with no browser APIs and no imports from `src/services/mock` (lint enforces it).

| File | What | Used by |
|---|---|---|
| `gym.ts` | Gym, default settings, the public gym profile, **demo opening hours** | Public site (profile), demo store |
| `plans.ts` | Public plan catalogue (no prices), **demo prices and freeze limits**, a demo preset discount | Public site (`publicPlans`), demo store |
| `people.ts` | Demo personas (the three C-84 role accounts and two supporting personas), invented member names, fake phone and email helpers | Demo store, mock sign-in |
| `demo-password.ts` | The demo passwords: one per C-84 role account, and the shared one for the other personas (C-53 D1); on their own so website code never reaches them | Mock sign-in, dev tools |
| `leads.ts` | Invented leads for the pipeline | Demo store |
| `exercises.json` | Ten demo exercises (Full Body A and B) in EXERCISE-STARTER-CATALOG's content format; general text, no media, **not reviewed by a trainer** [C-65] | Demo store; source for the Phase 1B seed (C-37) |
| `workouts.ts` | Workout categories, fixed exercise ids, the two library templates, Member A's plan days, the demo-content label | Demo store |

## Demo-only values (C-51)

Demo prices (₹1,000 / ₹2,500 / ₹4,500 / ₹8,000), freeze limits and opening hours
(06:00–22:00 Monday to Saturday, Sunday closed) are invented so the demo can sell memberships and
run the scanner. They are **not the gym's**, appear only in browser demo data and demo-labelled
screens, and never on the public website, which shows "Ask at reception" and no hours until the
owner answers Q-01 and Q-02.

## Personas

| Persona | Name | Email | Password | Signs in at | Can do |
|---|---|---|---|---|---|
| Owner (C-84) | Suraj | suraj@musclehub.com | `suraj@123#2027` | `/admin/login` | Everything (owner role) → `/admin` |
| Receptionist | Arjun Menon | desk.demo@example.com | `demo-password` | `/admin/login` | Desk work (receptionist role) → `/admin/scanner` |
| Trainer (C-84) | Bharat | bharat@musclehub.com | `bharat@123` | `/trainer/login` | Trainer Portal (trainer role) → `/trainer` |
| Member A (C-84) | Sara Shah | sara@musclehub.com | `sara@123` | `/login` | Member app; first member (MH-00001) → `/app` |
| First visit (C-86) | Sara Shah | member@musclehub.demo | `MuscleHub@123` once, then `demo-password` | `/login` | Separate gym-issued fixture loaded on demand. The temporary password expires when both consents and the password form are saved. Use invented data only. |
| Member B | Rahul Desai | member.b@example.com | `demo-password` | `/login` | Member app; second member (MH-00002) → `/app` |

The three role accounts use the passwords the owner chose (C-84, `demoPasswordFor()` in
`demo-password.ts`); every other persona and invited member uses the shared **`demo-password`**
(`DEMO_PASSWORD`, C-53 D1). They live apart from `people.ts` so the website's enquiry code never
carries them (C-57 E7). Members who accept an invite in the demo use the shared password: the
password they choose is checked and then discarded, and so is a new password chosen for any
account in this table. Members registered at the desk have their own password, kept only as a
salted hash in the demo data, and can change it. No password is ever stored as text.

Each account signs in only on its own screen: mock sign-in refuses the wrong one with `FORBIDDEN`
before any session starts, and the screen links to the right one.

**These are public demo values, not secrets, and this is not security.** The passwords sit in
client-side code, anyone can sign in as any persona, and the demo session sits in `localStorage`
where browser dev tools can change it. Never reuse these credentials anywhere real. Phase 1B
replaces mock sign-in with Supabase Auth behind the same `AuthService` contract.

## Fictional data rules

- Phones are in the reserved fake range `+91 90000 0xxxx`; emails end in `@example.com`, except the three C-84 role accounts on `@musclehub.com`, which the demo never emails.
- Names are invented. QR tokens use the real format (`mh1_` + 43 base64url characters) but come
  from a fixed seed, so they are not secret.
- Never enter real personal data into the demo.
- Membership, payment and attendance history is generated through the mock rules (F2c).
