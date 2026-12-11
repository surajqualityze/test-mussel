# Tech Stack

> **Current phase (Phase 1A, frontend):** only the **Frontend** and **Tooling** sections below are installed. The **Backend: Supabase** section is the confirmed *target* backend, but it's **deferred** [C-31]: no Supabase packages, clients, migrations or environment variables until Phase 1B. Data comes from the mock service layer ([FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md)).

Versions are "latest stable at project start". Pin exact versions in `package.json` on day one and record them in [PROGRESS-TRACKER](../09-development/PROGRESS-TRACKER.md). Before writing framework code, read the version-matched docs shipped in `node_modules/next/dist/docs/` (Next.js ships them from 16.2+), not memory.

## Frontend

| Concern | Choice | Notes |
|---|---|---|
| Framework | **Next.js (App Router)**, React 19, TypeScript strict | One app; route groups for the four experiences (site, member `/app`, trainer `/trainer` [Proposed, SA-02], admin) ([APPLICATION-ARCHITECTURE](APPLICATION-ARCHITECTURE.md)). Request interception lives in `src/proxy.ts` (Next.js 16 renamed `middleware.ts`; verify against installed docs). |
| Font | **Geist Sans / Geist Mono** via the `geist` package + `next/font` | [TYPOGRAPHY](../03-design-system/TYPOGRAPHY.md) |
| Styling | **Tailwind CSS v4** (`@theme inline` mapped to CSS variables) | [COLOR-TOKENS](../03-design-system/COLOR-TOKENS.md) |
| Components | **shadcn/ui** (Radix), copied in and restyled | [COMPONENT-SYSTEM](../03-design-system/COMPONENT-SYSTEM.md) |
| Icons | **lucide-react** | [ICONOGRAPHY](../03-design-system/ICONOGRAPHY.md) |
| UI motion | **Motion** (`motion/react`) | [MOTION-GUIDELINES](../07-motion/MOTION-GUIDELINES.md) |
| Scroll storytelling | **GSAP + ScrollTrigger** (+ SplitText), `@gsap/react` `useGSAP` | Website only. GSAP and all its plugins are free for commercial use since 2025. [GSAP-GUIDELINES](../07-motion/GSAP-GUIDELINES.md) |
| Charts | **Recharts** | [DATA-VISUALIZATION](../03-design-system/DATA-VISUALIZATION.md) |
| Forms | **React Hook Form + Zod** (`@hookform/resolvers`) | Shared schemas client and server |
| Tables | **TanStack Table** (shadcn DataTable pattern) | Server-driven pagination |
| Theme | **next-themes** | Admin light/dark |
| Toasts | **Sonner** (shadcn) | |
| QR render | **qrcode** | SVG output, EC level M |
| QR scan | **qr-scanner** (nimiq) [Proposed] | Uses native `BarcodeDetector` where available, Web Worker fallback otherwise. Verify maintenance status at implementation; alternative is `@zxing/browser`. |
| Dates | **date-fns** + `@date-fns/tz` | All business-date maths in `Asia/Kolkata`; server is the authority |
| Blog | **MDX** via `@next/mdx` (chosen F3.4; metadata exported from each article, no frontmatter parser) [A-26, C-45] | |
| Offline queue (member app) | IndexedDB via **idb-keyval** + a small sync module | Set logs only ([WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md)) |
| PWA | Web App Manifest + a minimal service worker (Serwist or hand-written) [Proposed] | Installable member app, offline shell |
| Data access | Feature data layer (`src/features/*/data.ts`) over typed service interfaces in `src/services/`. **Mock implementation backed by browser `localStorage`** in Phase 1A [C-35], Supabase implementation in Phase 1B | [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md) |

No other UI libraries without an entry in the decisions log.

## Tooling

| Concern | Choice | Notes |
|---|---|---|
| Package manager | **pnpm only** [C-33] | `pnpm-lock.yaml` is the only lockfile. `packageManager` field (Corepack). npm/yarn are blocked via `engines` + `engine-strict` ([PROJECT-STRUCTURE §5](../08-engineering/PROJECT-STRUCTURE.md)) |
| Runtime | **Node.js 22 LTS** and **pnpm 10** [C-39] | `.nvmrc` = 22; `engines`; Vercel Node.js 22.x. Compatibility with the selected Next.js and dependencies is verified at F1 and recorded in [PROGRESS-TRACKER](../09-development/PROGRESS-TRACKER.md) |
| Project layout | Next.js at the repository root, code in `src/` [C-32] | [PROJECT-STRUCTURE](../08-engineering/PROJECT-STRUCTURE.md) |
| Lint / types | ESLint (flat config), `tsc --noEmit` | `pnpm lint`, `pnpm typecheck` |
| Tests | Vitest, Playwright, axe | pgTAP is added in Phase 1B ([TESTING](../08-engineering/TESTING.md)) |
| One-off CLIs | `pnpm dlx` | e.g. `pnpm dlx shadcn@latest add button` |

## Backend: Supabase (confirmed target [C-15], deferred to Phase 1B [C-31])

> Nothing in this section is installed or configured in Phase 1A. The application must build and run without it. It's retained as the agreed target so the service contracts, schema and permissions are designed for it now.

| Concern | Supabase feature |
|---|---|
| Database | PostgreSQL 15+ (`ap-south-1` Mumbai [T-03]) |
| Auth | Supabase Auth: email + password, invites, reset; JWT used by RLS |
| Authorisation | Row Level Security + `SECURITY DEFINER` RPC functions |
| Scheduled jobs | **pg_cron** (auto-checkout, reminders), **pg_net** to call Edge Functions |
| Realtime | Supabase Realtime `postgres_changes` (RLS-aware) for live attendance |
| Storage | Supabase Storage (S3-compatible) with bucket policies |
| Server-side code | Postgres functions for business rules; Supabase Edge Functions only for outbound email |
| Client | `@supabase/ssr` (cookies) + `@supabase/supabase-js`, used only inside `src/services/supabase/`; generated TypeScript types (`pnpm dlx supabase gen types`) → `src/types/database.ts` |
| Migrations | Supabase CLI via `pnpm dlx supabase` (or a pinned dev dependency), SQL migrations in `supabase/migrations/`, local dev via `pnpm dlx supabase start` |
| Email | **Resend** [A-17] as Auth custom SMTP and for transactional email |

### Why Supabase over PocketBase

| Criterion | Supabase (Postgres) | PocketBase (SQLite) | Weight for MuscleHub |
|---|---|---|---|
| Relational integrity | Full FKs, CHECK, partial unique indexes, **exclusion constraints** (no overlapping memberships), transactions with row/advisory locks | FKs and unique indexes; no exclusion constraints; single-writer SQLite | **Critical**: one-credit-per-day, one-open-session, non-overlapping memberships must be DB-enforced |
| Security model | RLS per row, enforced for every client path, testable with pgTAP | Collection API rules (expressive but app-layer, per collection) | **Critical** [C-28] |
| Scheduled jobs | `pg_cron` inside the DB, independent of app servers | Go hooks / cron inside the PocketBase process (needs the process up) | **Critical** [C-24] |
| Reporting | SQL window functions, CTEs, materialised views, `date_trunc` in time zones | SQLite SQL (more limited date/tz handling) | High (analytics) |
| Multi-tenant future | `gym_id` + RLS scales to many gyms in one DB | Possible, but rules grow complex; single-node | High [C-21] |
| Hosting | Managed, backups, PITR, Mumbai region | Self-host a VM; we own patching, backups, uptime | High (small team) |
| Realtime | Built in | Built in | Equal |
| Cost | Pro plan (~US$25/month base) required for production (free projects pause) | VM ~US$5–10/month plus ops time | PocketBase cheaper in cash; Supabase cheaper in risk |
| Lock-in | Plain Postgres; portable | Portable SQLite file | Supabase slightly better |

**Decision:** Supabase. Re-evaluated on 2026-12-11 against Neon, cloud-managed Postgres and Firestore with the new trainer, package, booking and ledger workloads: [DATABASE-COMPARISON](DATABASE-COMPARISON.md), [ADR-002](adr/ADR-002-database-platform.md) [Proposed, SA-01]. The core business rules are constraints and transactions; Postgres enforces them natively, and pg_cron gives a scheduler that doesn't depend on any app process.

**Known costs and risks:** monthly Pro cost; RLS complexity (mitigated by helper functions plus pgTAP tests); Edge Functions run on Deno, a second runtime (kept minimal: email only).

## Hosting and infrastructure

| Concern | Choice |
|---|---|
| Frontend hosting | Vercel (Node.js runtime on Fluid Compute; no Edge runtime). Phase 1A: private/password-protected preview deployments only, with demo data [C-34, C-36] ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)) |
| Region pairing | Vercel functions region `bom1` (Mumbai) next to Supabase `ap-south-1` (Phase 1B) |
| Media | Website static images in `public/`, optimised by `next/image`. Phase 1B: Supabase Storage (exercise media, avatars, private uploads). Phase 1A uses placeholders and session-only browser object URLs |
| Analytics | Vercel Web Analytics + Speed Insights (cookieless) |
| Error monitoring | Sentry [Proposed], with PII scrubbing |
| Bot protection | Honeypot + rate limiting on forms; Vercel BotID on the lead endpoint [Proposed] |
| Backups | Phase 1B: Supabase daily backups + weekly off-site `pg_dump` ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)). Phase 1A has no persistent data to back up |
| CI | GitHub Actions with pnpm: `pnpm install --frozen-lockfile`, lockfile check, typecheck, lint, unit + contract tests, build, e2e (Playwright). pgTAP is added in Phase 1B |
