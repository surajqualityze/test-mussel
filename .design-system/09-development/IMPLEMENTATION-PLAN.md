# Implementation Plan

How to turn this specification into software, step by step. Milestones are in [DEVELOPMENT-PHASES](DEVELOPMENT-PHASES.md); this document is the working method plus the first concrete steps.

**Current phase: 1A, Frontend** [C-31]. Supabase is the confirmed future backend but is **not** installed or connected now. Next.js lives at the repository root with code in `src/` [C-32]. pnpm is the only package manager [C-33].

## Working method (Phase 1A)
1. **Pick the next milestone** and read its feature docs, the decisions log and the [FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md).
2. **Check open questions** that block it ([OPEN-QUESTIONS](../01-product/OPEN-QUESTIONS.md)). If one blocks, ask the owner; don't guess.
3. **Contract first:** add or extend the service interface in `src/services/contracts/`, shaped after the RPC in [API-ARCHITECTURE](../06-architecture/API-ARCHITECTURE.md) (same inputs, outputs and `MH:` error codes).
4. **Mock implementation:** fixtures + mock service. Where the UI must reflect a business rule, add a mock rule in `src/services/mock/rules/` with tests taken from the feature doc's examples (red → green).
5. **Schemas and feature data layer:** shared Zod schemas; `src/features/<feature>/data.ts` exposes read hooks and commands returning `ActionResult<T>` (Phase 1A: browser mock on `localStorage`; Phase 1B: Server Actions).
6. **UI** with existing components; new components only when the inventory lacks one ([COMPONENT-SYSTEM](../03-design-system/COMPONENT-SYSTEM.md)). Build loading, empty, error, offline and permission-denied states (use mock latency and error injection).
7. **E2E** for the journey against the mock; axe; light/dark screenshots for admin.
8. **Update [PROGRESS-TRACKER](PROGRESS-TRACKER.md)** and, if anything deviated, the spec and the decisions log in the same PR.
9. Apply Ponytail rules ([CODING-STANDARDS §1](../08-engineering/CODING-STANDARDS.md)) and end every PR with skipped/unverified/risks.

## F1 Foundation: concrete steps
1. In the (empty except for `.design-system/` and `.claude/`) repository root:
   `pnpm create next-app@latest . --ts --app --src-dir --tailwind --eslint --use-pnpm --import-alias "@/*"`.
   This creates `src/app/`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `package.json` and `pnpm-lock.yaml` at the root. Confirm no `package-lock.json` or `yarn.lock` was created, then pin versions.
2. Add `"packageManager": "pnpm@<version>"`, `engines` and `.npmrc` (`engine-strict=true`) per [PROJECT-STRUCTURE §5](../08-engineering/PROJECT-STRUCTURE.md). Add `typecheck` and `test` scripts.
3. Read `node_modules/next/dist/docs/` for: `proxy.ts` (location with `src/`), Metadata API, Server Actions, caching/revalidation tags, `next/font`.
4. Install with `pnpm add`: `geist`, `motion`, `lucide-react`, `next-themes`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`, `@date-fns/tz`, `clsx`, `tailwind-merge`, `class-variance-authority`. Dev: `pnpm add -D vitest @playwright/test @axe-core/playwright`.
   - Recharts, TanStack Table, qrcode, qr-scanner, gsap, @gsap/react and idb-keyval are installed in the milestone that first needs them.
   - **No `@supabase/*` packages** in Phase 1A.
5. `pnpm dlx shadcn@latest init` (confirm `components.json` aliases point to `@/components`, `@/lib/utils`, and the CSS file is `src/app/globals.css`); add primitives as needed. Create `src/styles/shadcn-aliases.css`.
6. Write `src/app/globals.css` with primitives, semantic tokens and surface scopes from [COLOR-TOKENS](../03-design-system/COLOR-TOKENS.md); `@theme inline` mapping.
7. Route groups with layouts setting `data-surface`; admin `ThemeProvider`.
8. `/admin/_design` gallery page (dev-only flag).
9. ESLint rules:
   - no raw colours
   - restricted imports: `@supabase/*` banned; `src/services/mock/**` only from `src/services/`; `src/lib/gsap` only from `src/app/(site)`
   - jsx-a11y
10. Vercel project linked (Git integration). Build command `pnpm build`, install command `pnpm install --frozen-lockfile`. Functions region `bom1`. **Preview deployments only**, private or password-protected via Deployment Protection [C-36], until Phase 1B ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)). Node.js 22.x.
11. CI workflow (pnpm): lockfile check, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, Playwright skeleton.
12. `AGENTS.md`/`CLAUDE.md` pointing to `.design-system/README.md`, the browser support policy, the Ponytail rules and the pnpm-only rule.

## F2 Service layer and mock data: concrete steps
1. `src/types/domain/<area>.ts` (one file per area, no barrel [C-50]) from [DATABASE-SCHEMA](../06-architecture/DATABASE-SCHEMA.md) (core entities first: gym, settings, member, plan, membership, payment, attendance session/daily credit).
2. `src/services/contracts/*`, and a feature data layer pattern (`src/features/<feature>/data.ts`: read hook + command) used by every later milestone.
3. `src/services/fixtures/` seeded generator (fictional names, `@example.com`, fake phone pattern); `src/services/mock/storage.ts` (namespaced, versioned `localStorage` envelope, fallback) and `store.ts` (`useSyncExternalStore`, cross-tab events). Hydration-safe by construction ([FRONTEND-DATA-STRATEGY §4–5](../06-architecture/FRONTEND-DATA-STRATEGY.md)).
4. Mock rules + tests: A-01 date table, status, balance, duplicate window, already-inside, daily credit, auto-checkout simulation.
5. Mock auth (personas, demo session in `localStorage`, client-side `SessionGate`), `src/lib/permissions/matrix.ts` + `can()`.
6. "Demo data" badge, persona switcher, mock clock, outbox viewer, reset, export/import.
7. Production build guard in `next.config.ts` (in place from F1); `noindex` on preview deploys; hydration-error check in Playwright.

## Phase 1B: backend integration steps (deferred; do not start in Phase 1A)
1. `pnpm dlx supabase init` (creates root `supabase/`). Create staging and production projects in `ap-south-1`; link.
2. `pnpm add @supabase/ssr @supabase/supabase-js`; lift the lint ban for `src/services/supabase/` only.
3. Env vars per environment ([PROJECT-STRUCTURE §6](../08-engineering/PROJECT-STRUCTURE.md)); add `DATA_SOURCE`.
4. Migrations in the order below, each with its pgTAP test file. Generate types to `src/types/database.ts`.
5. Per service: Supabase implementation + adapter → contract tests on both → re-point the feature data layer (`src/features/*/data.ts`) to Server Actions with unchanged signatures → exclude the mock runtime from production; keep contracts and fixtures [C-37] ([FRONTEND-DATA-STRATEGY §9](../06-architecture/FRONTEND-DATA-STRATEGY.md)).

### Database migration order (Phase 1B)
1. `0001_extensions.sql` (`pg_cron`, `pg_net`, `btree_gist`, `btree_gin`, `citext`, `pg_trgm`)
2. `0002_enums.sql`
3. `0003_tenancy_settings.sql` (gyms, gym_settings, hours, overrides, counters)
4. `0004_identity_roles.sql` (profiles + trigger, gym_staff, permissions, role_permissions seed from `src/lib/permissions/matrix.ts`, helper functions)
5. `0005_audit.sql` (audit_logs, trigger function, job_runs, `app_now()`)
6. `0006_members_qr.sql` + functions
7. `0007_memberships.sql` + date/status functions
8. `0008_payments.sql` + functions + `membership_balances`
9. `0009_attendance.sql` + scan/check-in/out/correct functions + auto-checkout + cron schedule
10. `0010_notifications_outbox.sql` + dispatch + cron
11. `0011_workouts.sql`, `0012_progress_streaks.sql`, `0013_leads.sql`, `0014_expenses.sql`, `0015_reports.sql`

### Seed data (Phase 1B)
- `seed.sql`:
  - one gym (`slug` from env) with settings defaults and placeholder hours (to be replaced);
  - plans flagged `is_placeholder`;
  - expense categories (Q-11 defaults), body metric types, the achievements catalogue and workout categories;
  - starter exercises (unpublished until trainer review) and starter templates.
- Phase 1A uses the same catalogue content from `src/services/fixtures/` (kept permanently [C-37]), so the content is written once and reused.
- No fake members or payments in production seeds. Fixtures exist only in mock mode, tests and staging.

## Definition of done for v1 launch
v1 launches only after Phase 1B and L1. All of these must be true:
- Every v1 acceptance criterion passes against the real backend ([ACCEPTANCE-CRITERIA](ACCEPTANCE-CRITERIA.md)).
- Q-01…Q-04 and Q-10 are resolved.
- Placeholders are replaced or hidden, and no mock code is reachable in production.
- The restore drill is done.
- Owner and receptionists are trained (30-minute walkthrough + one-page desk guide for the scanner).
