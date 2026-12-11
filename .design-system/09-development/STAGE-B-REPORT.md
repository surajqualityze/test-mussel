# Stage B Report: Architecture Planning and Blueprint (2026-12-11)

> **Status: documentation and Figma only, awaiting owner approval.** No application code, dependency, database, migration, infrastructure, commit, push or deployment change. Implementation has not started. Decisions to approve: [DECISION-SUMMARY §7](../01-product/DECISION-SUMMARY.md).

## 1. Decisions resolved

- **Already confirmed, no action needed:** C-66…C-77 (Stage A). Recorded in [DECISION-SUMMARY §1](../01-product/DECISION-SUMMARY.md).
- **New:** C-78, the owner's authorisation of the third Figma page "Architecture".
- **Inconsistencies fixed in the documents** ([DECISION-SUMMARY §6](../01-product/DECISION-SUMMARY.md)):
  - QR timing. The spec said 30 s steps; seven approved screens say "refreshes every 20 seconds" and "codes last 30 seconds". The **spec was changed to match the screens**: a new code every 20 s, each valid for 30 s by server time. Changed in ADR-006, SA-05, SECURITY, QR-ATTENDANCE §13, DATABASE-COMPARISON and IMPLEMENTATION-ROADMAP. No approved screen was changed.
  - Old table names are now marked superseded (DATABASE-SCHEMA §16).
  - Money was mixed between rupees and paise; the rule is now integer paise everywhere (§16.2).
  - Q-13 reworded so it no longer conflicts with C-72.
  - README and PROGRESS-TRACKER status lines updated. The old wording is kept and labelled superseded.

## 2. Decisions still requiring approval

**Technical, recommended as a batch, safe to decide from approved requirements:**

| ID | Recommendation |
|---|---|
| SA-01 | Supabase Postgres in Mumbai |
| SA-02 | One app serving `/`, `/app`, `/trainer` and `/admin` |
| SA-03 | Append-only credit ledger |
| SA-04 | No-overlap rule for bookings enforced in the database |
| SA-05 | Rotating QR codes: new every 20 s, valid 30 s |
| SA-06 | No Redis |
| SA-07 | Server Actions for all writes |
| SA-08 | Money stored as paise |
| SA-16 | Schema integrity fixes |

**Business policy, the owner's call:** Q-18, Q-19, SA-09, SA-10, SA-11, SA-13, SA-14, SA-15, Q-20, Q-21, Q-22, Q-23, Q-25, Q-26, Q-27 and Q-28. Each has options, a recommendation and its consequences in [DECISION-SUMMARY §3](../01-product/DECISION-SUMMARY.md).

**Deferred:** Q-24, Q-13, Q-09, Realtime, read replicas and PITR, retention periods (Q-04), the visual-direction gap, and the C-40 wording.

## 3. Present-mode results

**Present mode was not tested.** The prototype URL returned 403 and asked for a Figma sign-in. No sign-in was attempted, because that has to be the owner.

What was done instead was a structural check through the Figma API:

| Section | Screens | Prototype links | Dangling links |
|---|---|---|---|
| Member | 174 | 967 | 0 |
| Admin | 198 | 3,218 | 0 |
| Website | 32 | 565 | 0 |
| Trainer | 124 | 721 | 0 |
| Shared | 14 | 78 | 0 |

That check found 11 issues inside approved screens, now fixed:
- **Dead ends:**
  - Account inactive → Sign in.
  - Scanner camera denied and scanner unavailable → Manual check-in overlay and Retry.
- **Scrolling:** 3 overflowing frames now scroll.
- **Layout:** 1 text wrap fixed and 1 chip row clipped.

Not checked:
- Membership · Paused "Back".
- Animations, overlays and timing as a person would experience them.

## 4. Figma Architecture page

File "muscel". The file has exactly three pages: **System Design**, **Product Screens** and **Architecture** (page id 381:51313).

Frames, all built from editable native shapes, text and vectors:

| Frame | Content |
|---|---|
| 01 | Overview |
| 02 | Four experiences and the role matrix |
| 03 | Next.js architecture |
| 04 | Supabase backend |
| 05 | Full ER diagram: 59 tables in 8 domain panels, plus a cross-area relationship table |
| 05b | Simplified core relationships |
| 06 | Seven data flows, plus the callout that the QR prototype is not the real security |
| 07 | Security and permissions |
| 08 | Deployment |
| 09 | Why PostgreSQL? |
| 10 | Roadmap |

All 59 table names in frame 05 appear in DATABASE-SCHEMA.md. No secrets or environment values are shown; variable names only.

## 5. Database comparison

[DATABASE-COMPARISON](../06-architecture/DATABASE-COMPARISON.md) compares Supabase Postgres, MongoDB Atlas, Firestore, Neon and MySQL. It covers 16 criteria, plain-language concepts, the 8 MuscleHub scenarios, a planning scenario, the Redis question, and prices read from official pages on 2026-12-11.

**Recommendation:** Supabase Postgres in `ap-south-1`. Estimated cost at launch is about $35/month without PITR; this is an estimate, not a quote. The fallback is Neon.

## 6. Database relationship review

[DATABASE-SCHEMA §16](../06-architecture/DATABASE-SCHEMA.md) has 17 findings. The main ones:
- Money in integer paise, with discounts split into basis points and paise.
- Composite `(gym_id, id)` foreign keys.
- `package_template_trainers` replaces an array column.
- `gym_id` added on booking child tables.
- Missing indexes added.
- `notifications.dedupe_key`.
- ID types and timestamps fixed, including the exact 12 h boundary.
- Concurrency tests listed.
- Audit triggers for the new tables.

Retention is left to Q-04. Nothing has been migrated or run.

## 7. Next.js architecture

[IMPLEMENTATION-ARCHITECTURE](../06-architecture/IMPLEMENTATION-ARCHITECTURE.md) (proposed) covers:
- One app, with route groups `(site)`, `(auth)`, `(member)`, `(trainer)` and `(admin)`.
- Folders and routes.
- The authentication flow, and authorization in three layers.
- The data access layer.
- Server Actions with idempotency.
- Zod validation and error mapping.
- Logging without personal data.
- The testing levels.
- Environment variables (names only) and environments.

## 8. Security architecture

**Authentication:** Supabase Auth, by invitation only.

**Authorization, three layers:**
1. `proxy.ts` makes optimistic checks.
2. The server runs guards: `requireSurface`, `requirePermission` and `requireTrainerOf`.
3. The database enforces RLS and `assert_perm`.

**Gym isolation:** `gym_id`, composite foreign keys, RLS, storage paths, and planned pgTAP tests.

The permission summary was checked against `src/lib/permissions/matrix.ts` and AUTHORIZATION-AND-PERMISSIONS §8 (Figma frame 07).

## 9. Documents created or updated

**Created:**
- DECISION-SUMMARY
- IMPLEMENTATION-ARCHITECTURE
- STAGE-B-REPORT (this file)
- DATABASE-COMPARISON (rewritten)

**Updated:**
- DECISIONS-LOG: C-78, SA-13…SA-16, the SA-05 timing
- OPEN-QUESTIONS: Q-13, Q-27, Q-28
- DATABASE-SCHEMA §16
- IMPLEMENTATION-ROADMAP: Stage B table
- APPLICATION-ARCHITECTURE §10
- PROJECT-STRUCTURE
- ADR-006
- SECURITY
- QR-ATTENDANCE
- README
- PROGRESS-TRACKER

Relative markdown links checked: 375, none broken.

## 10. Roadmap

Backend phases, each ending with green tests and an owner review:

| Phase | Scope |
|---|---|
| 0 | Foundation |
| 1 | Members and memberships |
| 2 | Payments |
| 3 | Member QR |
| 4 | Trainers |
| 5 | Packages and credits |
| 6 | Bookings |
| 7 | Workouts, notifications, reports, hardening |

**Recommended, awaiting the owner:**
- Q-25: Release 1 is phases 0–3; Release 1.1 is phases 4–7.
- Q-27: review F4.2.2b, then start Phase 0.

## 11. Risks and limitations

- Present mode is untested.
- No database has been provisioned, load-tested or security-tested.
- Prices are a snapshot from 2026-12-11.
- `pg_cron` on the chosen plan is unverified; this is checked in the Phase 0 spike.
- Regions for Neon and MongoDB are not stated on their pricing pages.
- Admin "Phase 2" captions remain in Figma.
- The visual-direction gap between the README (C-20) and the approved Figma designs is still open.
- C-40 wording is out of date.
- The spec lives in a public repository.
- Phase 1A permission checks gate the UI only.

## 12. Implementation status

**Implementation has not started.** No `src/` change, no dependencies installed, no Supabase project, no migrations run, no infrastructure created, nothing committed, pushed or deployed. Implementation waits for the owner's explicit approval.
