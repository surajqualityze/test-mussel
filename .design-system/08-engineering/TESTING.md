# Testing

Business rules will live in Postgres, so in the target architecture **the database has the most tests**. Then come domain utilities, then end-to-end journeys by role.

## Phase 1A: frontend (current)
Supabase is deferred [C-31]. Tests run against the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)) with no database:
- **Vitest:** formatters, Zod schemas, `can()` matrix, offline queue, and the **mock rules** tested against the feature docs' example tables (A-01 dates, attendance credit, duplicate window, balances, streaks).
- **Contract tests** (`tests/contracts/*.contract.test.ts`): written against the service interfaces and run against the mock now. The same suite runs against the Supabase implementation in Phase 1B, which is the main guard against a rewrite.
- **Playwright:** journeys per role using demo personas, axe, and visual regression. Each test starts from a seeded `localStorage` state (fixture snapshot injected via `addInitScript`), and a shared check fails any route that logs a hydration error (AC-FDS-07). Permission tests here check **UI gating only**. Enforcement (RLS, RPC permission checks), concurrency and scheduled jobs can only be tested in Phase 1B.
- **Lighthouse CI** on website routes.
- CI: `pnpm install --frozen-lockfile` → lockfile check → `pnpm typecheck` → `pnpm lint` → `pnpm test` → `pnpm build` must refuse demo data [C-107] → `pnpm demo build` → `pnpm test:e2e` (against `pnpm demo start`).
- Time zones [C-52]: `pnpm test:tz` reruns the mock-rule and seed tests in a child process per machine zone (America/Los_Angeles, Pacific/Kiritimati, UTC, Asia/Kolkata). The zone is applied at runtime through `MH_TEST_TZ` because Windows ignores most `TZ` values at process start; a test proves each switch took effect. Worked examples live in `tests/fixtures/rule-examples/` for reuse by contract tests.

Everything below that mentions pgTAP, `supabase/`, RLS or JWTs is the Phase 1B target.

## Layers
| Layer | Tool | What | Where |
|---|---|---|---|
| Database (Phase 1B) | **pgTAP** via `pnpm dlx supabase test db` | RLS per role, constraints, functions (memberships dates, attendance state machine, payments, streaks, analytics definitions), audit triggers | `supabase/tests/*.test.sql` |
| Unit | **Vitest** | Formatting (money, dates, amount in words), Zod schemas, offline queue, small pure helpers | `tests/unit` |
| Component | Vitest + Testing Library | Complex client components: SetLogger, ScanResultCard states, RecordPaymentForm validation | `tests/unit/components` |
| E2E | **Playwright** | Journeys per role, permissions via UI and direct RPC, accessibility (axe), visual regression (light/dark/surfaces) | `tests/e2e` |
| Performance | Lighthouse CI | Budgets on key routes | CI |

## Fixtures and time
- Phase 1A: the fixture generator (`src/services/fixtures/`, kept after Phase 1B [C-37]) produces the same scenario set as the analytics fixture below, so UI screenshots and KPI cards can be checked early. It is not a substitute for the SQL answer-sheet test.
- Phase 1B: `supabase/seed/fixtures/analytics.sql`: a deterministic dataset (20 members, 3 months of memberships, payments incl. partial/refund/reversal/waiver, attendance with multi-session days, auto-closed sessions, freezes) with a **documented answer sheet** (`analytics.expected.json`) for every metric in BUSINESS-ANALYTICS and QR-ATTENDANCE §5.
- Time control: all SQL uses `public.app_now()` (returns `now()` in production; in test, `current_setting('app.test_now', true)::timestamptz` if set). Tests set the clock to boundary moments (closing time, midnight IST, FY rollover, leap day).
- Role JWTs: pgTAP helpers `tests.authenticate_as(user)` set `request.jwt.claims` for owner, receptionist, member A, member B, anon.

## Must-have test suites (mapped to acceptance criteria)
| Suite | Covers |
|---|---|
| `rls_matrix.test.sql` | Iterates every table × role: select/insert/update/delete expectations from [AUTHORIZATION-AND-PERMISSIONS](../06-architecture/AUTHORIZATION-AND-PERMISSIONS.md); fails if a new table lacks RLS |
| `membership_dates.test.sql` | AC-MSH-01…07 (all A-01 examples, renewal chains, freeze shifts, statuses on boundaries) |
| `attendance.test.sql` | AC-ATT-01…13, 17 (duplicate window, already inside, one credit/day under concurrency using `dblink` or two sessions, overrides, auto-checkout incl. catch-up, corrections and credit recompute) |
| `payments.test.sql` | AC-PAY-01…06, 09 (balances, append-only, reversal, refund, waiver, receipt sequence concurrency, FY rollover) |
| `streaks.test.sql` | AC-SA-01…04 |
| `analytics.test.sql` | AC-AN-01 against the answer sheet |
| `audit.test.sql` | AC-AL-01…03 |
| e2e `reception.spec.ts` | J-2 registration → sell → pay → receipt; J-3 scan flows using an injected QR image into a fake camera stream (`--use-fake-device-for-media-stream` + `--use-file-for-fake-video-capture`) |
| e2e `member.spec.ts` | Invite accept, Home, QR card offline, workout log offline/online, check-in reflects live, check-out keeps login (AC-AUTH-05) |
| e2e `owner.spec.ts` | Overview KPIs equal fixture answers; refunds; settings; exports |
| e2e `permissions.spec.ts` | Receptionist blocked from owner routes and RPCs; member blocked from staff RPCs |
| e2e `website.spec.ts` | Pages render, forms submit, no-JS mode, SEO tags, reduced motion |
| e2e `a11y.spec.ts` | axe on every route in each surface/theme |
| e2e `visual.spec.ts` | Screenshots of `/admin/_design` and key screens in 5 surface/theme combos |

## CI pipeline (GitHub Actions, Phase 1B target)
1. `pnpm install --frozen-lockfile`, lockfile check, `pnpm typecheck`, `pnpm lint`.
2. `pnpm dlx supabase start` → apply migrations → `pnpm dlx supabase test db` (pgTAP).
3. Generate types → fail on diff.
4. Vitest (unit + contract tests against both data sources).
5. `pnpm build` → Playwright against `pnpm start` + local Supabase (Chromium + WebKit; mobile viewport project for member app).
6. Lighthouse CI (website routes).
7. Preview deploy on Vercel (frontend) against a staging Supabase project.

## Definition of done (per feature)
All acceptance criteria in the feature doc have an automated test or a recorded manual check. Phase 1A: mock-rule tests and contract tests for every rule the UI reflects. Phase 1B: pgTAP for every rule; e2e for the main journey; axe clean; light/dark screenshots (admin); PR lists what was not tested.
