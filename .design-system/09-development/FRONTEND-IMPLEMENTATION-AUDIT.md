# Frontend Implementation Audit

Audit date: 2026-12-11. Branch `feat/f2-public-website`, HEAD `d0c8533` plus the uncommitted F4 work (72 modified, 3 renamed, 95 untracked files). Every row records what the code and tests show on this date. Nothing was rebuilt or implemented for this audit.

**Status labels:**

| Label | Meaning |
|---|---|
| ✅ Complete and verified | Built, covered by tests, and approved by the owner per PROGRESS-TRACKER. |
| 🟨 Partial | Some of the specified screens or states exist. |
| ⬜ Missing | No route or component. |
| 🐞 Defective | Built but wrong. |
| 🎨 Needs visual correction | Works, but no longer matches the latest Figma or spec. |
| 🔧 Needs functional correction | Behaviour differs from the spec or brief. |
| ⛔ Blocked | Missing design information or an owner decision. |

**Evidence kinds:** *implemented-and-tested*, *implemented-not-tested*, *prototype-only* (works only on demo data in the browser), *blocked*, *not implemented*.

**Figma access:** the file `zTX6ZmzmEANsNFMHAuZK7o` was read through the Figma connector, with the structure listed in full for all three pages. A visual screenshot comparison was done only for the frames named in §4. Every other Figma-to-code statement below compares frame **names and inventory** with the code, not pixels.

## 1. Structure

- **Framework:** Next.js 16.5 App Router at the repo root, with `src/` (C-32), Turbopack, `cacheComponents: true`, `partialPrefetching: true`. MDX for the blog. `src/proxy.ts` returns real 404s for unknown blog and program slugs.
- **Route groups:** `(site)` public website · `(auth)` sign-in screens · `(member)/app` Member App · `(admin)/admin` Admin. There is **no `(trainer)` group**.
- **Layers:**
  - `src/services/contracts` (18 contracts)
  - `src/services/mock`, which holds the store, seed, rules, runtime and 9 services, plus a workouts service added in F4.2.2a
  - `src/services/fixtures`
  - `src/features/<feature>/data.ts` for auth, demo, leads, member and workout
  - `src/lib` (permissions matrix, dates, errors)
  - `src/types/domain`
- **UI kit:** 9 shadcn primitives in `src/components/ui`; `Logo`, `ThemeProvider` and `ThemeToggle` in `src/components/shared`.
- **Tokens:** `src/styles/tokens.css` (320 lines) defines the `site`, `member`, `admin` light and `admin` dark surfaces.
- **Tests:** 45 Vitest files (984 tests), 18 Playwright specs (desktop and Pixel 7 projects, axe), a contract journey test and a four-time-zone runner.
- **Docs:** `.design-system/` is the source of truth. PROGRESS-TRACKER is current up to Stage B.

## 2. Architecture

| Area | State | Evidence |
|---|---|---|
| Service contracts, mock store, seed, rules, runtime (F2a–F2e) | ✅ | Implemented and tested: 984 unit tests, time-zone runs, journey contract test. Approved C-50…C-58. |
| Feature data layer over contracts (C-35) | ✅ for the built screens | Lint boundaries enforce it (`website-boundary.test.ts`, contracts and fixtures boundaries). |
| Mock auth and `SessionGate` (client-side role routing) | ✅ prototype-only | F4.1 approved C-61. The browser decides the role, which is acceptable only in Phase 1A (C-77 applies from 1B). |
| Permission matrix `can()` and nav filtering | ✅ | Tested. It hides navigation; server enforcement is a Phase 1B item (C-77). |
| Demo password | 🔧 vs brief | `DEMO_PASSWORD` and `DEMO_ADMIN_LOGIN` are public constants in `src/services/fixtures/demo-password.ts`, by design (C-53 D1, C-60). The brief asks for a password read from a server-only env var, which needs a server check and changes C-53 and C-60. **Owner decision.** |
| Hostnames (`www.`, `app.`, `trainer.`, `admin.`) | ⛔ | The code and spec use paths (`/app`, `/admin`). The spec mentions hostnames only for gym resolution (`<gym>.musclehub.com`). Subdomain routing would need proxy rewrites and a decision. |
| Trainer domain (packages, bookings, credits) | ⛔ | No contracts, types or mock services. Specified in C-66…C-74 and Stage A/B docs, and IMPLEMENTATION-ROADMAP awaits owner approval. |
| Production guard | ✅ | `assertDataSourceAllowed()` fails a production build while demo data is the only source; `siteUrl()` refuses localhost and `*.vercel.app` in production. |

## 3. Screens and routes

### 3.1 Public website (`(site)`)

| Route or screen | Status | Evidence and notes |
|---|---|---|
| `/` home: 11 section components; `GymStats` stays hidden until settings exist | ✅ | Implemented and tested (F3.1–F3.4; axe, no-JS, reduced motion, pixel tests). Content is placeholder (Q-01…Q-04, Q-17). The brief says "approved 9-section homepage", the code follows C-42's order, and no homepage frame exists in Figma. **Confirm the section count.** |
| `/about`, `/facilities`, `/programs`, `/programs/[slug]` ×4, `/trainers` (coming soon) | ✅ (About 🎨) | F3.5a approved. Figma added "Info · About MuscleHub" (desktop and mobile) on 2026-12-09, after the build, so About needs a comparison. |
| `/blog`, `/blog/[slug]`, `/blog/category/[category]`, `sitemap.xml` | ✅ | F3.5b approved; JSON-LD; real 404s. |
| `/privacy`, `/terms` | 🟨 🎨 | Placeholder pages (Q-04). Figma has full legal page designs. |
| `/plans` and the lead forms (F3.5c, F3.5d) | ⬜ | The "Ask at reception" and enquiry links on the home page point to `/plans?plan=…`, which doesn't exist yet. |
| Contact Us (+ message sent), Safety Guidelines | ⬜ | Figma Web · 01. |
| Help Center, FAQs, Report a Problem (+ sent), Feedback (+ sent) | ⬜ | Figma Web · 02. |
| Cookie, Membership, Cancellation & Refund, Acceptable Use policies | ⬜ | Figma Web · 03. Real policy text needs Q-04. |
| Error pages 401, 403, 404, 500, 503, offline, session expired | ⬜ | No `not-found.tsx`, `error.tsx` or `global-error.tsx` anywhere: Next.js's defaults render. Figma Shared · 01 has all 7, desktop and mobile. "Offline" needs a service worker or PWA decision. |
| `robots` | ⬜ | No `robots.ts`. Pages carry `noindex` (kept on purpose until launch). |

### 3.2 Authentication (`(auth)`)

| Screen | Status | Notes |
|---|---|---|
| `/login`, `/forgot-password`, `/auth/reset`, `/auth/accept-invite` | ✅ prototype-only | F4.1 approved. One shared sign-in routes by role. |
| Account inactive, Password updated, Verify email, Email confirmed | ⬜ | Figma Member · 02. |
| Separate Admin sign-in and Trainer sign-in (Trainer · 01: 13 frames, including username choice and pending, suspended or inactive account states) | 🟨 ⛔ | C-66 gives the Trainer Portal its own sign-in. Figma has a distinct admin sign-in. The code has one shared screen. |

### 3.3 Member App (`(member)/app`)

| Screen | Status | Notes |
|---|---|---|
| Shell: 5-tab bottom nav, QR button, drawer | ✅ 🎨 | Implemented and tested (F4.1, F4.2.1). It matches MEMBER-APPLICATION §2 (5 tabs), but every Figma Member frame uses a compact pill (drawer button, current tab label, QR). **Spec/Figma conflict, owner decision.** |
| Home | ✅ 🔧 🎨 | F4.2.1 approved (C-64). Its workout block still says "No plan yet" while the Workout tab shows a plan (§7). Figma Home (revised 2026-12-09) uses a different photo-and-glass layout, with "Today's Suggested Workout" and Start Workout. |
| Workout tab, plan day, exercise detail | 🟨 | F4.2.2b is built and **awaiting owner review**; Start and Resume are disabled until 2c. Implemented, with e2e in `member-workout.spec.ts`. |
| Active workout, log set, rest timer, finish, complete, paused, history | ⬜ | F4.2.2c and later. |
| Member-controlled plans: choose or switch plan, create a custom plan, edit schedule and move days, train on rest days, skip, swap exercises, exercise library, custom workout | ⬜ 🔧 | In Figma Member · 04 (6 plans, weekly scheduler). The brief makes this a requirement. Today's F4.2.2a model covers Member A's one plan; flexible editing needs contract and rule additions. |
| Secure QR pass (20 s refresh, 30 s validity) and all check-in/out states (13 frames) | ⬜ | F9. The QR button is disabled. The rule is in the spec (Stage B), not in the code. |
| Membership card, pause, transfer, upgrade, benefits | ⬜ | Figma Member · 09. |
| Progress (body, insights, strength trends), Attendance | ⬜ | Figma Member · 05 and 11. |
| Streak and milestones, share cards | 🟨 | Home shows the gym streak and consistency. Milestones and sharing (Member · 10) are missing. |
| Profile, Settings, Notifications, Help, Legal | ⬜ | Figma Member · 06. The drawer entries show "Not built yet". |
| States: loading, error, offline, expired, empty, 401, 403, 404, 500, 503, session | 🟨 | `BlockState` and the rebuild notice cover Home and Workout loading and errors. App-level error pages are missing. |
| Personal training (26 frames: trainers, packages, booking, cancellations, recommendations) | ⛔ | Needs the trainer and booking domain (§2). |

### 3.4 Trainer Portal

| Screen group | Status | Notes |
|---|---|---|
| All of Trainer · 00–11 (≈130 frames: sign-in, Home, QR attendance, profile, clients, read-only packages, schedule and availability, bookings, workouts, notifications, tablet and desktop) | ⬜ ⛔ | No route, shell, contracts or mock data. The design is complete in Figma and approved 2026-12-11. Implementation waits for approval of the Stage B roadmap and these brief rules: 12 h cancellation, no-show uses a credit, case-insensitive unique usernames, packages of 1–12 months, the 24 h awaiting-payment rule, no earnings shown. |

### 3.5 Admin (`(admin)/admin`)

| Screen | Status | Notes |
|---|---|---|
| Shell: sidebar with role-filtered nav, top bar, mobile nav, theme toggle | ✅ 🎨 | F4.1 approved. Admin tokens are neutral with a **lime accent**. Figma Admin was restyled on 2026-12-10 to "Minimal Navy & Frosted White", and the brief asks for "Premium Blue Glass" (`#EEF2F8`/`#E4EAF3`, navy, no lime, no gradient buttons). **Theme decision needed**, then a token update. |
| `/admin` Overview | 🟨 | A `ComingSoon` placeholder with no numbers (F8). Figma Admin · 01 has 9 frames for owner and receptionist. |
| `/admin/scanner` | 🟨 | `ComingSoon` (F7). Figma Admin · 05 has 24 frames. |
| Members, Memberships and Plans, Payments (offline), Attendance, Leads, Workouts, Expenses, Reports, Notifications, Staff, Settings, Audit, Trainers and PT | ⬜ | Nav items are present with `built: false`. Mock services exist for members, memberships, plans, payments, attendance, leads and gym; contracts only for expenses, notifications, reports, audit and progress. There is no trainer or PT domain. |
| Admin error pages (403, 404, 500, 503, offline, session expired), camera denied, scanner unavailable | ⬜ | Figma Admin · 14. |
| `/admin/_design`, `/admin/_dev`, `/admin/_dev/outbox` | ✅ | Dev-only; not found in production. |

## 4. Figma-to-code comparison

| Figma frame | Code | Result |
|---|---|---|
| Member · 03 "Home" (`23:519`) | `/app` Home, viewed at 393 × 852 on the dev server as demo Member A | **Different visual language.** Figma: full-bleed athlete photo behind the greeting, glass cards, a "Today's Suggested Workout" card with Start Workout, three metric tiles, a compact pill nav. Code: dark teal surface, top bar with menu, a membership card, "Not checked in yet", a photo band "Today's workout · No plan yet", Consistency, a 5-tab nav. The owner accepted the F4.2.1 visuals on 2026-12-07; this Figma frame was revised afterwards (2026-12-09). **Visual correction needs an owner decision.** |
| Member · 04 "Workouts · Overview" (`24:903`) | `/app/workout` (same session) | The code shows "Today · Day 1 of 2 · Full Body A", See exercises, a disabled Start workout, and the plan "Beginner full body · Assigned by your gym", with days rotating in order. Figma has "My Training Plan" (Change Plan, Edit My Schedule) and a dated weekly schedule (Mon–Sun) the member controls. **Functional and visual gap**: plan choice and scheduling are missing. |
| Member · 04 "Workout details · Push day" (`24:1099`) | `/app/workout/day/[planDayId]` | Same structure: title, muscle groups, exercises, sets and minutes tiles, numbered exercise rows. Figma adds "Customize" (reorder, swap, change sets), which is missing. |
| Member · 12 "Overview · Workouts" (`93:4920`, approved white glass) | `/app/workout` | Different layout: filter chips, a "Day 3 of 4" hero with play button, tiles. Figma itself carries two workout overviews (Member · 04 and · 12). **Ask which is canonical.** |
| Admin · 00 tokens | `tokens.css` admin | Figma navy and frosted white vs code neutral and lime: mismatch. |
| Shared · 01 errors, Web · 01–03 | none | Not built. |
| Architecture page (01–10, 05b) | docs only | Architecture and data diagrams; no code counterpart in Phase 1A. |
| System Design page | n/a | One cover frame ("System Design" heading); no specs. |

Home and the Workout tab were compared by eye at 393 × 852 against the dev server. That wasn't a pixel-diff comparison. Nothing else was compared visually: those screens aren't built, apart from the website pages, which have no Figma frames except About and the legal pages.

## 5. Completed

Public home (11 sections), about, facilities, programs ×5, trainers (coming soon), blog ×3 route types, sitemap, real-404 proxy. F2 data foundation (contracts, store, seed v3, rules, runtime, 9 + 1 mock services, permissions matrix, dev tools, demo badge, import checking). Auth screens ×4 on mock auth. Admin and member shells with role gating. Member Home. Dev and design pages.

## 6. Missing

- **Website:** 13 informational, support and legal pages, `/plans` and the lead forms, 7 error pages, `robots`.
- **Member App:** active workout and logging, flexible plan management, QR pass, membership, progress, attendance, profile and settings, notifications, milestones and sharing, personal training.
- **Trainer Portal:** entirely.
- **Admin:** all 13 modules, Overview, Scanner, error states.
- **Domain:** trainer, package, booking and credit contracts and mock services; flexible plan editing rules.

## 7. Defects

The full automated suite passes (§11). Found by looking at the running app, and from earlier records:

- 🔧 **Home contradicts the Workout tab.** For demo Member A, Home's workout block says "No plan yet · Workout plans aren't in the app yet", while `/app/workout` shows the assigned plan "Beginner full body" with Full Body A today. This is the F4.2.1 empty-state copy; the Home update was planned for F4.2.2d, but the copy is already untrue now that 2b ships the Workout tab. Seen on the dev server, 2026-12-11.
- Home links point to `/plans?plan=…`, a route that doesn't exist yet. It's deliberate (F3.5c pending), but it 404s today.
- No custom 404 or 500 pages, so unknown paths show Next.js's default not-found screen without site chrome.
- PROGRESS-TRACKER records one intermittent failure in the home light-header contrast e2e test (F3.5b; it didn't reproduce in 218 runs).

## 8. Design inconsistencies

1. **Brand spelling: decided 2026-12-11, MuscleHub (C-79).** Renamed in code (including `musclehub:demo:v1:` storage keys and the gym slug), spec and Figma on 2026-12-11. Background: the brief said "musclehub" and `musclehub.com`; the spec says "Mussel Hub", never "Muscle" (README, C-01, CODING-STANDARDS §6). The domain is also unresolved (Q-03; APPLICATION-ARCHITECTURE uses `musselhub.in`).
2. **Admin theme:** the code is neutral and lime; Figma is Minimal Navy & Frosted White; the brief asks for Premium Blue Glass `#EEF2F8`/`#E4EAF3`.
3. **Member navigation:** the spec has 5 tabs; Figma has a compact pill.
4. **Two Workouts overviews in Figma** (Member · 04 vs Member · 12).
5. **Homepage section count:** the brief says 9; C-42 and the code have 11 (10 visible).
6. **Sign-in:** one shared screen in code; separate member, admin and trainer designs in Figma; C-66.

## 9. Functional gaps

- **Workouts:** members switching or creating plans, moving days, training on rest days, skipping and swapping exercises (brief, Figma Member · 04).
- **QR:** the rotating pass (20 s step, valid 30 s) as a mock prototype (brief, Stage B, C-76).
- **Demo accounts:** the brief's `sarah@…` and `bharat@…` with server-only env passwords, versus C-53 and C-60's public demo password and browser-only mock auth.
- **Trainer rules:** 12 h cancellation, no-show credit (C-71), usernames (C-69), packages of 1–12 months, the 24 h deactivated-package rule (C-73), no earnings shown (C-72).
- **Admin:** offline payments only (cash, UPI, bank transfer). The contracts exist (`payments.ts`), but there's no UI.
- **Hostname routing** (§2).

## 10. Accessibility

Built screens are axe-tested: WCAG 2.0, 2.1 and 2.2 A and AA, light and dark, desktop and mobile, in `site-a11y`, `demo-devtools`, `app-shells` and the member specs. Keyboard and focus checks are recorded in PROGRESS-TRACKER (F2e.3, F3, F4.1). The known axe limitation with fixed elements is documented in ACCESSIBILITY § Testing. Gaps: no error pages, so their accessibility is untested, and none of the missing screens are covered. The nav "Not built yet" items are disabled spans with screen-reader text, never dead links.

## 11. Performance

The budget is 160 KB gzip for home first-load JS (C-41), and 180 KB for `/app` initial (C-63). There is no automated budget check in the repo: it's measured by hand from build output. The figures below come from a script that sums the gzip size of the module scripts referenced by the prerendered HTML.

| Page | Baseline (Next 16.5.0) | After upgrade (Next 16.5.1) |
|---|---|---|
| `/` | 154,211 B (150.6 KB) | 154,210 B ✅ (budget 160 KB) |
| `/app` | 173,905 B (169.8 KB) | 173,986 B ✅ (budget 180 KB) |
| `/login` | 213,861 B | 214,376 B |
| `/admin` | 200,209 B | 201,328 B |
| `/about`, `/blog` | 151,832 B | 151,832 B |

**Test status (2026-12-11, after the upgrade):** typecheck, lint, 984 unit tests, 601 × 4 time-zone tests, build and E2E (269 passed, 5 skipped) all pass.

Risk: `/login` and `/admin` have no budget of their own. Recommendation: add an automated budget check to CI before F5.

## 12. Recommended order

0. **Owner decisions** (§8 and the report): ~~brand~~ (decided and renamed, C-79), admin theme, member navigation, canonical Workouts overview, demo-account model, hostnames, Stage B roadmap approval.
1. **Finish current work:** review F4.2.2b, then F4.2.2c (active workout), including the flexible-plan rules the brief requires. Commit the F4 work once approved.
2. **Website completion:** error pages (shared 401…session expired), then F3.5c `/plans` and lead forms, then informational, support and legal pages (legal text waits on Q-04). Keep the 160 KB home budget.
3. **Member App remainder:** QR pass prototype (20 s / 30 s), membership, attendance, progress, profile and settings, notifications, milestones.
4. **Admin:** theme tokens first, then F5 members and memberships → F6 payments (offline) → F7 scanner and attendance → F8 overview and reports → F10 leads, expenses, notifications, settings, audit, staff.
5. **Trainer Portal and PT** (after the domain contracts): sign-in and account states, Home, QR, clients, packages, schedule, bookings with credit rules, workouts. Then the member personal-training screens and the admin Trainers & PT module.
6. **F11 frontend review**, then the cross-application quality audit and the Supabase handover docs.
