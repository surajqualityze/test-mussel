# Seed data (fixtures)

Deterministic seed data for the Phase 1A browser demo, and the source for tests and a future
staging seed (FRONTEND-DATA-STRATEGY §2, §7). Everything here is **server-safe**: plain constants
and pure functions, with no browser APIs and no imports from `src/services/mock` (lint enforces it).

| File | What | Used by |
|---|---|---|
| `gym.ts` | Gym, default settings, the public gym profile, **demo opening hours** | Public site (profile), demo store |
| `plans.ts` | Public plan catalogue (no prices), **demo prices and freeze limits**, a demo preset discount | Public site (`publicPlans`), demo store |
| `people.ts` | Demo personas, invented member names, fake phone and email helpers | Demo store, mock sign-in |
| `demo-password.ts` | The one documented demo password (C-53 D1), on its own so website code never reaches it | Mock sign-in, dev tools |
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

| Persona | Name | Email | Can do |
|---|---|---|---|
| Owner | Kavya Iyer | owner.demo@example.com | Everything (owner role) |
| Receptionist | Arjun Menon | desk.demo@example.com | Desk work (receptionist role) |
| Member A | Meera Pillai | member.a@example.com | Member app; first member (MH-00001) |
| Member B | Rahul Desai | member.b@example.com | Member app; second member (MH-00002) |

Every persona signs in with the shared demo password **`demo-password`** (`DEMO_PASSWORD` in
`demo-password.ts`, kept out of `people.ts` so the website's enquiry code never carries it; C-53, C-57 E7). Members who accept an invite in the demo use the same password: the password
they choose is checked and then discarded. No password is ever stored.

`/login` shows the Owner's demo sign-in (`owner.demo@example.com` with the shared demo password) for
testers (C-80; it replaced a separate demo admin alias).

**There is no real security**: anyone can sign in as any persona, and the demo session sits in
`localStorage` where browser dev tools can change it.

## Fictional data rules

- Phones are in the reserved fake range `+91 90000 0xxxx`; emails end in `@example.com`.
- Names are invented. QR tokens use the real format (`mh1_` + 43 base64url characters) but come
  from a fixed seed, so they are not secret.
- Never enter real personal data into the demo.
- Membership, payment and attendance history is generated through the mock rules (F2c).
