# Application Architecture

> **Two states are documented here.** §1a is the **current** architecture (Phase 1A, frontend build): Next.js with a mock service layer and no backend [C-31]. §1b onwards describes the **target** architecture with Supabase (Phase 1B). Business rules, error codes and contracts are defined against the target so the swap doesn't change the UI ([FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md)).

## 1a. Current system (Phase 1A, frontend with mock data)

```
                 ┌──────────────── Local dev (pnpm dev) / Vercel preview ───────────────┐
Browser / PWA ──►│ Next.js App Router (repo root, code in src/)                          │
                 │  (site) (auth) (member) (admin) route groups, same as target          │
                 │  Server Components: static seed content (website, SSG)                │
                 │  Client components ──► src/features/*/data.ts ──► mock services       │
                 │  (in the browser)        SessionGate (client-side demo gating)        │
                 └──────────────────────────────────┬───────────────────────────────────┘
                                                    ▼  after mount only (hydration-safe)
                 Browser localStorage  "musclehub:demo:v1:*"  seeded from src/services/fixtures
                 cross-tab live updates via storage events + BroadcastChannel
                 No database, no Supabase, no server-side data store, no email, no scheduled jobs.
                 "Demo data" badge on every page that uses demo data.
```

- Interactive demo data lives in the browser's `localStorage` [C-35], never in server memory. Screens render a skeleton on the server and first client render, then load demo data after mount ([FRONTEND-DATA-STRATEGY §5](FRONTEND-DATA-STRATEGY.md)).
- No network services and no environment variables are required ([PROJECT-STRUCTURE §6](../08-engineering/PROJECT-STRUCTURE.md)).
- Mock behaviour is **not** production behaviour. Permission checks are UX-only, and rules are an emulation ([FRONTEND-DATA-STRATEGY §3](FRONTEND-DATA-STRATEGY.md)).
- Production deployment is blocked while the mock data source is active.

## 1b. Target system (Phase 1B onwards)

```
                 ┌──────────────────────── Vercel (bom1) ────────────────────────┐
Browser / PWA ──►│ Next.js App Router                                            │
                 │  (site)   /, /about, /plans, /blog/… ── SSG/ISR, mostly static │
                 │  (auth)   /login, /auth/*            ── dynamic                │
                 │  (member) /app/*                     ── dynamic, RLS as member │
                 │  (admin)  /admin/*                   ── dynamic, RLS as staff  │
                 │  src/proxy.ts: session refresh + coarse route gating          │
                 │  Server Actions → services → RPC   Route Handlers → exports    │
                 └───────────────┬───────────────────────────────┬───────────────┘
                                 │ user JWT (RLS)                │ service role (server only:
                                 ▼                               ▼  invites, outbox)
                 ┌──────────────── Supabase (ap-south-1) ────────────────────────┐
                 │ Postgres: tables, RLS, SECURITY DEFINER RPCs, triggers        │
                 │ pg_cron: auto_checkout (*/5 min), daily reminders, outbox     │
                 │ pg_net ──► Edge Function `send-email` ──► Resend              │
                 │ Auth (email/password, invites)  Storage (buckets)  Realtime   │
                 └───────────────────────────────────────────────────────────────┘
```

## 2. Principles

0. **The UI depends on service contracts, not on a backend.** All data access goes through `src/services/` ([FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md)). This is what makes the Phase 1A → 1B swap a per-service change instead of a rewrite.
1. **The database is the rule engine** (target). Validity, attendance credit, membership dates, receipt numbers and money maths are Postgres functions and constraints. The UI never computes a business fact it then writes. In Phase 1A a labelled mock emulation in `src/services/mock/rules/` stands in, and it is deleted when the database takes over.
2. **One code path per rule.** The scanner, manual search and corrections all call the same `attendance_*` functions.
3. **RLS everywhere, service role almost nowhere.** The service-role key is used only in two server modules: `src/services/supabase/admin.ts` (invites, auth admin) and the email Edge Function. Never in Server Components that render data. (Phase 1B; in Phase 1A no service-role key exists.)
4. **Server-first rendering** (target). Server Components fetch; Client Components handle interaction (scanner, set logger, charts, forms). In Phase 1A, data-driven member and admin screens load demo data on the client because it lives in `localStorage`. The feature data layer (`src/features/*/data.ts`) keeps signatures stable, so Phase 1B can move reads to Server Components (`initialData`) without changing UI components.
5. **Static where possible.** Marketing pages are static or ISR (plans revalidate on plan change via `revalidateTag('plans')`).

## 3. Route groups

| Group | Path | Rendering | Auth |
|---|---|---|---|
| `(site)` | `/`, `/about`, `/plans`, `/trainers`, `/facilities`, `/programs`, `/programs/[slug]`, `/blog`, `/blog/[slug]`, `/contact`, `/free-trial`, `/privacy`, `/terms` | SSG / ISR | Public |
| `(auth)` | `/login`, `/forgot-password`, `/auth/callback`, `/auth/accept-invite`, `/auth/reset` | Dynamic | Public |
| `(member)` | `/app`, `/app/workout/*`, `/app/progress/*`, `/app/attendance`, `/app/profile`, `/app/membership`, `/app/card`, `/app/library/*`, `/app/notifications`, … | Dynamic, `noindex` | Member of the current gym |
| `(admin)` | `/admin`, `/admin/scanner`, `/admin/attendance`, `/admin/members/*`, `/admin/memberships`, `/admin/plans`, `/admin/payments`, `/admin/expenses`, `/admin/leads`, `/admin/exercises`, `/admin/reports/*`, `/admin/announcements`, `/admin/settings/*`, `/admin/staff`, `/admin/audit` | Dynamic, `noindex` | Staff of the current gym, per-permission |

Each group has its own root layout that sets `data-surface` ([THEMING](../03-design-system/THEMING.md)), loads only its own client bundles (GSAP only in `(site)`; Recharts only where charts render, via dynamic import).

## 4. Tenancy (gym resolution)

- **Phase 1A:** the mock store has one fixture gym, and `gym_id` is still passed explicitly to every service call.
- **v1 (Phase 1B):** single gym. `gym_id` is resolved from `NEXT_PUBLIC_DEFAULT_GYM_SLUG` → `gyms.slug` (cached), and staff/member memberships are checked against it.
- **Every query and RPC takes `gym_id` explicitly.** No implicit "the gym".
- **Future multi-gym:**
  - Add `organizations` (id, name) and `gyms.organization_id`.
  - Resolution by subdomain (`<gym>.musclehub.com`) or path (`/g/<slug>/…`) in `src/proxy.ts`, stored in a request header and a cookie for staff with multiple gyms.
  - Staff can hold roles at several gyms (`gym_staff` already keyed by `gym_id, user_id`). A gym switcher appears in the admin sidebar when a user has more than one.
  - Members are per gym (`members.gym_id`). A person at two branches has two member rows linked to one `user_id`. Cross-branch access ("all-branch plans") becomes a plan attribute later, checked in `member_validity()`.
  - Organisation-level owner role and consolidated reports aggregate across `gym_id`s the user owns.
  - No table needs reshaping; this is why `gym_id` is mandatory from day one [C-21].

## 5. Data flow patterns

Target mechanisms are shown below. Every row goes through a `src/services` contract, and the Phase 1A column shows the mock stand-in.

| Pattern | Example | Mechanism (target, Phase 1B) | Phase 1A (mock) |
|---|---|---|---|
| Read | Member list | Server Component prefetch or feature read hook → Server Action → Supabase service → `supabase.from('members').select(...)` with user JWT → RLS | Feature read hook (`useMembers`) → mock service → `localStorage`, after mount |
| Command | Record payment | Client form (RHF+Zod) → feature command `recordPayment()` → Server Action (re-validates with the same Zod schema) → Supabase service → `supabase.rpc('record_payment', …)` → result or typed error | Same command (`recordPayment()`) → mock service in the browser: Zod re-validation, mock rules, write to `localStorage`, same result/error shape |
| Live updates | Currently-inside list, member's "checked in" state | Supabase Realtime subscription on `attendance_sessions` filtered by `gym_id` (staff) or `member_id` (member). RLS applies. | `subscribeLive` via `storage` events + `BroadcastChannel` (cross-tab) |
| Scheduled | Auto-checkout | `pg_cron` → SQL function | Not running; dev-only "Run auto-checkout now" + mock clock |
| Outbound email | Invite, receipt, reminder | Insert `email_outbox` row in the same transaction → pg_cron every minute → pg_net → Edge Function → Resend → mark sent | Not sent; dev-only outbox viewer |
| Export | Attendance CSV | Route handler streams rows from an RPC with permission check | CSV built in the browser from demo data (same CSV writer) and downloaded as a Blob |

## 6. Error model

RPCs raise errors with a stable machine code in `SQLSTATE 'P0001'` and message `MH:<CODE>` (e.g., `MH:MEMBERSHIP_OVERLAP`, `MH:FORBIDDEN`, `MH:FREEZE_LIMIT_EXCEEDED`). Server Actions map codes to user messages in one table (`src/lib/errors.ts`). Mock services raise the same codes in Phase 1A. Codes per module are listed in each feature doc. Generic and sign-in codes in the same catalogue [Proposed, approved for F2a, C-50]: `NOT_FOUND`, `UNAUTHENTICATED`, `RATE_LIMITED`, `UNAVAILABLE` (also used for simulated failures and offline), `INVALID_CREDENTIALS`, `INVITE_EXPIRED`. Idempotency [owner-approved, F2c, C-52]: `IDEMPOTENCY_KEY_REUSED` when a key is sent again with a different request (the same request replays the first result). Scan rejections are `ScanOutcome.result` values, not errors.

## 7. Idempotency

Commands that create money or attendance records accept an `idempotency_key uuid` generated client-side per form submission. A unique index `(gym_id, idempotency_key)` makes retries safe. Offline set logs use `client_id uuid` the same way.

## 8. Time

- Store `timestamptz` (UTC). Store business dates (`gym_date`, `paid_on`, `start_date`) as `date` in gym-local terms.
- Convert using `gyms.timezone` inside SQL (`(now() at time zone tz)::date`). Never use the browser's clock for business dates; the server clock is the authority.
- Displays format with `Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata' })`.
