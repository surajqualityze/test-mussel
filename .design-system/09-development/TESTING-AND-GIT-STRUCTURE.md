# Testing and Git structure

> **Git workflow (2026-12-23, C-106):** `main` is the protected baseline; Admin and Trainer work stays on its own branch and is reviewed before merging. One verified feature per commit; no push, merge or deployment without the owner's explicit approval. `.design-system/` is tracked.

Audited 2026-12-11. What test code exists, where it lives, what Git tracks and what it ignores. Test strategy and the Phase 1B plan are in [TESTING](../08-engineering/TESTING.md).

## 1. Summary

- All automated test sources already live in `tests/`, which Git tracks. No test file is mixed into `src/`, so nothing was moved.
- Generated test output (`test-results/`, `playwright-report/`, `blob-report/`, `coverage/`) was already ignored.
- New: `.local-testing/` is a local-only folder for manual QA and scratch work. Git ignores it, and ESLint and TypeScript skip it so a scratch script can't break `pnpm lint` or `pnpm typecheck`.
- No local-only artifacts were found inside the repo, so there was nothing to move into it.

## 2. Automated test sources (tracked)

| Path | What | Runner |
|---|---|---|
| `tests/unit/**/*.test.ts` | Unit tests: schemas, rules, demo store, services, member models, website boundary | Vitest |
| `tests/contracts/**/*.test.ts` | Contract tests against the service interfaces (run against the mock now, Supabase in Phase 1B) | Vitest |
| `tests/e2e/*.spec.ts` | Playwright journeys, axe and hydration checks | Playwright |
| `tests/e2e/axe.ts`, `tests/e2e/demo.ts` | Shared E2E helpers (axe scan, demo-state seeding) | imported by specs |
| `tests/fixtures/rule-examples/*.ts` | Worked rule examples reused by unit and contract tests | imported by tests |
| `tests/setup-timezone.ts` | Vitest setup that applies `MH_TEST_TZ` | Vitest `setupFiles` |
| `scripts/test-timezones.ts` | Reruns the zone-sensitive tests in four time zones (`pnpm test:tz`) | Node |
| `scripts/check-lockfiles.ts` | Fails if a non-pnpm lockfile appears (`pnpm check:repo`) | Node |

Some of these files are new or changed in the uncommitted F4 member-app work (for example `tests/e2e/member-home.spec.ts`, `tests/unit/member/*`). They stay with that work and are committed with it.

## 3. Runner configuration

| File | Setting |
|---|---|
| `vitest.config.ts` | `include: tests/unit/**/*.test.ts, tests/contracts/**/*.test.ts`; `environment: node`; setup `tests/setup-timezone.ts`; `@` → `src` |
| `playwright.config.ts` | `testDir: tests/e2e`; runs against `pnpm demo start` on port 3100 (`E2E_PORT`); projects `chromium` and `mobile` (Pixel 7); trace kept on failure; output in the default `test-results/`; in CI also an HTML report |
| `.github/workflows/ci.yml` | Runs on pull requests and on pushes to `main` and `trainer`. Three jobs: static checks and unit tests (frozen install, `check:repo`, typecheck, lint, test); production build; browser tests against that build, split into three parallel parts with Playwright `--shard`. Each part always uploads `playwright-report/` and `test-results/`. Read-only token, no deployment |

## 4. Local-only testing folder (ignored)

`.local-testing/` is ignored by `.gitignore` (`/.local-testing/`), excluded in `tsconfig.json` and in ESLint's `globalIgnores`. Suggested layout (created locally, not tracked):

```
.local-testing/
  manual-tests/    manual QA checklists and results
  debug-scripts/   one-off scripts
  test-data/       temporary data, demo exports
  screenshots/     local screenshots and recordings
  reports/         HTML reports you want to keep
  logs/            debug and run logs
  notes/           scratch notes
```

Nothing in this folder is shared. A script that other people need belongs in `scripts/` (tracked); a test belongs in `tests/`.

## 5. Generated output (ignored)

| Path | Produced by | Ignore rule |
|---|---|---|
| `test-results/` | Playwright (traces, failure screenshots) | `/test-results/` |
| `playwright-report/` | Playwright HTML reporter | `/playwright-report/` |
| `blob-report/` | Playwright blob reporter | `/blob-report/` |
| `coverage/` | Vitest coverage (not configured yet) | `/coverage` |
| `.next/`, `*.tsbuildinfo`, `next-env.d.ts` | Next.js build and type generation | existing rules |

ESLint also ignores `blob-report/` and `coverage/` (added alongside `.local-testing/`).

## 6. How to run

```powershell
pnpm test          # Vitest: unit + contract tests
pnpm test:tz       # the zone-sensitive tests in four time zones
pnpm demo build    # needed before E2E
pnpm test:e2e      # Playwright against pnpm demo start on :3100
pnpm typecheck
pnpm lint
```

## 7. Intentionally not tracked

- `.local-testing/` (everything in it)
- generated output in §5
- `.env*` except `.env.example`
- `/.claude/settings.local.json`
- design reference images in `.design-system/references/` (other designers' work)

## 8. Checks done for this change

- `git ls-files` shows no tracked file under any ignored test-output path, so no `git rm --cached` was needed.
- `git check-ignore` confirms `.local-testing/` is ignored.
- `git status --short --ignored` lists only build and test output, `node_modules/`, `.local-testing/` and the reference images as ignored.
