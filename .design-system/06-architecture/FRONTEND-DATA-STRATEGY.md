# Frontend Data Strategy (current phase)

> **Status:** applies to **Phase 1A, frontend build** [C-31]. Supabase is the confirmed future backend [C-15], but it is **not** installed, configured or connected in this phase. Demo data lives in the browser's `localStorage` [C-35]. This document defines how the UI gets data until the Backend Integration phase (Phase 1B), and how that swap happens without rewriting UI components [C-37].

## 1. Principles

1. **UI components never know where data comes from.** Presentational and form components receive data through props and call typed commands. Data access is concentrated in one thin layer per feature (`src/features/<feature>/data.ts`) on top of typed service interfaces (`src/services/contracts/`).
2. **One mock implementation now, one Supabase implementation later.** The interfaces are shaped after the future RPC contract ([API-ARCHITECTURE](API-ARCHITECTURE.md)): same inputs, outputs and `MH:` error codes. In Phase 1B only the feature data layer's internals and the service implementation change.
3. **Demo data is labelled as demo data.** Mock data, mock auth, mock permissions and mock rules are **not production functionality**. They exist to build, test and review the UI:
   - A persistent "Demo data" badge shows whenever the mock data source is active.
   - The demo data has its own storage namespace.
   - Fixtures are visibly fictional.
   - Production builds refuse the mock data source (§8).
4. **No backend required to run.** `pnpm install && pnpm dev` works with no network services, no database, no environment variables and no sign-in barrier for local development [C-36].
5. **No Supabase packages, clients, migrations or environment variables** in this phase [C-31].
6. **Server memory is not a persistence mechanism** [C-35]. Interactive demo state persists only in the browser.

## 2. Two kinds of demo data

| Kind | Examples | Where it comes from | Rendering |
|---|---|---|---|
| **Static seed content** (read-only) | Gym name/hours (placeholders), public plans, programs, amenities, starter exercise catalogue, achievements catalogue | Deterministic modules in `src/services/fixtures/` and `src/content/`, imported at build time | Server Components / SSG, so the website keeps full SEO and no-JS rendering |
| **Interactive demo state** (read-write) | Members, memberships, payments, attendance sessions, workouts, metrics, leads, expenses, notifications, audit entries, demo session | Seeded from `src/services/fixtures/` on first visit, then stored in `localStorage` | Client components, after mount (§5) |

The public website needs only static seed content, apart from its forms. Member app and admin screens use interactive demo state.

**Plans are the case where both kinds meet [C-49, C-50].** They are kept apart on purpose:

| | Public website | Admin and member app |
|---|---|---|
| Contract | `PublicSiteService.publicPlans(gymSlug)`, `gymProfile(gymSlug)` (`src/services/contracts/public-site.ts`) | `PlansService` (`src/services/contracts/plans.ts`) |
| Phase 1A source | Deterministic fixtures in `src/services/fixtures/`, read in Server Components at build time | Browser demo state in `localStorage`, seeded from the same fixtures |
| Phase 1B source | `public_plans` RPC, cached with ISR | `membership_plans` through RPCs |
| Rendering | Server-rendered; no client JavaScript just to show plans; no `localStorage` during render; no hydration mismatch | Client components after mount (§5) |

A plan edited in the browser demo is therefore **never** shown on the public website: the website always shows the fixtures (Phase 1A) or the database (Phase 1B). Server-safe services never import the browser store.

## 3. Layering

```
UI components (src/components, src/app/**/_components, src/features/*/components)
   │  props in, commands out. Never import services or storage
   ▼
Feature data layer: src/features/<feature>/data.ts
   │  read hooks:  useMembers(query) → { status, data, error, refetch }
   │  commands:    recordPayment(input) → Promise<ActionResult<Payment>>
   ▼
Service contracts: src/services/contracts/*.ts      (kept permanently)
   │
   ├── src/services/mock/       Phase 1A runtime (browser): localStorage store, mock rules, mock auth
   └── src/services/supabase/   Phase 1B (server): does not exist yet
Seed data: src/services/fixtures/                   (kept permanently: dev, tests, staging seed source)
```

```ts
// src/services/contracts/attendance.ts (illustrative)
export interface AttendanceService {
  scan(gymId: GymId, token: string, deviceId?: string): Promise<ScanOutcome>;
  checkIn(gymId: GymId, memberId: MemberId, overrideReason?: string): Promise<ScanOutcome>;
  checkOut(gymId: GymId, sessionId: SessionId, source: "scanner_staff" | "manual_staff"): Promise<AttendanceSession>;
  correct(gymId: GymId, payload: AttendanceCorrection, reason: string): Promise<AttendanceSession>;
  listSessions(gymId: GymId, filter: SessionFilter, page: PageRequest): Promise<Page<AttendanceSession>>;
  subscribeLive(gymId: GymId, onChange: (e: LiveAttendanceEvent) => void): Unsubscribe;
}
```

| Contract | Mirrors (future) |
|---|---|
| `AuthService` | Supabase Auth (session, sign-in, sign-out, invite acceptance, reset) |
| `PermissionsService` | `my_permissions()` / role matrix |
| `GymService` | gyms, settings, hours, overrides |
| `MembersService` | `create_member`, `update_member`, `search_members`, QR functions |
| `MembershipsService` | `preview/sell/renew/freeze/extend/cancel_membership`, `member_validity` |
| `PaymentsService` | `record_payment/refund/reverse/waive`, `member_payments`, `get_receipt` |
| `AttendanceService` | `attendance_*` functions, live subscription |
| `WorkoutsService` | library, templates, plans, sessions, `log_sets`, PRs, plus `workout(id)` and `currentWorkout(member)` reads [C-65]. Phase 1A demo: the member-facing part only (exercise, templates, active plan, start, log, finish, abandon, history) |
| `ProgressService` | body metrics, streaks, achievements |
| `LeadsService` | `submit_lead`, pipeline |
| `ExpensesService`, `NotificationsService`, `ReportsService`, `AuditService` | matching functions |

**Domain types** are hand-written from [DATABASE-SCHEMA](DATABASE-SCHEMA.md), one file per area with no barrel file (`src/types/domain/<area>.ts`: gym, identity, members, memberships, payments, attendance, workouts, progress, leads, expenses, communications, audit, reports), on primitives in `src/types/primitives.ts` (branded IDs, `Paise`, `IsoDate`, `IsoInstant`, `QrToken`) and enums in `src/types/enums.ts` [C-50]:
- camelCase fields;
- ISO strings for dates and instants;
- money as integer **paise**, never floats.

In Phase 1B, generated database types are mapped to domain types inside `src/services/supabase/` adapters, so UI code never sees database row types.

**Errors:** services return `ServiceError` with the same `MH:<CODE>` codes documented in the feature docs. `src/lib/errors.ts` maps codes to messages identically in both phases. Each catalogue entry records where Phase 1B **enforces** it (`enforcedBy`: database, auth or server), and each error instance records who **raised** it (`origin`: `mock` or `backend`). A `mock` error is UI emulation only and is never presented as a security control or a financial record [C-50].

**Validation:** each command's Zod schema lives in its contract file and is reused by the form, the feature data layer, the demo service and the Phase 1B server action. Schemas are idempotent (parsing a parsed value returns it unchanged) and use integer paise; forms convert typed rupees with `parseRupees` (`src/lib/money.ts`). Rules that depend on today's date are added by small helpers that take `today` (e.g. `paidOnNotInFuture`, `startWithin90Days`) [C-50].

**Boundary:** contracts and domain types import only Zod and each other: no React, Next.js, browser storage, fixtures or mock code (ESLint rule plus `tests/unit/contracts/boundary.test.ts`).

## 4. Browser storage design (`localStorage`) [C-35]

| Concern | Rule |
|---|---|
| Namespace | One key prefix: `musclehub:demo:v<schemaVersion>:` (e.g. `…:data`, `…:session`, `…:clock`, `…:outbox`). Nothing else in the app writes to `localStorage` under this prefix, and production code (Phase 1B) never reads it. |
| Envelope | `{ kind: "musclehub-demo", schemaVersion, seedVersion, createdAt, revision, data }`. `revision` increases on every write so other tabs can tell newer data apart [C-51]. The `kind` field makes demo data self-identifying if it's ever exported. |
| Seeding | On first read, if the key is absent or `schemaVersion`/`seedVersion` differ from the code, the store is regenerated from `src/services/fixtures/`. A short "Demo data was reset to a new version" toast explains this. |
| Determinism | The fixture generator uses a seeded PRNG and dates relative to a "demo today" (gym-local, Asia/Kolkata), so the same seed always gives the same data and stable screenshots. Tests pin "demo today". |
| Fictional data | Fictional names, phone numbers in a reserved fake pattern (`+91 90000 0xxxx`), `@example.com` emails, QR tokens in the real format (`mh1_` + 43 base64url chars). Real personal data must never be entered (badge and login page say so). |
| Size | Keep under ~1 MB (about 40 members, 3 months of history); `localStorage` limits are about 5 MB per origin. No images in storage: uploads become session-only object URLs, and stored media uses `public/placeholders/`. |
| Writes | Each command reads the envelope, applies mock rules, writes the whole envelope back, then notifies subscribers. Commands use the idempotency keys of the real contract, so double submits behave as in production. The revision never goes backwards: writes, reset, import and reseed all take one more than the highest revision saved or seen in the tab. If the saved data has disappeared or become unreadable since the tab loaded it, the write saves nothing and fails with `UNAVAILABLE`, and the tab reloads with a notice; it never writes onto a silently reseeded copy [C-57]. |
| Simultaneous writes | **Accepted limitation [C-57 E8]:** `localStorage` has no locking between tabs, so two tabs saving at almost the same moment can occasionally lose one of the two updates. No concurrency safety is claimed in Phase 1A, and no Web Locks are used. Guaranteed: no corruption. Every save is one whole copy that passes every import check (records, integrity, business rules), tested by forcing the race (`tests/unit/demo/concurrent-writes.test.ts`; in real browser tabs: `tests/e2e/demo-tabs.spec.ts`). Phase 1B database transactions remove the limitation. |
| Unavailable storage | If `localStorage` throws (private mode, quota, disabled), the store falls back to an in-memory copy for that tab only and shows "Demo data won't be saved in this browser". |
| Cross-tab updates | `storage` events plus `BroadcastChannel("musclehub-demo")` notify other tabs. This powers `subscribeLive`, so a scanner tab and a member-app tab update each other. |
| Per-browser scope | Each browser has its own demo data. Reviewers on a preview deployment don't share state. "Export demo data" / "Import demo data" (JSON) in the dev tools lets one reviewer hand a scenario to another [Proposed]. |
| Reset | "Reset demo data" in the dev tools and the badge menu reseeds the data, clears the outbox and signs every tab out; the demo clock setting is kept [C-57 E2]. Other tabs show that the data was replaced. |
| Import checks | An import is checked in full before anything is saved: size ≤ 2 MB, JSON, exact schema and seed version (no migrations in Phase 1A), strict record schemas, integrity (unique ids and codes, references, gym, counters) and the business-rule invariants. A refused file changes nothing; an accepted one is saved in one write, then the outbox is cleared and every tab signed out. Nothing is repaired. Saved data is checked against the record schemas on every load; unreadable data reseeds with a notice and stays downloadable for that tab [C-57 E3, E4]. |

## 5. Hydration safety in Next.js [C-35]

`localStorage` doesn't exist during server rendering, so:

1. **No storage access during render on the server or in the first client render.** The mock store is read only after mount, through `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`, where `getServerSnapshot` returns a stable "not loaded" value. Server HTML and the first client render are therefore identical.
2. **Mock-backed screens render a skeleton first**, then data. These are the same loading states the real backend needs, so they're production code, not throwaway.
3. **Mock-backed data hooks live in client modules only** (`"use client"`). The storage module guards `typeof window` and throws a clear error if **used** on the server. Importing it is allowed, because client components are also rendered on the server; nothing reads storage until after mount [C-51].
4. **No `suppressHydrationWarning`** to hide data mismatches. It's allowed only where `next-themes` documents it on `<html>`.
5. **Dates:** the "demo today" and mock clock are resolved on the client after mount, so no server-vs-client date mismatch appears in markup.
6. **Theme** (admin light/dark) uses `next-themes`, which already handles the pre-hydration class without flashing.
7. **Verification:** Playwright fails any route that logs a React hydration error (AC-FDS-07).
8. **The demo runtime loads on demand [C-63].** The auth and member data layers never import `@/services/mock` statically. They call `loadMockRuntime()` (`src/services/mock/load.ts`), which fetches the runtime with one `import()` the first time any data is needed and returns the same services and stores to every caller. Hooks stay "loading" (an accessible `role="status"` skeleton or gate message) until it arrives, then subscribe and refresh, so cross-tab sync and the demo clock work as before. If the download fails, the session gate and the login form show an alert with "Try again"; data blocks show their own "Try again". Retrying goes through the same loader, so there is never a second runtime; nothing retries on its own, and the session check resumes when any caller's retry succeeds. The drawer and the demo menu, also loaded on first use, handle a failed download the same way (`src/lib/use-on-demand.ts`). The demo badge's menu and dev tools (`src/features/demo/data.ts`) load the same runtime when opened. The website's enquiry form already worked this way (§6, C-57 E7). Phase 1B creates the Supabase client at the same seam.

## 6. Mock implementation details

| Concern | Mock approach |
|---|---|
| Business rules | A **minimal** TypeScript emulation in `src/services/mock/rules/`, covering what the UI must display: month-end date calculation [A-01], membership status, balances, duplicate-scan window, already-inside, one credit per day, auto-checkout simulation, streaks. Each file starts with the banner `MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).` |
| Rule fidelity | Mock rules are tested against the **same example tables** as the future database (e.g., the A-01 date table), so the UI matches the spec. |
| Auth | `MockAuthService`: the real login, forgot-password, reset and accept-invite screens call it. Demo personas are Owner, Receptionist, Member A and Member B, documented in `src/services/fixtures/README.md`. The demo session is stored under `…:session`. A persona switcher sits in the badge menu. **No real security.** |
| Route gating | In Phase 1A, gating is client-side: each surface layout wraps content in a `SessionGate` that reads the demo session after mount and redirects with `?next=`. `src/proxy.ts` does no auth work in Phase 1A because it can't read `localStorage`. In Phase 1B gating moves to `src/proxy.ts` with the Supabase session, and `SessionGate` stays as a client-side guard for UX. |
| Permissions | `can(perm)` evaluates the role matrix from [AUTHORIZATION-AND-PERMISSIONS](AUTHORIZATION-AND-PERMISSIONS.md) (`src/lib/permissions/matrix.ts`). In Phase 1B the same matrix seeds `role_permissions`, and the database enforces it. In Phase 1A, checks are UX-only and stated as such. |
| Latency and failure | Mock services add configurable latency (none, normal 150–400 ms jitter by default, slow 2–3 s). Error injection (`?mockError=MH:FORBIDDEN`, also `?mockOffline=1` and `?mockLatency=slow`) and offline simulation exercise loading, error and empty states. These settings are per tab and in memory; the address-bar options are read when the tab's demo services start; unknown values are ignored and listed [C-57 E6]. |
| Realtime | `subscribeLive` uses cross-tab events (§4). Phase 1B replaces it with Supabase Realtime behind the same interface. |
| Background jobs | Not running. Dev-only controls: "Run auto-checkout now" (F2e), "Run reminders now" (with reminders, later), "Set mock clock" (stored under `…:clock`, shared by every tab through the `storage` event; steps and "after closing" in F2e). |
| Email | Not sent. Outbox entries (invites, receipts, reminders, resets) are stored under `…:outbox` and shown on a dev-only page (`/admin/_dev/outbox`). Their links are shown with a copy button and become followable once F4 builds the screens they open [C-57 E11]. |
| Public forms (website) | Enquiry and free-trial forms are fully built (validation, honeypot, success and error states). In Phase 1A they submit to `LeadsService` (mock), which stores the lead in demo data so it appears in the admin leads pipeline. The success message says: **"Demo only: this enquiry was saved in your browser and was not sent to the gym."** They are never presented as production-ready [C-34]. The forms call `submitWebsiteEnquiry()` (`src/features/leads/data.ts`, the success text is `DEMO_ENQUIRY_NOTICE`), which loads the demo leads service with `import()` only on submit, so no public page loads mock code up front [C-57 E7]. |
| Exports | Real CSV generation from demo data. The CSV writer is production code; only the data is mock. |

## 7. Production code vs mock

| Production code (kept) | Mock runtime (excluded from production builds after Phase 1B [C-37]) |
|---|---|
| All UI: pages, components, layouts, loading states, design tokens, motion | `src/services/mock/**`: localStorage store, mock rules, mock auth, mock permissions bridge |
| Feature data layer signatures (`src/features/*/data.ts`) | Dev-only pages and controls (`/admin/_dev/*`, persona switcher, mock clock, reset, export/import) |
| Service contracts, domain types, Zod schemas, error map | Demo notices on forms, the "Demo data" badge |
| `src/services/fixtures/` (deterministic seed data, reused by tests and as the staging seed source) | |
| Formatting, CSV writer, QR rendering and scanner parsing, permission matrix | |

## 8. Guardrails

- **Production build guard (now):** `next.config.ts` fails the build when `VERCEL_ENV === "production"` (or a `production` deploy target) and the data source is mock. Phase 1A has no other data source, so no production deployment is possible [C-34]. Since C-107 any other production-mode build or `next start` also fails unless `DEMO_DATA=allow` is set. `pnpm demo …` sets it from `.env.demo` for local use, browser tests and CI. It never overrides the `VERCEL_ENV` rule.
- **Bundle exclusion (Phase 1B) [C-37]:**
  - Production builds resolve the services entry to the Supabase implementation only.
  - The mock runtime is reachable only through `src/services/mock/index.ts`, which carries the marker `MH_MOCK_RUNTIME`.
  - A CI step scans `.next/` production output for that marker and fails if found.
  - The mock modules also throw at import if `process.env.NODE_ENV === "production"` and the data source isn't explicitly `mock`.
- **No mock auth or permissions in production:** the same guard covers `MockAuthService` and the demo `SessionGate` persona logic. Production authentication comes only from Supabase Auth.
- **Import boundaries (lint):** UI components may not import `@/services/**`. Only `src/features/*/data.ts`, the composition files in `src/services/`, and tests may import service implementations.
- **No Supabase (Phase 1A):** lint forbids `@supabase/*` imports, and CI fails if one appears in `package.json`.
- **Previews:** preview deployments are private or password-protected [C-36] and also carry `noindex`. Local development has no auth barrier.

## 9. Phase 1B swap procedure

Per service, in dependency order (Gym → Auth/Permissions → Members → Memberships → Payments → Attendance → Workouts/Progress → Leads/Expenses/Notifications → Reports/Audit):
1. Implement the database part per [DATABASE-SCHEMA](DATABASE-SCHEMA.md) with pgTAP tests.
2. Implement `src/services/supabase/<service>.ts` against the same contract; adapters map rows to domain types.
3. Run the **same contract test suite** (`tests/contracts/*.contract.test.ts`) against both implementations. They must agree on the example tables.
4. Re-point the feature data layer:
   - commands call Server Actions that call the Supabase service;
   - read hooks call Server Actions or accept `initialData` from a Server Component that prefetches.

   Hook and command **signatures don't change**, so UI components need no rewrite.
5. Move route gating to `src/proxy.ts`. Exclude the mock runtime from production (§8). Keep contracts and fixtures.

Full steps: [IMPLEMENTATION-PLAN](../09-development/IMPLEMENTATION-PLAN.md).

## 10. Acceptance criteria (Phase 1A)

- [ ] AC-FDS-01: A fresh clone runs with `pnpm install && pnpm dev` with no environment variables, network services or sign-in barrier.
- [ ] AC-FDS-02: No `@supabase/*` dependency exists in `package.json`; lint fails if one is imported.
- [ ] AC-FDS-03: Every page using demo data shows the "Demo data" badge.
- [ ] AC-FDS-04: A production-environment build with the mock data source fails with a clear message. So does any production-mode build or server without `DEMO_DATA=allow` [C-107].
- [ ] AC-FDS-05: Mock rules pass the example tables for membership dates, attendance credits and duplicate scans.
- [ ] AC-FDS-06: UI components import no service implementation or storage module (import-boundary lint passes).
- [ ] AC-FDS-07: No route logs a React hydration error (Playwright, all surfaces, cold storage and seeded storage).
- [ ] AC-FDS-08: Demo data persists across reloads. "Reset demo data" restores the seed. A schema or seed version bump reseeds with a notice. Unavailable storage falls back to tab memory with a notice.
- [ ] AC-FDS-09: Every interactive demo feature delivered in a milestone works end-to-end on demo data in Playwright (each milestone lists its journeys).
- [ ] AC-FDS-10: Enquiry and free-trial forms show the demo-only notice, and nothing leaves the browser.
