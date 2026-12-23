# Coding Standards

## 1. Engineering philosophy: Ponytail rules
Adopted from `dietrichgebert/ponytail` (the "laziest senior dev" ruleset), applied to every change:
1. **Before writing:** read the task and the code it touches; list every place the change must reach (callers, tests, fixtures, migrations, types, docs in `.design-system`).
2. **Smallest complete change:** take the first option that works, in order: does it need to exist → already in this codebase → platform/standard feature → an installed dependency → one line → the minimum code that works.
3. **No speculative abstraction:** no wrapper, option, config or generic helper nobody asked for.
4. **Bug fixes:** grep every caller, fix the root cause once.
5. **Non-trivial logic gets a test:** branches, loops, parsers, **money**, **dates**, **security**, attendance rules.
6. **Shortcuts are labelled:** `// shortcut: <the limit>, <when to upgrade>`; collected by review.
7. **Comments say why**, in one line.
8. **Never cut:** validation at trust boundaries, error handling that prevents data loss, security, accessibility, anything specified here.
9. **Every change report ends** with what was skipped or not checked and any risk (commit body, pull request or session report).

## 2. Repository, tooling and data access
- **pnpm only** [C-33]: `pnpm install`, `pnpm dev`, `pnpm demo build`, `pnpm demo start` [C-107], `pnpm lint`, `pnpm typecheck`, `pnpm add <pkg>`, `pnpm dlx <cli>`. Never use `npm`, `npx` or `yarn`. Never commit `package-lock.json` or `yarn.lock`. Commit `pnpm-lock.yaml` with every dependency change.
- **Layout** [C-32]: Next.js at the repository root; application code in `src/`; import via `@/` (→ `src/`). No nested app folders ([PROJECT-STRUCTURE](PROJECT-STRUCTURE.md)).
- **Data access** [C-31, C-35]: UI reaches data only through the feature data layer (`src/features/<feature>/data.ts`), which sits on the `src/services` contracts. Never touch `localStorage` outside `src/services/mock/`. Never read browser storage during render; follow the hydration rules ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). No `@supabase/*` imports in Phase 1A. In Phase 1B they are allowed only inside `src/services/supabase/`.
- **Mock honesty:** mock code lives under `src/services/mock/`, is labelled as such, and is never described in UI copy, PRs or docs as production behaviour.
- **New dependencies** need a reason in the commit message (Ponytail rule 2) and, for UI libraries, a decisions-log entry.

## 2b. TypeScript
- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- No `any` (lint error); `unknown` + narrowing at boundaries.
- Types from Zod (`z.infer`) for forms and actions; domain types from `src/types/domain/<area>.ts` (no barrel file) [C-50]. In Phase 1B, generated DB types (`src/types/database.ts`) are used only inside `src/services/supabase/` adapters.
- Named exports; one component per file for shared components.
- Server-only modules start with `import "server-only"`; client components with `"use client"` as the first line and as low in the tree as possible.

## 3. React and Next.js
- Server Components by default; Client Components only for interactivity, browser APIs, Motion/GSAP, charts.
- Target (Phase 1B): data fetching in Server Components or Server Actions; no client-side fetching of business data except realtime subscriptions and offline sync. Phase 1A exception: demo data lives in `localStorage`, so feature read hooks load it on the client after mount ([FRONTEND-DATA-STRATEGY §5](../06-architecture/FRONTEND-DATA-STRATEGY.md)).
- Mutations via Server Actions returning `ActionResult<T>`; never throw raw errors to the client.
- `Suspense` boundaries per independent widget (dashboard tiles, Home blocks).
- Follow Vercel's React best-practice rules (eliminate waterfalls with parallel `Promise.all`, avoid barrel imports of large libraries, dynamic import heavy client modules like charts, scanner, GSAP).
- Read the version-matched Next.js docs in `node_modules/next/dist/docs/` before using framework APIs.

## 4. Styling
- Tailwind utilities with **semantic token classes only** (`bg-surface`, `text-fg-muted`). Lint rule (custom ESLint or `eslint-plugin-tailwindcss` config) blocks arbitrary colour values (`bg-[#…]`) and raw palette classes (`bg-neutral-50`) in components.
- Use `cn()` (clsx + tailwind-merge) for conditional classes; variants via `class-variance-authority` (already part of shadcn).
- No inline `style` except dynamic values (CSS variables for progress, positions).
- Logical properties where direction matters (`ms-`, `pe-`), preparing for possible RTL locales later.

## 5. SQL (Phase 1B; no SQL exists in Phase 1A)
- Migrations: one concern per file, idempotent where reasonable, reviewed like code; never edit an applied migration.
- Functions: `security definer` + `set search_path = ''` + permission check first + `MH:CODE` errors + audit.
- Every table: RLS enabled and forced, policies named `<table>_<who>_<action>`.
- Every new rule gets a pgTAP test.
- Use `numeric` for money, `date` for business dates, `timestamptz` for instants.

## 6. Naming
| Thing | Convention | Example |
|---|---|---|
| Files (components) | PascalCase.tsx | `ScanResultCard.tsx` |
| Files (other) | kebab-case.ts | `amount-in-words.ts` |
| DB tables/columns | snake_case, plural tables | `attendance_sessions.check_in_at` |
| RPC | verb_noun | `record_payment` |
| Permissions | `module.action` | `payments.refund` |
| Error codes | `MH:UPPER_SNAKE` | `MH:FREEZE_LIMIT_EXCEEDED` |
| Env vars | UPPER_SNAKE | `NEXT_PUBLIC_SITE_URL` |
| Brand in UI and copy | `MuscleHub` (C-79; was "Mussel Hub") | |
| Brand in code | `musclehub`, `MuscleHub` | `musclehub:demo:v1:` storage keys, gym slug `musclehub` |

## 7. Formatting and lint
Prettier (default + `prettier-plugin-tailwindcss`), ESLint (Next.js config + `@typescript-eslint` strict + `jsx-a11y` + import rules above). CI fails on lint errors and type errors.

## 8. Git and reviews
- **Protected `main` [C-106]:** Admin and Trainer work stays on `admin` and `trainer` (the integrated work is on `trainer`) and is reviewed before merging into `main`. One verified feature per commit, conventional messages (`feat(member): …`, `fix(admin): …`, `docs(design-system): …`). No push, merge or deployment without the owner's explicit approval; never force-push, rewrite history or hard-reset. *Superseded rules, kept for history: C-82 (main-only, direct pushes, no PRs); "Branches `feat/…`, `fix/…`, `docs/…`; PRs small (< 400 lines)…"*
- Commits small and single-purpose, linked in the message body to a `.design-system` section or acceptance criteria IDs where relevant. Never commit broken or partial work.
- `.design-system/` is version controlled; spec updates are committed like code.
- Commit checklist (before each feature commit): acceptance criteria ticked; anti-generic UI review ([DESIGN-PRINCIPLES](../03-design-system/DESIGN-PRINCIPLES.md)) for UI changes; screenshots light/dark (admin); reduced-motion check; `.design-system` updated if behaviour changed; "Skipped / not checked / risks" section.
- **Documentation first:** if implementation must deviate from this spec, update the spec (and the decisions log) in the same commit.
