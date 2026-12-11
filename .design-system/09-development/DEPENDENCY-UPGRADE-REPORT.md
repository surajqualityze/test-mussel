# Dependency Upgrade Report

Date: 2026-12-11. Branch `feat/f2-public-website` (uncommitted). Package manager: pnpm 10.33.0 only (C-33). Node 24.14.1 locally; CI and Vercel target Node 22 (`.nvmrc`). No `--force`, no package-manager change, no other lockfile. The old `package.json` and `pnpm-lock.yaml` were backed up outside the repo before the change. The diff touches only `package.json` and `pnpm-lock.yaml`; no source file needed a change.

## 1. Before and after

| Package | Before | After | Kind | Why |
|---|---|---|---|---|
| next | 16.5.0 | **16.5.1** | patch | Latest stable (`latest` tag). It's a backport release: route diagnostics and proxy packaging fixes, node-file-trace on Ubuntu 26.04, Go module verification. No breaking changes and no migration steps listed. |
| @next/mdx | ^16.5.0 | ^16.5.1 | patch | Kept in step with `next`. |
| eslint-config-next | 16.5.0 | 16.5.1 | patch | Kept in step with `next`. |
| react / react-dom | 19.3.1 | 19.3.1 | none | Already the latest stable. Canary and experimental ignored. |
| @types/react / @types/react-dom | 19.3.3 / 19.3.0 | unchanged | none | Already latest. |
| @hookform/resolvers | 7.0.10 | 7.0.13 | patch | Bug fixes. |
| react-hook-form | 7.92.0 | 7.93.0 | minor | Backwards-compatible. |
| radix-ui | 1.8.1 | 1.8.4 | patch | Fixes. |
| shadcn (CLI) | 4.24.0 | 4.24.1 | patch | Fixes. |
| lucide-react | 1.87.0 | 1.90.0 | minor | New icons. The icons used here still exist: typecheck passes. |
| geist | 1.9.2 | 1.10.0 | minor | Font package update. |
| tailwindcss / @tailwindcss/postcss | 4.3.3 | 4.3.5 | patch | Fixes. |
| @types/node | 22.20.7 | 22.20.8 | patch | Latest **22.x**, matching the Node 22 runtime target (C-39). |

Unchanged and already current: `@date-fns/tz`, `@gsap/react`, `gsap`, `@mdx-js/*`, `@types/mdx`, `class-variance-authority`, `clsx`, `date-fns`, `next-themes`, `tailwind-merge`, `tw-animate-css`, `zod`, `@axe-core/playwright`, `eslint` 10.16.0, `eslint-plugin-jsx-a11y`, `vitest` 5.1.2.

## 2. Held back

| Package | Current | Available | Reason |
|---|---|---|---|
| typescript | 5.9.3 | 7.0.2 | TS 7.0 (the native Go port) **ships no JS compiler API**: the 7.0 announcement says it "does not ship with an API", and one is expected in 7.1. typescript-eslint and other tools import `typescript` directly; Microsoft's workaround is an npm alias to `@typescript/typescript6`. Next.js 16.5's type-check path on TS 7 isn't documented. Revisit when TS 7.1 ships an API and typescript-eslint and Next.js confirm support. |
| motion | 14.14.0 | 15.0.2 | Major. In 15.0.0 SVG values (`cx`, `r`, `strokeWidth`) are written as styles instead of attributes; `AnimatePresence` makes exiting elements `inert`; `opacity: 0` on mount renders as 0.001; layout and drag load on demand (about 30% smaller initial bundle, which would help the 160 KB budget). It's imported in one place, `src/app/(site)/_components/MobileMenu.tsx`. Worth doing as its own change with visual and reduced-motion checks. Not done blind. |
| @playwright/test | 1.65.2 | 1.66.0 | Needs a new browser download (Chromium 160; only `chromium-1255` is installed), which needs the owner's OK. It also has breaking changes: aria snapshots add `[required]`, the cookie default path changes, `waitForFunction` awaits promises. Upgrade with `pnpm exec playwright install chromium` once approved. |
| @types/node | 22.20.8 | 26.6.12 | The types must match the Node 22 runtime, not the newest Node. |

Deprecated or unused packages: none found. `pnpm dedupe --check` reports no duplicates. No package was removed.

## 3. Migration notes

- Read the bundled docs `node_modules/next/dist/docs/app/guides/upgrading/` (`index`, `version-16`, `agent-upgrade`, `codemods`) and `config/next-config-js/agentUpgrade`. 16.5.0 → 16.5.1 is a patch backport: no codemod applies and `next.config.ts` needs no change (`cacheComponents`, `partialPrefetching` and `images` are unchanged).
- `experimental.agentUpgrade` isn't set, so the default `security` policy applies. Leaving it is intentional: reminders only fire for security advisories, and the owner decides upgrades.
- **Pre-existing peer warning (not caused by this upgrade):** `eslint-plugin-jsx-a11y` 6.10.2 and `eslint-plugin-react` 7.37.5 (via `eslint-config-next`) declare `eslint` up to ^9, and the repo runs eslint 10.16.0. Lint runs clean. Watch for plugin releases that declare eslint 10.

## 4. Check results

| Check | Baseline (before) | After upgrade |
|---|---|---|
| `pnpm check:repo` | pass | pass |
| `pnpm typecheck` | pass (46 s) | pass (15 s) |
| `pnpm lint` | pass, 0 problems (64 s) | pass, 0 problems (16 s) |
| `pnpm test` (Vitest) | 45 files, **984 passed** | 45 files, **984 passed** |
| `pnpm test:tz` | 601 passed in each of 4 machine time zones | 601 passed in each of 4 machine time zones |
| `pnpm build` | pass; Next.js 16.5.0; 40 static pages; compile 22.0 s | pass; **Next.js 16.5.1**; 40 static pages; compile 14.4 s; no warnings |
| `pnpm test:e2e` (chromium + Pixel 7) | **269 passed, 5 skipped** (the existing desktop-only cases) | **269 passed, 5 skipped**; no retries |
| Home first-load JS (budget 160 KB) | 154,211 B gzip | 154,210 B gzip (150.6 KB) ✅ |
| `/app` initial JS (budget 180 KB) | 173,905 B gzip | 173,986 B gzip (169.9 KB) ✅ |
| `/login` / `/admin` initial JS (no budget) | 213,861 / 200,209 B | 214,376 / 201,328 B |

No pre-existing failures. The later runs were faster because of warm caches; that isn't attributed to the upgrade.

Integration tests: the contract journey test (`tests/contracts/journey.contract.test.ts`) runs inside `pnpm test`. There's no separate integration suite.

## 5. Remaining issues

- TypeScript 7, motion 15 and Playwright 1.66 are held back (§2) and need owner go-ahead.
- Local Node 24 vs target Node 22: checks ran on Node 24 only this time.
- There's no automated JS budget check. Figures come from a script over the prerendered HTML.
