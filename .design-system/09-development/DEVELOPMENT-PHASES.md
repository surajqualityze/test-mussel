# Development Phases

Milestones are ordered by dependency. Estimates are relative sizes (S/M/L), not dates; the owner sets the calendar.

The v1 build is split into **Phase 1A, Frontend** (mock data, no backend) and **Phase 1B, Backend Integration** (Supabase), followed by **launch hardening** [C-31]. v1, **including the public website**, is not launched to production until 1B and L1 are complete [C-34]. Mock functionality is never presented as production-ready.

## Phase 0: Specification ✅ (this directory)
Exit: `.design-system/` approved by the product owner; open questions Q-01…Q-03 answered or scheduled.

## Phase 1A: Frontend (current phase)

Frontend architecture, design system, components, responsive layouts, animations and UI. All data comes from the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). There are no Supabase packages, clients, migrations or environment variables, and the app runs with `pnpm install && pnpm dev` and nothing else.

| Milestone | Scope | Depends on | Size | Exit criteria |
|---|---|---|---|---|
| **F1 Foundation** | Next.js at repo root with `src/` [C-32], pnpm [C-33], TS strict, Tailwind v4 tokens, Geist, shadcn base, surface scopes and themes, lint rules (raw colours, import boundaries, no `@supabase/*`), CI (pnpm), Vercel preview project, `/admin/_design` page | — | M | All 5 surface/theme combos render primitives; CI green; AC-FDS-01, 02 |
| **F2 Service layer and mock data** | Service contracts, domain types, error map, mock store and fixtures, mock rules (dates, status, balances, attendance credit, duplicates, streaks) with example-table tests, mock auth and personas, permission matrix + `can()`, "Demo data" badge, production build guard, dev tools (reset, mock clock, outbox viewer) | F1 | L | AC-FDS-* |
| **F3 Website** | All pages, homepage sections, GSAP choreography, forms → `LeadsService` (demo data, with the demo-only notice [C-34]), SEO (metadata, JSON-LD, sitemap), blog (MDX) | F1; F2 for plans and lead forms | L | AC-WEB-*, AC-SEO-*, AC-SCR-* (UI-level) |
| **F4 Auth screens and shells** | Login, forgot/reset, accept-invite screens on mock auth; role routing by a client-side `SessionGate` in each shell (Phase 1A; `src/proxy.ts` from Phase 1B, AUTHENTICATION §7a); admin shell (sidebar, top bar, theme); member shell (bottom nav, drawer) | F2 | M | Each persona lands on the right surface; nav hides items the role can't use |
| **F5 Members, plans and memberships UI** | Member list/search/detail, QR card print/download/regenerate, plans editor, sell/renew/freeze/extend/cancel flows, timeline | F4 | L | UI parts of AC-MEM-*, AC-MSH-* pass against mock |
| **F6 Payments UI** | Record/refund/reverse/waive dialogs, balances, receipt page (print), ledger (owner) | F5 | M | UI parts of AC-PAY-* |
| **F7 Scanner and attendance UI** | Scanner page, manual search, all scan outcomes, live view (mock feed), history, corrections, exports | F5, F6 | L | UI parts of AC-ATT-* |
| **F8 Overview and reports UI** | Admin overview, KPI cards, reports, charts (validated palettes), drill-downs | F6, F7 | L | UI parts of AC-AN-*, AC-ADM-* |
| **F9 Member app** (member screens moved to F4.2 [C-62]; QR card and PWA stay here) | PWA shell, Home, QR card (offline cache), membership, attendance history, profile, notifications; workout library, logger with offline queue, PRs, history; progress and streaks | F4, F7 | L | UI parts of AC-APP-*, AC-WL-*, AC-WT-*, AC-FP-*, AC-SA-* |
| **F10 Leads, expenses, notifications, settings, audit UI** | Leads pipeline, expenses, announcements, settings sections, audit viewer | F4 | M | UI parts of AC-LD-*, AC-EX-*, AC-NT-*, AC-GS-*, AC-AL-* |
| **F11 Frontend review** | Accessibility audit, performance budgets, light/dark design QA, responsive QA, owner walkthrough on a preview deploy | F3–F10 | M | Phase 1A exit gate FE-01…05 |

Parallel tracks: **F3 Website** runs alongside F4–F10. **F10** pieces slot in as their dependencies land.

**"UI parts" of an acceptance criterion** means the screens, states, copy and flows behave as specified against the mock. Criteria that depend on database enforcement (RLS, concurrency, constraints, scheduled jobs, email delivery, persistence) are verified only in Phase 1B. See the Phase 1A exit gate in [ACCEPTANCE-CRITERIA](ACCEPTANCE-CRITERIA.md).

## Phase 1B: Backend Integration (Supabase, deferred)

Introduces Supabase as designed in [DATABASE-SCHEMA](../06-architecture/DATABASE-SCHEMA.md) and [API-ARCHITECTURE](../06-architecture/API-ARCHITECTURE.md). Each milestone swaps services from mock to Supabase without changing call sites ([FRONTEND-DATA-STRATEGY §6](../06-architecture/FRONTEND-DATA-STRATEGY.md)).

| Milestone | Scope | Depends on | Size | Exit criteria |
|---|---|---|---|---|
| **B1 Supabase foundation** | Staging and production projects in `ap-south-1`; Supabase CLI via `pnpm dlx`; `supabase/` folder; extensions migration; env vars; `DATA_SOURCE` switch; lint ban on `@supabase/*` lifted (restricted to `src/services/supabase/`); pgTAP in CI | Phase 1A exit (or F2 at minimum) | M | CI green with pgTAP; app still runs on mock locally |
| **B2 Tenancy, identity, auth and audit** | Migrations: gyms/settings/hours/counters, profiles, gym_staff, permissions (seeded from the TS matrix), audit trigger, job_runs; RLS helpers; Supabase Auth (Resend SMTP, invite, reset); `SupabaseAuthService`; session refresh in `src/proxy.ts` | B1 | L | RLS matrix tests pass; owner and receptionist sign in for real; AC-AUTH-* |
| **B3 Members and memberships** | Members, QR credentials, memberships, date/status functions; services swapped; contract tests green on both | B2 | L | AC-MEM-*, AC-MSH-* (full) |
| **B4 Payments** | Payments, balances, receipts, outbox + `send-email` Edge Function | B3 | M | AC-PAY-* (full) |
| **B5 Attendance** | Attendance functions, Realtime live view, auto-checkout `pg_cron` job | B3, B4 | L | AC-ATT-* (full) |
| **B6 Remaining modules** | Notifications + reminder jobs, workouts, progress/streak jobs, leads, expenses, reports, audit viewer data | B2–B5 | L | Remaining AC-* (full); AC-AN fixture + answer sheet |
| **B7 Mock retirement** | Keep service contracts and `src/services/fixtures/` [C-37]; exclude the mock runtime, mock auth, mock permissions and dev tools from production builds (bundle marker scan in CI); delete mock rules the database now owns; production build guard now passes with `DATA_SOURCE=supabase` | B6 | S | No mock code reachable in production builds |

## Launch

| Milestone | Scope | Depends on | Size | Exit criteria |
|---|---|---|---|---|
| **L1 Hardening and launch** | Security checklist, MFA, CSP, backups + restore drill, performance budgets on real data, a11y re-check, content replacement (Q-01…Q-03), data import of existing members (if any), staff training | B7 | M | Release gate in [ACCEPTANCE-CRITERIA](ACCEPTANCE-CRITERIA.md) |

## Stage B roadmap (proposed 2026-12-11)

The backend integration and the trainer, package and booking work are planned in [IMPLEMENTATION-ROADMAP](IMPLEMENTATION-ROADMAP.md) (phases 0–7), awaiting owner approval. When approved it replaces B1–B7 below as the Phase 1B plan; P2-1 below is superseded by roadmap phases 4–7 [C-66].

## Phase 2: Engagement and trainers
| Milestone | Scope |
|---|---|
| P2-1 Trainer module | Trainer role permissions, profiles, assignments, trainer views, plan builder, notes, sessions; website trainer pages from real profiles |
| P2-2 Progress photos | Private bucket, capture/upload, compare, share with trainer |
| P2-3 Nutrition | Foods (licensed data), logs, water, targets, diet plans |
| P2-4 Challenges | Monthly challenges, opt-in leaderboards |
| P2-5 Blog CMS | DB-backed posts, admin editor, preview |
| P2-6 Workout calendar | Planned vs completed calendar |
| P2-7 Testimonials | Consent-based testimonials and transformations section |

## Future
Multi-gym/organisations, kiosk self check-in, WhatsApp notifications, GST invoices, phone OTP, turnstile integration, public exercise pages for SEO.

## Data migration (if the gym has existing records)
Import a CSV of current members (name, phone, email, plan, start, end, amount paid) via a one-off owner-only import tool in L1. It creates:
- members (codes assigned in import order);
- memberships with a snapshot from a mapped plan;
- an opening-balance payment per membership marked `reference = 'IMPORT'`.

The tool produces a dry-run report first and is audit-logged. It needs the real backend (Phase 1B). [Open: confirm with the owner whether historical data exists.]
