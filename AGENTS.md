# Mussel Hub: agent instructions

- **Source of truth:** `.design-system/README.md`. If code and the spec disagree, the spec (and `01-product/DECISIONS-LOG.md`) wins; update the spec in the same change if you must deviate.
- **Current phase:** 1A, Frontend. Work milestone by milestone (`.design-system/09-development/DEVELOPMENT-PHASES.md`); don't start the next milestone until the current one is verified.
- **pnpm only** (C-33): `pnpm install`, `pnpm dev`, `pnpm build`, `pnpm start`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm dlx <cli>`. Never npm, npx or yarn; never commit another lockfile. Node.js 22 LTS, pnpm 10 (C-39).
- **No Supabase in Phase 1A** (C-31): no `@supabase/*` packages, clients, migrations or env vars. Data goes through `src/features/<feature>/data.ts` over `src/services` contracts; demo data lives in browser `localStorage` (C-35, `.design-system/06-architecture/FRONTEND-DATA-STRATEGY.md`).
- **Styling:** semantic token classes only (`bg-surface`, `text-fg-muted`); no raw colours. Tokens live in `src/styles/tokens.css`.
- **Browser support:** Baseline Widely available (`.design-system/08-engineering/PERFORMANCE.md`).
- **Engineering rules:** Ponytail rules in `.design-system/08-engineering/CODING-STANDARDS.md` §1. End every change summary with what was skipped, not checked, and risks.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
