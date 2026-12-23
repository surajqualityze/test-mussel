# MuscleHub: agent instructions

- **Source of truth:** `.design-system/README.md`. If code and the spec disagree, the spec (and `01-product/DECISIONS-LOG.md`) wins; update the spec in the same change if you must deviate.
- **Current phase:** 1A, Frontend. Work milestone by milestone (`.design-system/09-development/DEVELOPMENT-PHASES.md`); don't start the next milestone until the current one is verified.
- **pnpm only** (C-33): `pnpm install`, `pnpm dev`, `pnpm demo build`, `pnpm demo start`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm dlx <cli>`. Never npm, npx or yarn; never commit another lockfile. Node.js 22 LTS, pnpm 10 (C-39). Plain `pnpm build` and `pnpm start` refuse demo data on purpose (C-107).
- **No Supabase in Phase 1A** (C-31): no `@supabase/*` packages, clients, migrations or env vars. Data goes through `src/features/<feature>/data.ts` over `src/services` contracts; demo data lives in browser `localStorage` (C-35, `.design-system/06-architecture/FRONTEND-DATA-STRATEGY.md`).
- **Styling:** semantic token classes only (`bg-surface`, `text-fg-muted`); no raw colours. Tokens live in `src/styles/tokens.css`.
- **Browser support:** Baseline Widely available (`.design-system/08-engineering/PERFORMANCE.md`).
- **Engineering rules:** Ponytail rules in `.design-system/08-engineering/CODING-STANDARDS.md` §1. End every change summary with what was skipped, not checked, and risks.

## Git workflow (C-106; replaces the main-only rule of C-82)
- **`main` is the protected baseline.** Don't commit to it directly. Admin work stays on `admin` and Trainer work on `trainer`; the integrated Admin + Trainer work currently lives on `trainer`. Changes are reviewed (pull request) before they are merged into `main`. Never force-push, rewrite history or hard-reset.
- **One verified feature per commit**, conventional message (`feat(member): implement app drawer`, `docs(design-system): …`). A feature is committed only when it matches Figma, its interactions work, responsive behaviour is verified, relevant tests pass and the staged diff holds only that feature. Never commit broken or half-built work: keep it and report the blocker.
- **No push, merge or deployment without the owner's explicit approval**, each time. Approval for one doesn't cover the next.
- **`.design-system/`, `AGENTS.md`, `CLAUDE.md` and `.claude/settings.json` are version controlled** (C-40 superseded). Spec and design-system updates are committed like code. Only `.claude/settings.local.json` and the reference images stay local.

## Design and delivery rules (permanent)
- **Figma is the visual source of truth** (C-81): https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o. Reproduce frames pixel-accurately: assets, crops, fonts, sizes, weights, line heights, colours, gradients, glass, shadows, borders, radii, spacing, icons, navigation, overlays, motion and states. No substitute images, fonts, icons, layouts, approximate colours or shadcn defaults; no redesign without the owner's approval. Start from `.design-system/09-development/SCREEN-FIGMA-MAP.md` and `03-design-system/DESIGN-TOKENS.md`, then recheck the frame in Figma. If a frame or asset can't be accessed, report the exact reference instead of inventing one. Compare screenshots with Figma before calling a screen done (C-83).
- **Responsive on phone, tablet and desktop for every experience** (Member, Trainer, Admin, Website) (C-83). Use Figma's responsive frames first; where none exists, adapt with the design-system rules without changing the visual identity. Check at least 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080 for overflow, navigation, drawers, stacking, wrapping, cropping, forms, touch targets, modals, scroll and sticky elements.
- **Business rules win over visuals.** If Figma conflicts with a documented product rule, follow the rule and log the conflict.
- **Backend is deferred until the whole frontend is done** (C-31, C-83): every Member, Trainer, Admin and Website screen, responsive layouts, mock auth and E2E flows first.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
