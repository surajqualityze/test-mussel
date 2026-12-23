# Deployment

## Phase 1A: frontend (current)

Supabase is deferred [C-31], so there is no database, no migrations and no backend secrets in this phase.

| Env | Frontend | Data | Purpose |
|---|---|---|---|
| Local | `pnpm dev`, no sign-in barrier [C-36] | Demo data in the browser's `localStorage`, seeded from fixtures [C-35] | Development |
| Preview | Vercel preview per push to `main` once linked (install `pnpm install --frozen-lockfile`, build `pnpm demo build` [C-107]) | Demo data in each reviewer's browser; "Demo data" badge; **private or password-protected** via Vercel Deployment Protection [C-36]; `noindex` + `robots: Disallow: /` | Design review, e2e, owner walkthrough |
| Production | **Not deployed in Phase 1A.** The build guard fails production builds while the data source is mock, and every other production-mode build or server unless demo data is asked for [C-107] ([FRONTEND-DATA-STRATEGY §7](../06-architecture/FRONTEND-DATA-STRATEGY.md)) | — | — |

Release process (Phase 1A) [C-106]: verified feature commit on its branch → push with the owner's approval → reviewed pull request into `main` → CI green (lockfile check, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm demo build`, Playwright) → preview deployed → reviewer checks the UI parts of the acceptance criteria. A failing CI run is fixed by the next commit on the same branch (no force-push). Previews are protected with Vercel Deployment Protection [C-36]: Vercel Authentication (team members) by default; Password Protection when external reviewers need access and the plan supports it. Real member data must never be entered into a preview. The public website is **not** launched in Phase 1A either [C-34].

Vercel project settings: framework Next.js, root directory = repository root, package manager pnpm (detected from `pnpm-lock.yaml` and `packageManager`), Node.js 22.x [C-39], functions region `bom1`, Deployment Protection enabled for preview deployments. **Status 2026-12-23: still nothing deployed; evidence in [PRODUCTION-READINESS §2](../09-development/PRODUCTION-READINESS.md).** Status 2026-12-04 [C-57]: not verified. No Vercel project linked to this repository was found and nothing deploys yet. Before the first preview deployment, enable Deployment Protection for previews and confirm it in the project settings; the demo dev tools must not be served from an unprotected preview. Enforced in code: `src/lib/env/dev-tools.ts` keeps the dev tools not-found on every Vercel deployment other than `vercel dev` while `PREVIEW_PROTECTION_VERIFIED` is `false`; set it to `true` only in a reviewed change after confirming protection, and record who checked and when here.

## Phase 1B onwards: with Supabase (target, deferred)

Everything below applies once the backend is integrated ([DEVELOPMENT-PHASES](../09-development/DEVELOPMENT-PHASES.md)). None of it is set up in Phase 1A.

### Environments
| Env | Frontend | Database | Data | Purpose |
|---|---|---|---|---|
| Local | `pnpm dev` (`DATA_SOURCE=supabase`, or `mock` for UI-only work) | `pnpm dlx supabase start` (Docker) | Seed + fixtures | Development |
| Preview | Vercel preview per PR | Supabase **staging** project (ap-south-1) | Seed + anonymised-free fixtures (never production copies) | Review, e2e |
| Production | Vercel production (`bom1` functions) | Supabase **production** project (ap-south-1, **Pro plan**) | Real | Live |

Supabase Branching may replace the shared staging project later [Proposed]; not required for v1.

### Release process
1. Reviewed pull request merged into `main` with the owner's approval [C-106] → CI green → preview deployed → reviewer checks acceptance criteria.
2. On `main`:
   - Migrations applied to **staging** automatically (`pnpm dlx supabase db push` in CI with staging credentials), smoke tests run.
   - Production migration is a **manual-approval** GitHub Actions job (`environment: production`), run **before** the frontend promotion. Migrations must be backward compatible with the currently deployed frontend (expand → deploy → contract).
3. Vercel production deploy from `main` after the migration job succeeds (Vercel's Git integration with a required check, or `pnpm dlx vercel deploy --prod` from the workflow).
4. Post-deploy smoke: scanner page loads, `attendance_scan` with a test credential in a dedicated "QA" member (`members.is_test = true`, excluded from analytics), website Home 200.
5. Rollback: Vercel instant rollback for frontend; database changes roll forward with a fix migration (no destructive down migrations in production).

### Configuration
- Vercel env vars per environment (`vercel env`); production secrets only in production.
- Supabase: Auth URLs and redirect allow-list per environment; SMTP (Resend) per environment with separate sending domains (`mail.staging…`); pg_cron jobs registered by migration.
- Domains: apex + `www` redirect to apex (Q-03); HSTS preload after verification.
- Email DNS: SPF, DKIM (Resend), DMARC `p=quarantine` after monitoring.

### Backups and recovery
| Layer | Mechanism | Retention | RPO / RTO target |
|---|---|---|---|
| Postgres | Supabase Pro daily backups | 7 days | 24 h / 2 h |
| Postgres (recommended) | Point-in-Time Recovery add-on | 7 days | ~minutes / 2 h |
| Postgres off-site | Weekly `pg_dump --format=custom` via GitHub Actions (scheduled) to encrypted S3-compatible storage (e.g., Cloudflare R2 / AWS S3 in India region), age-encrypted | 12 weekly + 12 monthly | 7 days / 4 h |
| Storage buckets | Weekly rclone sync to the same off-site store (progress photos encrypted with a separate key) | 12 weeks | 7 days |
| Config | Migrations and seed in git; Vercel/Supabase settings documented in `docs/runbook.md` | — | — |

**Restore drill:** quarterly, restore the latest off-site dump into a scratch Supabase project, run pgTAP + analytics answer-sheet tests, record results in [PROGRESS-TRACKER](../09-development/PROGRESS-TRACKER.md).

### Operational runbook (to be written in `docs/runbook.md` during implementation)
- Auto-checkout job not running → check `job_runs`, `cron.job_run_details`; run `select public.auto_checkout_due_sessions();` manually.
- Emails failing → System → Email log; Resend dashboard; retry failed.
- Owner locked out (MFA) → second owner or Supabase dashboard factor reset (documented steps, two-person rule).
- Suspected data breach → revoke keys (rotate service role, JWT secret), notify owner, DPDP notification obligations (Q-04).
- Gym Wi-Fi down → scanner can't validate; paper fallback log; enter as corrections later (owner, reason "Offline at desk").

## Cost notes (to confirm at setup)
Phase 1A: Vercel only (preview deployments). From Phase 1B:
Supabase Pro (base monthly fee; PITR add-on optional), Vercel (Hobby is not for commercial use → Pro), Resend (free tier likely sufficient at launch), off-site storage (low). Record actual plan choices in the decisions log.

## Stage A operations plan (2026-12-11) [Proposed, awaiting approval]

Nothing below is set up. No performance figure is promised until the load tests run on staging with production-like data.

| Concern | Plan |
|---|---|
| Hosting | Vercel Pro, Next.js on Node.js 22 (Fluid Compute), functions region `bom1`; previews protected (C-36, still unverified per C-57) |
| Database | Supabase **staging** and **production** projects in `ap-south-1`; production on Pro; PITR decided before launch |
| Pooling | App servers connect through Supavisor **transaction mode** (port 6543), small per-function pool; migrations and `pg_dump` use the direct connection |
| Env vars | `vercel env` per environment; `.env.example` lists names only; service-role key server-only; no secrets in the repo |
| Migrations | SQL in `supabase/migrations/`, applied to staging on merge, to production by a manual-approval job before the frontend deploy; expand → deploy → contract; pgTAP in CI |
| Backups | Supabase daily backups (+ PITR add-on recommended), weekly encrypted off-site `pg_dump`, quarterly restore drill |
| Monitoring and logs | Vercel logs and Speed Insights; Sentry [Proposed] with PII scrubbing; `job_runs` alerts; Supabase query performance (`pg_stat_statements`) |
| Rate limiting | Supabase Auth limits; Vercel Firewall rules on `/login`, `/trainer/login`, lead form and `/api/scan`; per-user scan soft lock (QR-ATTENDANCE §11) |
| Images and files | `next/image` for public assets; private Storage buckets with signed URLs |
| Notifications | Outbox + `pg_cron` dispatcher + Edge Function → Resend (A-17) |

### Likely bottlenecks and how to test them
| Bottleneck | Test (k6 or Artillery against staging) | Pass signal to record |
|---|---|---|
| Connection exhaustion from serverless bursts | 1,000 virtual users, 35–70 req/s mixed reads/writes for 15 min | No pool errors; p95 latency recorded per route |
| Opening-rush scans | 10 scans/s for 10 min across 10 gyms, 5 % replays and wrong-kind codes | p95 scan round trip; zero duplicate open sessions; replays rejected |
| Hot trainer slot | 50 concurrent `confirm_booking` on overlapping slots for one trainer | Exactly one confirmed; others `SLOT_TAKEN`; no deadlocks |
| Double debit | 20 concurrent cancel/no-show/complete calls on one booking | Exactly one ledger debit |
| Dashboard aggregates | Owner overview and reports on 3 years of seeded data for 10 gyms | p95 query time; `EXPLAIN` shows index use |
| RLS overhead | Same read tests as member, trainer and receptionist | Policies use `(select fn())` form; no per-row function calls |

### Staging and production
Staging mirrors production settings with seed data only (never production copies). A release is promoted only after CI (typecheck, lint, unit, pgTAP, build, E2E) and a staging smoke test (sign-in per role, scan with the QA member and QA trainer, book–confirm–cancel round trip).
