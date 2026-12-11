# Implementation Architecture (Stage B, 2026-12-11)

> **Status: [Proposed], awaiting owner approval.** How the four experiences are built on one Next.js 16.5 app and one Supabase Postgres backend, at the level a developer needs to start roadmap Phase 0. It extends [APPLICATION-ARCHITECTURE](APPLICATION-ARCHITECTURE.md) and [PROJECT-STRUCTURE](../08-engineering/PROJECT-STRUCTURE.md) and follows ADR-001, 007 and 008. **No code has been written for any of this.** Next.js conventions were checked against the installed docs in `node_modules/next/dist/docs/` (proxy, data security, server actions, authentication with cache components).

## 1. Shape

- **One Next.js app, one deploy, one Supabase project per environment.** No microservices, no separate API server.
- **Four experiences = four route groups** sharing components, services, auth and the database.
- **Every change goes through the server**: Server Action or Route Handler → session check → permission check → Zod validation → SQL function (transaction, constraints, RLS) → result. The browser never decides a gym, a role or a price.

```
Browser (any experience)
  → src/proxy.ts            optimistic only: refresh session cookie, redirect signed-out users, set headers
  → layout.tsx (server)     authoritative: getSession() → requireSurface('trainer') → render or redirect
  → page.tsx (server)       reads via the data access layer (cached per request; 'use cache: private' where safe)
  → client component        forms, scanner, interactions
  → Server Action           getSession() → requirePermission('bookings.confirm') → schema.parse() → rpc()
  → Postgres function       security definer: permission re-check, locks, constraints, audit, outbox
  → ActionResult            { ok: true, data } | { ok: false, code: 'MH:...', fieldErrors? }
  → updateTag(...)          read-your-own-writes for the affected screens
```

## 2. Folder structure (additions to PROJECT-STRUCTURE §2)

```
src/
├── app/
│   ├── (site)/                         public website (unchanged)
│   ├── (auth)/                         member + staff sign-in, reset, invite, auth/callback/route.ts
│   ├── (member)/app/                   member app (existing) + training/ (PT packages, bookings)
│   ├── (trainer)/trainer/              NEW Trainer Portal: data-surface="trainer" (Member App visual language)
│   │   ├── login/                      username or email (SA-09)
│   │   └── (shell)/                    SessionGate → TrainerShell (tab bar: Home · Clients · Schedule · Workouts · Profile)
│   │       ├── page.tsx                Home
│   │       ├── clients/  clients/[memberId]/
│   │       ├── schedule/ schedule/requests/ schedule/availability/
│   │       ├── packages/               read-only
│   │       ├── workouts/ workouts/recommendations/
│   │       ├── attendance/             shift QR pass + history + correction requests
│   │       ├── notifications/ profile/ settings/
│   ├── (admin)/admin/                  admin (existing) + trainers/ packages/ bookings/ (roadmap 4–6)
│   └── api/
│       ├── scan/route.ts               scanner endpoint (member and trainer codes)
│       └── webhooks/…                  only if a provider needs one (email bounces)
├── features/
│   ├── identity/ trainers/ packages/ bookings/ trainer-attendance/ recommendations/   NEW
│   │   └── each: components/, schemas.ts (Zod), data.ts (reads), actions.ts (Server Actions)
├── lib/
│   ├── auth/session.ts                 getSession(): React cache(); verifies the token with Supabase on the server
│   ├── auth/guards.ts                  requireSession, requireSurface, requirePermission, requireTrainerOf
│   ├── actions/                        ActionResult, defineAction(), mapError()
│   ├── env/server.ts                   Zod-validated server env (import "server-only")
│   ├── log/                            structured logger (server only)
│   └── qr/totp.ts                      code generation in the member/trainer app (shared step maths)
├── services/
│   ├── contracts/                      unchanged interfaces (kept from Phase 1A)
│   ├── mock/                           Phase 1A runtime (excluded from production)
│   └── supabase/                       server.ts (user client), admin.ts (service role, server-only), adapters per feature
supabase/
├── migrations/                         numbered SQL migrations (the only way the schema changes)
├── seed/                               demo seed for local and staging only (never production)
├── tests/                              pgTAP: RLS matrix, constraints, concurrency
└── config.toml
```

## 3. Routes

| Experience | Prefix | Routes (existing → new) | Who |
|---|---|---|---|
| Public Website | `/` | home, about, plans, trainers, facilities, programs, blog, contact, free-trial, privacy, terms | Anyone |
| Auth | `/login`, `/auth/*` | sign in, forgot/reset, accept invite, `auth/callback` (Route Handler) | Members and staff |
| Member App | `/app` | home, card, membership, workout, library, progress, attendance, profile → **training** (my trainer, packages, request, bookings) | Members of the gym |
| Trainer Portal | `/trainer` | **login, home, clients, clients/[memberId], schedule, schedule/requests, schedule/availability, packages, workouts, workouts/recommendations, attendance, notifications, profile, settings** | Active trainers |
| Admin Dashboard | `/admin` | overview, scanner, attendance, members, memberships, plans, payments, expenses, reports, exercises, templates, announcements, settings, staff, audit → **trainers, trainers/[id], packages, bookings** | Owner, (Admin per Q-18), Receptionist (subset) |
| Route Handlers | `/api/scan`, `/admin/exports/[dataset]`, `/admin/receipts/[paymentId]`, `/auth/callback` | URL-shaped work only (ADR-008) | Staff / signed-in user |

`/app` is kept (not renamed to `/member`) because it is built and linked (SA-02). A signed-in person who opens the wrong experience is redirected to their own (a trainer opening `/app` goes to `/trainer`; a member opening `/trainer` sees "This is the trainer app").

## 4. Authentication flow

1. **Members and staff are invited** by the gym (no public sign-up). Supabase Auth sends the invite; accepting sets a password and creates `auth.users` + `user_profiles` (username empty).
2. **Choose a username** (C-69): the app blocks every experience until `change_username()` succeeds (format, reserved words, case-insensitive unique, 30-day hold of released names).
3. **Sign in**: members with email + password; trainers with username **or** email (SA-09): `resolve_sign_in_identifier()` maps a username to the account email on the server; both paths return the same generic error.
4. **Session**: Supabase sets HTTP-only cookies. `src/proxy.ts` refreshes the session and redirects signed-out users (optimistic only). `getSession()` re-verifies on the server in every layout, page, Server Action and Route Handler.
5. **Context**: `getSession()` returns `{ userId, gymId, roles, memberId?, trainerId? }` read from the database for the signed-in user (`gym_staff`, `members`, `trainers`). **Never from the request body, URL or a client header** (C-77). One gym per session in v1 (Q-24).
6. **MFA**: TOTP for owners (Supabase Auth, both plans). Account states (`pending_approval`, `suspended`, `inactive`) are checked in `getSession()` and in RLS helpers.

## 5. Authorization strategy (three layers, ADR-007)

| Layer | Where | What it does | Can it be skipped? |
|---|---|---|---|
| UI visibility | Components (`can()` from the shared matrix) | Hides actions a role can't use | Yes: **not a security boundary** |
| Server check | `requirePermission()` in every Server Action, Route Handler and protected layout | Rejects before any data work; returns `MH:FORBIDDEN` | No |
| Database | RLS on every table + permission check as the first statement of every `security definer` function | Last line: even a buggy server cannot read another gym's rows or skip a rule | No |

Trainer data access goes through `is_trainer_of(member_id)` (active `trainer_clients` row at the same gym). Trainers have no SELECT on `payments` and no revenue functions (C-72). The service-role key (`admin.ts`) is used only for jobs and invites, never to serve a user request.

## 6. Data access layer

- `src/services/supabase/server.ts` creates a **per-request user client** from the cookies, so RLS sees the real user. It imports `server-only`.
- Feature adapters (`services/supabase/<feature>.ts`) implement the existing contracts (`services/contracts/*`), so screens built on mock data switch by changing `data.ts`, not the screens.
- Reads: server components call adapters directly; caching only with `'use cache: private'` or tags that contain no personal data (Next.js data-security guide).
- Writes: always a Postgres function (`rpc`) so the transaction, locks and constraints live in one place. No multi-step write sequences in TypeScript.

## 7. Server Actions and API endpoints

- Server Actions live in `features/<feature>/actions.ts`, are created with `defineAction({ permission, schema, handler })`, and always return `ActionResult`. Each passes an **idempotency key** generated by the form, so a double tap is harmless.
- Route Handlers: `/api/scan` (POST code + scanner mode; staff only; rate-limited), exports (CSV, permission `exports.*`), receipts (HTML/PDF), `auth/callback`.
- The RPC catalogue is in [API-ARCHITECTURE](API-ARCHITECTURE.md).

## 8. Validation

| Step | Tool | Rule |
|---|---|---|
| Form | Zod schema from `features/<f>/schemas.ts` | Instant feedback; same schema as the server |
| Server Action | Same Zod schema, `parse` on the server | Never trust client validation; money parsed to paise here |
| Database | Check, unique, exclusion, FK constraints; function guards | Final authority; catches races the code can't see |

## 9. Error handling

- Business errors carry a stable code `MH:<CODE>` (existing map in `src/lib/errors.ts`, error codes listed per feature spec, e.g. `MH:SLOT_TAKEN`, `MH:NO_CREDITS`, `MH:USERNAME_TAKEN`, `MH:QR_EXPIRED`, `MH:QR_REPLAYED`).
- `mapError()` turns Postgres errors into codes: `23505` unique → `*_TAKEN`/`DUPLICATE`; `23P01` exclusion → `SLOT_TAKEN`; `P0001` raised by functions with an `MH:` message → that code; anything else → `MH:UNEXPECTED` (logged, generic message shown).
- Raw database messages never reach the browser. `error.tsx` boundaries per experience show a retry; forms keep the user's input.

## 10. Logging and audit

| Kind | Where | Contains | Never contains |
|---|---|---|---|
| Operational logs | Vercel logs (structured JSON), Supabase logs | request id, route/action, duration, result code, gym id, hashed user id | passwords, tokens, QR secrets or codes, phone numbers, emails, health data |
| Error tracking | Sentry [Proposed in DEPLOYMENT], PII scrubbing on | stack, code, request id | same as above |
| Business audit | `audit_logs` (database trigger + function writes) | who, what, before/after, when, reason | secrets |
| Job runs | `job_runs` | job, rows affected, status | — |

## 11. Testing strategy

| Level | Tool | Covers | When |
|---|---|---|---|
| Unit | Vitest | Pure rules (cancellation hours, money rounding, TOTP step maths, username format) | Every change |
| Contract | Vitest | Mock and Supabase adapters satisfy the same contract | Per feature switch |
| Database | pgTAP (`supabase test db`) | RLS matrix per role, every constraint, function permission checks, **concurrency** (two sessions confirm overlapping bookings → one wins; double debit → one row) | Every migration |
| Integration | Vitest against local Supabase | Server Actions end to end (session → RPC → result) | Per phase |
| End to end | Playwright | Each experience's main journeys on staging data | Per phase / before release |
| Load | k6 or Artillery | Scan rush, booking contention, dashboards (DEPLOYMENT) | Before launch |
| Accessibility | axe in Playwright | WCAG 2.2 AA checks per screen | Per phase |

## 12. Environment configuration

| Variable | Scope | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public | Canonical URL |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or publishable key) | Public | Safe in the browser only because RLS protects every table |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Jobs and invites; imported only from `services/supabase/admin.ts` (`server-only` + ESLint rule) |
| `RESEND_API_KEY` (or chosen email provider) | Server only | Outbox dispatcher |
| `DATA_SOURCE` | Build | `mock` (Phase 1A) or `supabase`; production build refuses `mock` |

Rules: values live in Vercel and Supabase project settings, never in the repo, Figma or docs; `.env.example` lists names only; `src/lib/env/server.ts` validates at start-up and fails fast. QR secrets are per-credential rows in the database (`qr_credentials.secret`), not environment variables.

## 13. Deployment architecture

| Environment | App | Database | Data |
|---|---|---|---|
| Local | `pnpm dev` | Local Supabase (Docker) | Seed |
| Preview | Vercel preview (protected, C-36) | **Staging** Supabase project | Seed / demo, labelled |
| Staging | Vercel (protected) | Staging project, `ap-south-1` | Seed / demo, labelled |
| Production | Vercel `bom1` (Mumbai) + custom domain + HTTPS | Production project, `ap-south-1`, Pro plan | Real |

Migrations: written in `supabase/migrations`, tested by pgTAP in CI against a fresh local database, applied to staging automatically and to production **only with manual approval**. Backups: daily (Pro, 7 days); PITR is an owner decision; restore drill before launch. Details: [DEPLOYMENT](../08-engineering/DEPLOYMENT.md).

## 14. What is deliberately not here

No microservices, no separate API server, no Redis or queue (SA-06), no GraphQL, no Edge runtime, no online payment gateway (C-14), no Realtime at launch, no client-side writes straight to tables.
