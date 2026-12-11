# ADR-001: One Next.js app, four experiences, role route groups

**Status:** Proposed (SA-02) · 2026-12-11 · Relates to C-32, C-66, C-75

## Context
Four experiences share one backend, identity system and data model [C-75]: Public Website, Member App, Trainer Portal and Owner/Admin Dashboard. The repository already runs one Next.js 16.5 app at the root with route groups `(site)`, `(auth)`, `(member)` at `/app/*` and `(admin)` at `/admin/*`, each with its own layout, tokens (`data-surface`) and bundles. The brief asks to evaluate `/member/*`, `/trainer/*`, `/admin/*`.

## Decision
- Keep **one app**. Add a **`(trainer)` route group at `/trainer/*`** with its own layout, sign-in entry (`/trainer/login`) and server-side gate.
- Keep the member app at **`/app/*`** (not `/member/*`): it is already built and tested (F4.2), installed PWAs and links depend on it, and renaming buys nothing. `/member/*` may be added later as a redirect if marketing wants it.
- Keep `/admin/*` for owner, admin and receptionist. Trainers never use `/admin`.
- Each group's layout verifies the session and role **on the server** (data access layer), not only in `src/proxy.ts`. Proxy does optimistic cookie checks and redirects only (Next.js 16 docs: Proxy is not for authorization or slow data fetching).
- Shared code: `src/services` (contracts), `src/features/<feature>`, `src/components/ui`. Experience-specific UI stays in each group's `_components`.

## Alternatives
- **Several apps (monorepo: website, member, trainer, admin)**: independent deploys and smaller bundles per app, but four deployments, duplicated auth/session code, cross-app links, and a monorepo tool. Not worth it for one small team; route groups already give per-surface bundles.
- **Trainer inside `/admin`**: rejected by C-66.

## Consequences
- One deployment, one auth cookie domain, one service layer. Bundle isolation is kept by route-group layouts and dynamic imports (GSAP stays in `(site)`).
- A dual-role person (trainer who is also a member) uses `/app` and `/trainer` with one account; the role chooser covers both [AUTHENTICATION].
- Bundle budgets per surface must be tracked (PERFORMANCE: 160 KB site home, 180 KB member app; add a Trainer Portal budget, proposed 180 KB).
