# Project Structure

One Next.js application at the **repository root**, with application code under `src/` [C-32]. It's a single repository and a single package, managed with **pnpm only** [C-33]. There's no monorepo tooling until a second app exists, and no nested app directories: no `frontend/`, `client/`, `web/` or `app/frontend/`.

Supabase is **deferred** [C-31]. In the current phase (Phase 1A, frontend) the repository contains **no** `supabase/` folder, Supabase packages, clients, migrations or environment variables. Data comes from the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The items marked *(Phase 1B)* below are added only in the Backend Integration phase.

## 1. Repository root

```
mussel-hub/                          ← repository root = Next.js project root
├── .design-system/                  this documentation (source of truth). Version controlled [C-82; C-40 superseded]
├── .claude/                         Claude Code project settings (`settings.json` tracked; `settings.local.json` ignored)
├── public/                          static assets served at /
├── src/                             all application code (see §2)
├── tests/                           Vitest unit/contract tests and Playwright e2e (see §3)
├── scripts/                         repo scripts (check-lockfiles.ts, test-timezones.ts)
├── supabase/                        (Phase 1B) config.toml, migrations/, seed/, functions/, tests/. Does not exist in Phase 1A
├── AGENTS.md / CLAUDE.md            agent pointers to .design-system, browser-support policy, pnpm-only rule, Git workflow. Version controlled [C-82; C-40 superseded]
├── components.json                  shadcn/ui config (aliases point into src/)
├── next.config.ts
├── tsconfig.json                    "paths": { "@/*": ["./src/*"] }
├── postcss.config.mjs               @tailwindcss/postcss
├── eslint.config.mjs
├── package.json                     "type": "module", "packageManager": "pnpm@10.x", exact versions, scripts in §5
├── pnpm-lock.yaml                   the only lockfile (committed)
├── pnpm-workspace.yaml              pnpm 10 settings only (build-script allow/deny list); not a monorepo
├── .npmrc                           engine-strict=true
├── .nvmrc                           22 (C-39)
├── vitest.config.ts  playwright.config.ts
├── .github/workflows/ci.yml         pnpm CI (§5)
├── .env.example                     variable names only (§6)
└── .gitignore                       .env* (except .env.example and .env.demo), other lockfiles, build/test output, `.claude/settings.local.json` and the design reference images
```

There's no root `app/`, `components/`, `lib/` or `styles/`. All of them live under `src/`.

## 2. `src/`

```
src/
├── app/                              Next.js App Router
│   ├── (site)/                       public website: data-surface="site"
│   │   ├── layout.tsx
│   │   ├── page.tsx                  Home
│   │   ├── about/ plans/ trainers/ facilities/ programs/[slug]/
│   │   ├── blog/ blog/[slug]/ blog/category/[category]/
│   │   ├── contact/ free-trial/ privacy/ terms/
│   │   └── _components/              site-only sections (Hero, FloatingInfoCards, Bento…)
│   ├── (auth)/                       login, forgot-password, auth/callback (1B), auth/accept-invite, auth/reset; website surface, demo badge
│   ├── (member)/app/                 member PWA: data-surface="member"
│   │   ├── layout.tsx                member surface + viewport
│   │   ├── (shell)/                  route group (no URL segment): SessionGate + MemberShell (top bar, bottom nav, drawer) [C-59]
│   │   │   └── page.tsx              Home
│   │   ├── card/ membership/ workout/ library/ progress/ attendance/ profile/ …
│   │   └── _components/
│   ├── (trainer)/trainer/            (Stage B, proposed SA-02) Trainer Portal; see IMPLEMENTATION-ARCHITECTURE §2–§3
│   ├── (admin)/admin/                admin: data-surface="admin" + theme
│   │   ├── layout.tsx                admin surface + theme
│   │   ├── (shell)/                  route group (no URL segment): SessionGate + AdminShell (sidebar, top bar); every page except %5Fdev and %5Fdesign [C-59]
│   │   │   ├── page.tsx              Overview
│   │   │   └── scanner/ …            module pages
│   │   ├── scanner/ attendance/ members/[id]/ leads/ memberships/ plans/
│   │   ├── payments/ expenses/ reports/[report]/ exercises/ templates/
│   │   ├── announcements/ settings/[section]/ staff/ audit/
│   │   ├── exports/[dataset]/route.ts
│   │   ├── receipts/[paymentId]/page.tsx
│   │   ├── %5Fdesign/                component gallery at /admin/_design (`%5F` = URL-encoded `_`, because `_folders` are private in the App Router); 404 on production deployments
│   │   ├── %5Fdev/                   demo-only tools at /admin/_dev (a `_` folder is private in Next.js, so the name is URL-encoded [C-57 E10]); page and outbox/page share DevToolsShell (production guard, warning, badge) instead of a layout; not-found on production and on unverified previews
│   │   └── _components/
│   ├── sitemap.ts  robots.ts  manifest.ts  opengraph-image.tsx
│   ├── globals.css                   imports styles/*; tokens, surface scopes
│   └── not-found.tsx  error.tsx  global-error.tsx
├── components/
│   ├── ui/                           shadcn primitives (restyled)
│   ├── charts/                       Recharts wrappers (LineChartCard, …)
│   ├── qr/                           QRCode, MembershipCard
│   ├── icons/                        custom icons on the Lucide grid
│   └── shared/                       cross-surface composites (StatCard, EmptyState, MoneyText, DateText, DemoDataBadge…)
├── features/                         feature modules: UI + client logic per domain
│   ├── members/  memberships/  payments/  attendance/  workouts/
│   ├── progress/  leads/  expenses/  notifications/  settings/  audit/  reports/
│   │   └── each: components/, schemas.ts (Zod), data.ts (read hooks + commands), actions.ts (Phase 1B Server Actions)
├── hooks/                            cross-feature hooks (useMediaQuery, useReducedMotion, useLiveAttendance…)
├── lib/
│   ├── auth/                         session helpers, role routing (reads AuthService)
│   ├── permissions/                  matrix.ts, can()
│   ├── actions/                      ActionResult, mapError
│   ├── motion/                       tokens.ts, variants
│   ├── gsap/                         client.ts (site only)
│   ├── format/                       money (en-IN), dates (Asia/Kolkata), durations, amount-in-words
│   ├── offline/                      IndexedDB queue (member app)
│   ├── env/data-source.ts            resolveDataSource(), production build guard (used by next.config.ts)
│   ├── utils.ts                      cn() = clsx + tailwind-merge (extended for our type-scale classes)
│   └── errors.ts                     MH:CODE → message map
├── services/                         the data boundary ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md))
│   ├── contracts/                    service interfaces, ServiceError (kept permanently)
│   ├── fixtures/                     deterministic seed data + generator (kept permanently [C-37])
│   ├── mock/                         Phase 1A runtime (browser): storage.ts (localStorage), store.ts, rules/, session.ts, Mock*Service.ts. Excluded from production builds
│   └── supabase/                     (Phase 1B) server.ts, browser.ts, admin.ts, adapters, Supabase*Service.ts
├── types/
│   ├── domain.ts                     hand-written domain types (from DATABASE-SCHEMA)
│   └── database.ts                   (Phase 1B) generated Supabase types; never imported outside src/services/supabase
├── styles/
│   └── shadcn-aliases.css
├── content/
│   ├── blog/*.mdx
│   ├── site/                         typed constants: tips, programs, amenities
│   └── placeholders.json
└── proxy.ts                          Phase 1A: headers only (demo gating is client-side); Phase 1B: Supabase session refresh + route gating
```

`src/proxy.ts` sits in `src/` because Next.js expects the request-interception file next to `app/` when a `src/` directory is used. Verify this against the installed Next.js docs.

## 3. `tests/`, `public/`, `scripts/`

```
tests/
├── unit/                             Vitest (formatters, mock rules, schemas, can())
├── contracts/                        service contract tests: run against mock now, against Supabase in Phase 1B
├── e2e/                              Playwright (by role and journey, against the mock data source)
└── fixtures/
public/
├── images/                           website photography
├── placeholders/
├── icons/                            PWA icons
└── sw.js                             (if hand-written service worker)
scripts/
├── check-placeholders.ts             planned, before the website launch
└── check-lockfiles.ts                fails if package-lock.json or yarn.lock exists
```

## 4. Rules

- **Import alias:** `@/*` → `src/*`. Don't use deep relative imports across features.
- **Route-group `_components/`** hold components used by one surface only. Promote them to `src/components/` when a second surface needs them. Feature-specific UI shared by surfaces goes in `src/features/<feature>/components/`.
- **Data boundary:** only `src/services/**` and the feature data layers (`src/features/*/data.ts`) may know the data source. Components receive props and call commands. Lint forbids importing `src/services/mock/**` or `src/services/supabase/**` anywhere except `src/features/*/data.ts`, `src/services/` and tests. **Website boundary [C-57 E5, E7]:** website routes may import only `@/features/leads/data` from `src/features/`; `@/features/demo/**` is limited to the dev pages (and the F4 app shells); the demo password (`src/services/fixtures/demo-password.ts`) to mock sign-in and the demo data layer. `submitWebsiteEnquiry()` loads `src/services/mock/website.ts` (leads service only) with `import()` on submit. Indirect imports are checked by `tests/unit/website-boundary.test.ts`, the loaded scripts by `tests/e2e/site-boundary.spec.ts`. Only `src/services/mock/storage.ts` may touch `localStorage`.
- **No Supabase in Phase 1A:** lint forbids `@supabase/*` imports, and CI fails if a `@supabase/*` package appears in `package.json`. Both rules are lifted in Phase 1B.
- **Phase 1B:** `src/services/supabase/admin.ts` begins with `import "server-only"`. ESLint `no-restricted-imports` blocks it from `src/app/(site)`, `src/app/(member)` and any `"use client"` file.
- `src/lib/gsap` is restricted to `src/app/(site)` by lint rule.
- **Business facts:** the authoritative rules will live in SQL (Phase 1B). Until then, `src/services/mock/rules/` holds a labelled UI emulation. `src/lib` and `src/features` hold validation schemas, types and pure formatting only.
- **Phase 1B:** generated types (`src/types/database.ts`) are regenerated in CI, and the build fails if they drift from migrations.

## 5. Package manager and scripts

pnpm is the only package manager [C-33]. Never run `npm` or `yarn`, and never commit `package-lock.json` or `yarn.lock`.

| Command | Purpose |
|---|---|
| `pnpm install` | install dependencies (CI: `pnpm install --frozen-lockfile`) |
| `pnpm dev` | `next dev` |
| `pnpm build` | `next build`. Refuses demo data [C-107] |
| `pnpm start` | `next start`. Refuses demo data [C-107] |
| `pnpm demo build`, `pnpm demo start` | The same with `DEMO_DATA=allow` from `.env.demo`: local use, browser tests and CI |
| `pnpm lint` | `eslint .` |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest (unit + contracts) |
| `pnpm test:e2e` | Playwright |
| `pnpm dlx <tool>` | one-off CLIs (shadcn, and in Phase 1B the Supabase CLI) |

Enforcement:
- `package.json` sets `"packageManager": "pnpm@<exact version>"` (Corepack).
- `package.json` sets `"engines": { "node": ">=22", "pnpm": ">=10 <11", "npm": "use-pnpm", "yarn": "use-pnpm" }` [C-39]. `.nvmrc` contains `22`. Node.js 22 LTS is the target and CI/Vercel runtime; newer local Node versions are tolerated but CI is authoritative. The unsatisfiable `npm`/`yarn` ranges make those tools refuse to install.
- `.npmrc` has `engine-strict=true`.
- CI runs `scripts/check-lockfiles.ts` and `pnpm install --frozen-lockfile`.

## 6. Environment variables (`.env.example`)

**Phase 1A (current):** the app needs **no** environment variables to run, and local dev has no sign-in barrier (demo personas are one click away) [C-36]. Optional:

```
NEXT_PUBLIC_SITE_URL=                   # canonical URLs/OG; defaults to http://localhost:3000
```

**Phase 1B (added with the backend, not before):**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=          # or publishable key, per current Supabase naming
SUPABASE_SERVICE_ROLE_KEY=              # server only
DATA_SOURCE=supabase                    # "mock" allowed outside production only; production builds fail otherwise [C-37]
NEXT_PUBLIC_DEFAULT_GYM_SLUG=
RESEND_API_KEY=                         # Edge Function secret (Supabase), not Vercel
SENTRY_DSN=
LEAD_IP_HASH_SALT=
```

These are managed with `vercel env` (pull for local). Supabase secrets are set via `pnpm dlx supabase secrets set` in Phase 1B.
