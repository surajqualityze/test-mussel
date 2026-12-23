# MuscleHub

Gym management and fitness tracking for a single gym: a public website and three signed-in
experiences in one Next.js app.

> **Status: frontend demo.** The screens work with invented data in your browser. There is no
> backend, and nothing here is ready for real members, payments or personal data.

| Experience | For | Address |
|---|---|---|
| Member App | Members: membership, QR check-in, workouts, progress, trainer sessions | `/app` |
| Owner/Admin Dashboard | Owner and reception: members, memberships, payments, check-in, trainers, reports | `/admin` |
| Trainer Portal | Trainers: clients, schedule, bookings, packages, workout plans | `/trainer` |
| Public website | Visitors | `/` |

## Run it locally

You need Node.js 22 and pnpm 10 (pnpm is the only supported package manager). No environment
variables are required.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>. Members sign in at `/login`, staff at `/admin/login` and trainers at
`/trainer/login`.

The demo accounts and their sign-in details are listed in
[`src/services/fixtures/README.md`](src/services/fixtures/README.md). They are public demo values:
never reuse them anywhere else, and never enter real personal data.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm test                                  # unit and contract tests
pnpm demo build                            # production build on demo data
pnpm exec playwright install chromium      # once
pnpm test:e2e                              # browser tests; needs the build above
```

[GitHub Actions](.github/workflows/ci.yml) runs the same checks on pull requests and on pushes to
`main` and `trainer`. It never deploys.

## What is not real yet

- **Sign-in and data are mocked.** Accounts, sessions and records live in the browser's
  `localStorage`; clearing site data resets them. Nothing is sent to a server, including website
  enquiries.
- **Access rules in the browser are not security.** They show how each role should behave, but
  anyone can bypass them with developer tools. Real authorization has to be enforced on a server.
- **The backend is not built.** Supabase is the planned choice, in a later phase.
- **Production deployment is not configured.** `pnpm build` stops on purpose until a real data source
  exists. `pnpm demo build` and `pnpm demo start` run the same build on demo data, for local use and
  tests only.

## Documentation

- [`.design-system/README.md`](.design-system/README.md): product and design specification, the
  source of truth
- [Production readiness](.design-system/09-development/PRODUCTION-READINESS.md): what is finished, what
  isn't safe yet, and what has to be configured
- [`AGENTS.md`](AGENTS.md): working rules, including the Git workflow. `main` is the protected
  baseline; changes are reviewed before they are merged into it.
