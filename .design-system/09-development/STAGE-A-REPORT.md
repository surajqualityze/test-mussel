# Stage A Report: Architecture Alignment, Database Selection and Implementation Readiness

Date: 2026-12-11 · Status: **delivered, awaiting owner approval (Stage B gate)** · Scope: documentation and verified Figma copy fixes only. No application code, dependencies, database objects or infrastructure were created or changed.

## 1. Audit findings
- The spec (`.design-system/`) was solid for v1 (members, memberships, payments, attendance, workouts) but still described **three** experiences and treated trainers as **Phase 2 inside the Admin shell** (TRAINER-APPLICATION, TRAINER-MANAGEMENT, PRODUCT-OVERVIEW, USER-PERSONAS, FEATURE-ROADMAP, DEVELOPMENT-PHASES P2-1).
- **TR-4** said a trainer's plan replaces the member's plan, which conflicts with the owner's 10 Dec decision (trainers recommend, members approve).
- The spec had no trainer authentication or account states, no usernames, no trainer–client relationship with history (only `trainer_assignments`), no trainer packages or owner pricing, no booking confirmation, no session credits or ledger, and no trainer QR attendance or shift history.
- The **member QR** was a static 256-bit token (A-21), which C-76 now forbids as proof of presence.
- **Money** was `numeric(12,2)` in DATABASE-SCHEMA but integer paise in the F2a contracts [C-50].
- `members.notification_prefs` was per member only, so trainers had no preferences.
- Code (read only): Next.js 16.5 with route groups `(site)`, `(auth)`, `(member)` `/app`, `(admin)` `/admin`. `src/proxy.ts` only handles 404s for slugs. The permission matrix already has a `trainer` role label, and there is no trainer route group. The repo is on F4.2.2b, awaiting review, with nothing committed.
- **Log gap:** `.design-system/` is tracked in git (71 files) and pushed with d0c8533 to the public repository. The owner authorised tracking it on 2026-12-04, but C-40 in the decisions log still says "local-only, never committed". C-40 should be amended by the owner. Not changed here. Everything written in this stage will become public when it is next pushed.

## 2. Rules incorporated
C-66 (separate Trainer Portal), C-67 (recommend, member approves), C-68 (PT packages paid offline) and C-69…C-77 (the brief's §1 rules, four experiences, QR security, server-side authority) are recorded in DECISIONS-LOG and applied across the feature, architecture and experience documents.

## 3. Documentation files created or updated
See §15.

## 4. Outdated assumptions removed
- Trainers in the Admin shell → separate Trainer Portal.
- TR-4 "plan replaces" → recommendation.
- "Trainer Phase 2" → roadmap phases 4–7, with v1 scope left to the owner (Q-25).
- `trainer_assignments` / `training_sessions` → `trainer_clients`, bookings, ledger.
- Static member QR as proof → rotating codes.
- `members.notification_prefs` → `notification_preferences`.
- Q-09 → answered.
- Money type → paise (proposed).

## 5. Figma findings
- The owner-confirmed rules are represented: username screens (taken, invalid, available), Pending/Confirm/Decline everywhere, the 12-hour policy in the member, trainer and admin views, earnings hidden from trainers, owner-only pricing, unpriced packages hidden, Single/Buddy, trainer shift QR with expired, invalid and already-in states, and correction requests.
- **Fixed (verified, within scope):**
  - Deactivate-package note → the 24-hour rule.
  - Ten decisions-board chips "Proposed" → "Confirmed", with copy that matches C-69…C-76.
  - Two client-page captions: "demo defaults" → "gym policy".
  - Trainer "My activity" earnings caption.
- **Not changed (documented):**
  - "Admin · proposed" role screens (Q-18).
  - "Trainer comes in Phase 2" captions in Admin Staff (wording only).
  - Booking expiry at 2 hours before start, and the 14-day window (now SA-11).
  - Expiring = 14 days or 3 sessions (proposed).
  - Member White Glass and Admin Navy visual directions differ from README C-20 (owner decision).
- Two Figma pages are kept; there were no redesigns.

## 6. Present-mode status
**Not performed.** Opening `figma.com/proto/zTX6ZmzmEANsNFMHAuZK7o` in the built-in browser returned 403 with a sign-in form. I did not sign in on the owner's behalf.
- Structural prototype checks from Phase 7 still stand: 5,771 links, 0 dangling, 62 flow starts. They are not a substitute for clicking through.
- To complete this: the owner signs in to Figma in the browser pane, then the main journeys are clicked through.

## 7. Database comparison and recommendation
See [DATABASE-COMPARISON](../06-architecture/DATABASE-COMPARISON.md).
- **Recommended:** keep Supabase managed Postgres in `ap-south-1` (SA-01).
- **Fallback:** Neon plus a separate auth provider.
- **Rejected:** Firestore. Self-managed RDS / Cloud SQL is deferred.
- **No Redis or queue in the first release** (SA-06).
- Not validated. Production readiness requires the Phase 0 spike, pgTAP, load tests and a restore drill.

## 8. Next.js architecture
ADR-001 and ADR-008; APPLICATION-ARCHITECTURE §3a and §9.
- One app, with `(trainer)` at `/trainer/*`. Keep `/app/*` for members (not `/member/*`).
- `proxy.ts` makes optimistic checks only. Authorisation happens in layouts and in every Server Action and Route Handler, through a server-only data access layer.
- Server Actions handle mutations. Route Handlers serve the scanner, exports, receipts and webhooks.
- Caching uses `use cache` / `cacheTag` / `updateTag`, with no personal data in cache keys.
- Background work uses `pg_cron` plus an outbox.

## 9. Schema and relationship diagram
DATABASE-SCHEMA §15:
- A mapping of every entity in the brief (create, merge or rename, with reasons; for example `gym_memberships` is **not** created because it collides with the Gym Membership product).
- Per-table columns, constraints, indexes, permissions and retention, plus a Mermaid ER diagram.

## 10. Role-permission matrix
AUTHORIZATION-AND-PERMISSIONS §8 covers Member, Trainer, Receptionist, Owner (plus Admin if Q-18) and Super admin, for identity, packages and pricing, bookings, staff attendance and workouts, with RLS helpers `my_trainer_id` and `is_trainer_of`.

## 11. Security and business-logic design
SECURITY §8 and ADR-003…007:
- **Tenant isolation:** the gym is derived on the server.
- **Usernames:** a citext unique index, history and a 30-day hold.
- **Bookings:** exclusion constraints plus an advisory lock.
- **Credits:** a ledger with a unique debit per booking.
- **QR codes:** HMAC with a 30-second step, a replay table and a kind prefix.
- Security acceptance criteria are written for Phase 1B.

## 12. Performance and deployment
See DEPLOYMENT, "Stage A operations plan":
- Staging and production projects, transaction pooling, migrations with manual approval, backups with PITR, monitoring and rate limits.
- Bottleneck tests with k6/Artillery: connection bursts, scan rush, hot trainer slot, double debit, dashboards, RLS overhead.
- **No performance claims until those tests run.**

## 13. Roadmap
[IMPLEMENTATION-ROADMAP](IMPLEMENTATION-ROADMAP.md):
- The brief's order is changed: offline payments move before packages (activation needs a recorded payment), and member QR moves before trainers (highest daily value).
- Phases: 0 Foundation · 1 Gym/members/memberships · 2 Payments core · 3 Member QR · 4 Trainer management · 5 Packages and ledger · 6 Bookings · 7 Workouts/notifications/reports/hardening.

## 14. Risks and unresolved decisions
Open questions: Q-18 Admin role · Q-19 member username approval · Q-20 Buddy credit model · Q-21 printed QR card · Q-22 package validity, extensions and unpaid-request expiry · Q-23 refunds of unused sessions · Q-24 trainers at several gyms · Q-25 v1 launch scope · Q-26 Super admin scope.

Proposals awaiting approval: SA-01…SA-12.

Risks:
1. RLS misconfiguration fails open. Mitigation: a pgTAP matrix.
2. Phone clock skew breaks rotating QR codes. Mitigation: ±1 step and server time offset.
3. Visual-direction gap between the README and Figma.
4. The spec lives in a public repository (tracking authorised 2026-12-04; C-40 not yet amended), so the security design becomes public on the next push. The design does not depend on secrecy, but review it before pushing.
5. Persona name clash: Kavya Iyer is the owner in code, Kavya Rao the trainer in Figma.
6. Supabase pricing and plan features are unverified.
7. Present mode is untested.
8. F4.2.2b review is still pending, and the order relative to Stage B is undecided.

## 15. Exact files changed
- **Created:**
  - `05-features/BOOKINGS.md`, `05-features/TRAINER-PACKAGES.md`
  - `06-architecture/DATABASE-COMPARISON.md`
  - `06-architecture/adr/README.md`, `ADR-001`…`ADR-010` (10 files)
  - `09-development/IMPLEMENTATION-ROADMAP.md`, `09-development/STAGE-A-REPORT.md`
- **Rewritten:** `04-experiences/TRAINER-APPLICATION.md`, `05-features/TRAINER-MANAGEMENT.md`.
- **Updated** (sections added or lines replaced; earlier uncommitted content kept):
  - `README.md`
  - `01-product/`: `DECISIONS-LOG`, `OPEN-QUESTIONS`, `PRODUCT-OVERVIEW`, `PRODUCT-REQUIREMENTS`, `GLOSSARY`, `FEATURE-ROADMAP`, `USER-PERSONAS`
  - `04-experiences/`: `ADMIN-DASHBOARD`, `MEMBER-APPLICATION`
  - `05-features/`: `AUTHENTICATION`, `QR-ATTENDANCE`, `WORKOUT-TRACKING`, `OFFLINE-PAYMENTS`, `NOTIFICATIONS`, `MEMBERSHIPS`
  - `06-architecture/`: `DATABASE-SCHEMA`, `AUTHORIZATION-AND-PERMISSIONS`, `SECURITY`, `APPLICATION-ARCHITECTURE`, `TECH-STACK`, `API-ARCHITECTURE`, `BACKGROUND-JOBS`
  - `08-engineering/DEPLOYMENT`
  - `09-development/`: `DEVELOPMENT-PHASES`, `PROGRESS-TRACKER`
- **Figma** (file zTX6ZmzmEANsNFMHAuZK7o, Product Screens page): text and chip-colour changes on 31 nodes in board 315:39316, plus nodes 366:236, 321:40395, 321:40854 and 339:43984.
- **No changes to** `src/`, tests, `package.json`, lockfile, environment files or infrastructure.

## Skipped, not checked, risks (AGENTS.md)
- **Skipped:**
  - Present-mode click-through (sign-in required).
  - Member App contrast beyond the PT screens.
  - Figma "Phase 2" captions in Admin Staff.
- **Not checked:**
  - Vendor pricing and plan features (indicative only).
  - Supabase feature availability on the chosen plan (the Phase 0 spike will check).
  - `pg_cron` on the Neon and RDS fallbacks.
- **Risks:** as listed in §14.
