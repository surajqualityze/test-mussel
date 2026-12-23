# Owner and Admin implementation inventory

## Current state (2026-12-23, takeover)

This section replaces every earlier status and QA note below; those are kept as history. The work was committed as `1751695`, merged with the Trainer Portal (`846428e`) and is on `main` since `d2363ea`. Updated on `production-readiness` the same day: the owner now reads a trainer’s profile, PT hours, time off and correction requests. No frame changed class. Module view and priorities: [PRODUCTION-READINESS §3](PRODUCTION-READINESS.md).

Frames: **213 complete, 60 partial, 0 missing, 10 blocked** (283). This replaces the earlier count of 268 built, which was too generous: it accepted a screen when its route existed, even if a designed element was left out.

- **Complete**: every element of the frame that has data or an approved rule behind it exists and works. It isn't a pixel-perfect claim; see *Verification*.
- **Partial**: the screen works, and the last column names what is absent and why.
- **Missing**: could be built today and isn't. None are left.
- **Blocked**: can't be built until a decision, a data model, camera scanning or bookings shared between the apps.

How it was classified: the wording of all 283 frames was exported from Figma and compared with the code, and the 1,127 unmatched labels were reviewed as sample data, different wording or an absent element. Labels containing demo people's names were skipped. This finds missing content, not visual differences.

| Section | Complete | Partial | Blocked |
|---|---|---|---|
| 01 Overview | 7 | 2 | 0 |
| 02 Members | 55 | 7 | 2 |
| 03 Memberships | 54 | 9 | 2 |
| 04 Payments (offline only) | 14 | 0 | 0 |
| 05 Attendance & QR scanner | 8 | 12 | 3 |
| 06 Leads | 10 | 0 | 0 |
| 07 Workout management | 3 | 5 | 0 |
| 08 Reports & Analytics | 8 | 0 | 0 |
| 09 Staff management | 3 | 5 | 0 |
| 10 Gym settings | 7 | 4 | 0 |
| 11 Notifications | 7 | 0 | 0 |
| 12 Audit history | 8 | 0 | 0 |
| 13 Expenses | 10 | 0 | 0 |
| 14 Responsive, States & Prototype | 9 | 0 | 2 |
| 15 Trainers & personal training | 10 | 16 | 1 |

What the 70 partial and blocked frames wait for:

| Reason | Partial | Blocked |
|---|---|---|
| No data model (sign-in times, plan tiers and versions, benefit ledger, several workouts per plan, desk staff shifts, logo, image upload) | 23 | 5 |
| Trainer data that Admin can’t use yet: shared bookings, approval of trainer requests, checking of documents | 14 | 1 |
| Product decision (joining fee, GSTIN, streak thresholds, PT rules, Buddy sharing, risk signals) | 13 | 2 |
| Camera scanning, not in Phase 1A | 10 | 2 |

### Conflicts and how they were resolved

| Topic | Figma or plan | Built | Reason |
|---|---|---|---|
| Trainer invitation page | [Integration plan](ADMIN-TRAINER-INTEGRATION-PLAN.md) §6 moves it; TRAINER-INVITATION-PLAN hosts it at `/trainer/invite` | **Merged 2026-12-23:** `/trainer/invite`. `/admin/trainer-invite` redirects there | Done as planned |
| Set-up steps | Step 1 username, step 2 profile, then approval | **Merged 2026-12-23:** as planned. The owner can't approve before the profile is in | The profile is stored in `user.trainer`; username and status in the coaching record |
| `TrainerHome.tsx` on `main` | Portal replaces it | **Merged 2026-12-23:** the portal's version | — |
| Trainer identity | One record | Coaching record, `users` and `staff` share one id | No second trainer record. An invited trainer has no user until acceptance |
| Password reset | Must replace saved credentials | It replaces a password the person chose and ends other sessions. Seeded demo accounts keep the shared password | C-53 D2 stays for seeded accounts. A temporary member password is still replaced at first sign-in |
| Registered photo at the desk | Always shown | The member's uploaded photo, or "No registered photo: ask for photo ID" | Seeded members have no photo |
| Reversing a payment | Asks whether money was refunded | Tells the owner to record a refund separately | A refund is its own ledger entry |
| Accepting on the owner's browser | — | Signs the owner out | One session per browser in the demo |
| Active member | Table shows "Active" | Active, grace and frozen count | BUSINESS-ANALYTICS §5 |
| Total members | — | Excludes deactivated accounts | Same source as the directory |
| Retention, renewal reasons | Illustrative values | Cohorts at 1, 3, 6, 12 months; recorded cancellation reasons | Only recorded data |
| PT bookings today, bookings tab | Shown | Omitted | No booking model on `main` |
| Workout plans | Several workouts, weekly frequency, usage | One workout per plan | Data model |
| Plan tiers, joining fee, plan versions, allowances, group classes | Shown | Omitted | No data model or approved rule |
| Staff phone, on-duty, sessions, two-step sign-in, trusted devices | Shown | Omitted | No data model |
| Reconciliation | Match and mismatch | One "Mark checked" action | Contract holds one state |
| Exercise pictures | Photos | Placeholder where the record has none | No substitute images (C-81) |

### Verification

These are the results on branch `admin` (`1751695`). For the merged code see the [integration plan](ADMIN-TRAINER-INTEGRATION-PLAN.md) §11.

Complete runs on the final code, 2026-12-23:

| Check | Result |
|---|---|
| Types, lint, production build | Pass |
| Unit tests | 1,046 passed (60 files) |
| Browser tests, desktop and mobile | **379 passed, 7 skipped, 0 failed**. The skips are desktop-only or phone-only cases on the other device |
| Sizes 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px, light | 280 owner and 136 receptionist views: no sideways scrolling, console errors or endless loading. Run before the last three small edits (registered photo, account button, Member labels) |
| Accessibility scan (WCAG 2.2 A and AA) | 26 owner routes in light and dark, 8 receptionist routes in light: no violations |
| Initial script size | Largest: `/admin/staff` 249.3 KB of 250 |

Earlier failures, explained:
- **Member Home timeout.** One test opened 12 screen sizes under a single time limit, so a busy computer could exceed it. It is now one test per size, with the same checks.
- **Ambiguous selector in `app-shells.spec.ts`.** Passes in every complete run since it was fixed.
- **Account button.** Its accessible name didn't contain its visible text. An earlier note called this fixed when it wasn't: the project's scan left out the WCAG 2.1 A rules, so no test showed it. Now fixed, and the scan includes them.
- **Member Home profile link and streak button.** The wider scan found the same fault there. The previous complete run failed 26 tests for this reason. Only the accessible names changed.

Not checked:
- No pixel comparison with Figma. 44 frames were rendered and compared by eye; the rest were compared by wording and structure.
- The dark theme at every size. Dark was only scanned for accessibility.
- Real phones, Safari and Firefox.
- `/app` loads 181.2 KB against its 180 KB budget. It was the same before this work (the trainer worktree measures the same), so it is separate Member work.

---

_Everything below this line keeps frame ids and history. Section notes older than 2026-12-23 are superseded._

[Product Screens](https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o/code-structure?node-id=16-63) · 292 direct frames in section 16:63. Excluding seven foundation boards, the scanner header and prototype notes leaves 283 candidate screen and state frames. This includes responsive, legacy and dark variants. The count does not establish approval. Nested shell components are tracked separately.

## Navigation

- **Needs refinement** · Sidebar 241:10955 and phone overlay 230:11750. AdminShell, AdminNavList and AdminMobileNav on /admin, /admin/members and /admin/scanner. Owner and receptionist navigation, group disclosure, rail toggle and phone focus return. Below 768 px the menu opens in a dialog. At 768–1279 px it starts collapsed, then expands from 1280 px. The M mark doubles as the rail toggle. Navigation tests in tests/e2e/app-shells.spec.ts cover 360×800, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900 and 1920×1080. Compared the desktop sidebar and phone menu with Figma. Coarse pointers use larger targets and the desk footer is absent. The current navigation links to working routes.
- **Needs refinement** · Top bar 241:11005. AdminTopBar has title, theme and account controls. Desktop breadcrumbs and a shortcut to directory search are wired. Ctrl/Cmd+K opens directory search and the desktop bell opens owner notifications. The compact theme control and full account actions remain open.
- **Blocked** · Announcements and the command palette have no approved frames (FQ-13). Plan management belongs under Memberships in the visual navigation. Existing /admin/plans and /admin/announcements permission rules remain. Reports stays visible for reception under C-59 despite its omission in the Figma desk sidebar. Reception has a separate member lookup for payments without owner ledger access.
- Use the section numbers below as the checklist for all 15 Admin sections. Finish shell actions and role gating before marking any module complete. Check the business rules in ADMIN-DASHBOARD and the permissions matrix before wiring each service. No dark variant is implied by a light frame.

For **Not implemented**, no working route, component, role, interaction, viewport verification or QA evidence exists for that frame. The size column records the design target only. The overview and scanner now use the local demo services.

## Members QA

The /admin/members route uses Directory, Status, Avatar and QuickView. The admin-members feature calls MembersService.directory and detail. Directory excludes anonymised and test records. Reception has no bulk balance flag. Staff notes come from the permission-checked detail response. Directory filters are local to the current tab. Search covers names, phones, email and codes. The demo clock supplies the expiry window.

The owner and desk tests in app-shells.spec.ts cover login, navigation, search by code, no results, quick view, Escape, status selection, pagination, filter reset and balance visibility on desktop and mobile. Both roles have overflow checks and screenshots at all eight sizes listed above. The service test in gym-plans-members.test.ts checks the response fields. The initial desktop and phone screenshot comparison found missing registration and export actions, secondary filters and KPI context, different pagination controls and mobile filter placement. No screen has passed full visual acceptance. Account creation needs the C-91 credential workflow. The existing service still implements the earlier phone-required contract. Do not wire it directly to the new form.

## Verification record

- Production build, typecheck and lint passed. Vitest passed 1,015 tests with three workers and a 30-second test timeout after the initial concurrent run timed out in website-boundary.
- The app-shell Playwright suite passed 56 tests. The expanded Admin rerun passed 18. Both runs skipped the desktop rail on mobile and the phone focus trap on desktop. Evidence is generated under test-results/admin-qa by running `pnpm test:e2e app-shells.spec.ts --grep "admin shell" --output test-results/admin-qa` against the production build.
- Final production checks covered app-shells, member-home and member-account. 71 passed, two device-only skips and three timeouts. Both projects passed the routing and Home accessibility rerun with one worker and a 120-second base timeout. The 390 px owner and 1440 px desk captures confirm the demo menu now stays in the heading instead of covering rows. Further Member journeys, scanner, credentials, membership mutations and other Admin workflows have no acceptance result here.

## 00 Foundations &amp; Components

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 73:5070 | Admin tokens · Light | 1100×579 | Reference only | — |
| 73:5169 | Admin tokens · Dark | 1100×579 | Reference only | — |
| 73:5268 | Admin type scale | 1100×480 | Reference only | — |
| 237:10264 | Admin · Icons | 1100×569 | Reference only | — |
| 239:10258 | Admin · Components (light) | 2200×4553 | Reference only | — |
| 271:33277 | Admin · Components (dark) | 1400×1951 | Reference only | — |
| 288:38141 | Admin design system · Minimal Navy &amp; Frosted White | 2200×2881 | Reference only | — |

## 01 Overview

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 224:10056 | Overview · Owner · Desktop | 1440×2720 | Partial | /admin · trainer data · “PT bookings today” needs portal bookings |
| 226:10855 | Overview · Receptionist · Desktop | 1440×2469 | Complete | /admin |
| 226:11639 | Overview · Owner · Desktop · Dark | 1440×2422 | Partial | /admin · trainer data · “PT bookings today” needs portal bookings |
| 228:10123 | Overview · Owner · Loading | 1440×2277 | Complete | /admin |
| 228:10987 | Overview · Owner · New gym (no data yet) | 1440×2443 | Complete | /admin |
| 228:11811 | Overview · Owner · Widget failed to load | 1440×2422 | Complete | /admin |
| 230:10204 | Overview · Owner · Tablet 768 | 768×3825 | Complete | /admin |
| 230:10976 | Overview · Owner · Phone | 390×4303 | Complete | /admin |
| 230:11750 | Overlay · Admin phone menu | 390×844 | Complete | /admin |

## 02 Members

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 71:4710 | Member · Entitlements &amp; usage | 1440×1044 | Blocked | data model · no benefit-allowance ledger |
| 71:4954 | Member · Record usage | 1440×1044 | Blocked | data model · no benefit-allowance ledger |
| 245:11990 | Members · Directory | 1440×1328 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 245:12635 | Members · Directory · Expiring soon | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 245:13152 | Members · Directory · No results | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 245:13480 | Drawer · Member quick view | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 246:13053 | Member · Profile · Overview | 1440×1156 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 246:13467 | Member · Profile · Membership | 1440×1041 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 246:13848 | Member · Profile · Payments | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:13827 | Member · Profile · Attendance | 1440×1195 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:14388 | Member · Profile · Notes | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:14717 | Member · Profile · Overview · Deactivated | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:14980 | Members · Add member | 1440×1130 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:15319 | Members · Add member · Validation errors | 1440×1277 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:15651 | Drawer · Edit member | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:15699 | Overlay · Deactivate account | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 247:15729 | Overlay · Credentials (one-time) | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 267:25764 | Members · Directory (receptionist) | 1440×1418 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 270:25677 | Members · Directory · Tablet | 768×1139 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 270:26029 | Members · Directory · Phone | 390×1218 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 271:28987 | Members · Directory · Dark | 1440×1214 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 271:29571 | Member · Profile · Overview · Dark | 1440×1156 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 287:39372 | Drawer · Member quick view · Tablet | 768×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 287:39427 | Sheet · Member quick view · Phone | 390×844 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 474:52781 | Member · Profile · Security | 1440×1143 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 474:53295 | Member · Profile · Security · Awaiting first sign-in | 1440×1143 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 474:53811 | Member · Profile · Security · Temporary password expired | 1440×1141 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 474:54331 | Member · Profile · Security (receptionist) | 1440×1024 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 475:53764 | Overlay · Reactivate account | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 475:53809 | Overlay · Reset password | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 475:53869 | Overlay · Issue new credentials (expired) | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 475:53929 | Overlay · Reset password · failed | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 475:53995 | Drawer · Edit member · Email already used | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 475:54127 | Member · Profile · Membership (receptionist) | 1440×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 479:55121 | Member · Profile · Membership · after plan change | 1440×1121 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 481:56024 | Members · Add member · Tablet | 768×1475 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 481:56390 | Members · Add member · Phone | 390×1799 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:55440 | Members · Add member · Validation errors · Tablet | 768×1658 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:55817 | Members · Add member · Validation errors · Phone | 390×2059 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56046 | Overlay · Credentials (one-time) · Tablet | 768×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56093 | Overlay · Credentials (one-time) · Phone | 390×859 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56141 | Member · Profile · Security · Awaiting first sign-in · Tablet | 768×1327 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 482:56501 | Member · Profile · Security · Awaiting first sign-in · Phone | 390×1771 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |
| 482:56713 | Overlay · Reset password · Tablet | 768×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56758 | Overlay · Reset password · Phone | 390×844 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56804 | Drawer · Edit member · Tablet | 768×1024 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56848 | Drawer · Edit member · Phone | 390×844 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:56893 | Member · Profile · Membership · Tablet | 768×1229 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:57322 | Member · Profile · Membership · Phone | 390×2058 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:57603 | Overlay · Deactivate account · Phone | 390×844 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 482:57637 | Overlay · Reactivate account · Phone | 390×844 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 473:53008 | Overlay · Credentials (one-time) · confirmed | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:58963 | Overlay · Credentials (one-time) · reset · Sara Shah | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59008 | Overlay · Credentials (one-time) · reset · Sara Shah · confirmed | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59060 | Overlay · Credentials (one-time) · reset · Aarav Nair | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59105 | Overlay · Credentials (one-time) · reset · Aarav Nair · confirmed | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59158 | Overlay · Credentials (one-time) · reset · Rohan Das | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59203 | Overlay · Credentials (one-time) · reset · Rohan Das · confirmed | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 493:59256 | Overlay · Reset password · Aarav Nair | 1440×900 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 498:58084 | Member · Profile · Membership · after extend 7 days | 1440×1041 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 498:58285 | Member · Profile · Membership · after extend 14 days | 1440×1041 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 498:58486 | Member · Profile · Membership · after cancel | 1440×1041 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 513:62054 | Member · Profile · Overview · after cancel | 1440×1156 | Complete | /admin/members, /admin/members/add, /admin/members/profile |
| 513:62253 | Member · Profile · Security · after cancel | 1440×1143 | Partial | /admin/members, /admin/members/add, /admin/members/profile · data model · “Last sign-in” is not recorded |

## 03 Memberships

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 70:4642 | Plans · Benefits &amp; allowances | 1440×1024 | Blocked | data model · no benefit allowances; Plus benefits undefined [D7] |
| 70:4854 | Plans · Edit allowance · New version | 1440×1024 | Blocked | data model · no plan versions |
| 253:15167 | Memberships · All | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 253:15726 | Memberships · Expiring | 1440×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 253:16206 | Plans · Catalogue | 1440×1473 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · data model · no plan tier, so no tier filter or grouping |
| 253:16547 | Plans · Create plan | 1440×1472 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · no joining fee, minimum days per freeze or draft state |
| 253:16900 | Plans · Plan details | 1440×1024 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · data model · no price version history |
| 253:17261 | Memberships · Sell membership | 1440×1237 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 255:16840 | Overlay · Renew membership | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 255:16913 | Overlay · Freeze membership | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 255:16977 | Overlay · Deactivate plan | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 255:17015 | Overlay · Membership sold | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 270:26209 | Memberships · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 270:26544 | Memberships · Phone | 390×955 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 271:29954 | Memberships · All · Dark | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 287:38624 | Memberships · Lookup (receptionist) | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 477:54116 | Overlay · Resume membership | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 477:54183 | Overlay · Extend membership | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 477:54253 | Overlay · Change plan | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54234 | Overlay · Change plan · field errors | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54346 | Overlay · Change plan · date before start | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54426 | Overlay · Change plan · data changed | 1440×928 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54471 | Overlay · Change plan · blocked · membership ended | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54538 | Overlay · Change plan · blocked · paused | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54605 | Overlay · Change plan · blocked · pause booked | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54672 | Overlay · Change plan · blocked · queued renewal | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54739 | Overlay · Change plan · blocked · not started | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 478:54806 | Overlay · Cancel membership | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 479:54464 | Memberships · Requests | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 479:54957 | Drawer · Pause request | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 479:55039 | Drawer · Transfer request | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:56709 | Memberships · Assign membership · Tablet | 768×2230 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 483:57082 | Memberships · Assign membership · Phone | 390×2690 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 483:57307 | Memberships · Requests · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:57697 | Memberships · Requests · Phone | 390×1362 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:57939 | Drawer · Pause request · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:57985 | Drawer · Pause request · Phone | 390×844 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58032 | Overlay · Freeze membership · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58088 | Overlay · Freeze membership · Phone | 390×848 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58145 | Overlay · Resume membership · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58210 | Overlay · Resume membership · Phone | 390×975 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58276 | Overlay · Extend membership · Phone | 390×848 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58337 | Overlay · Change plan · Phone | 390×1294 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58425 | Overlay · Cancel membership · Phone | 390×848 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 483:58608 | Memberships · Requests (receptionist) | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 493:59306 | Overlay · Freeze membership · from request | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:58695 | Overlay · Extend · opened | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:58740 | Overlay · Extend · reason missing | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:58816 | Overlay · Extend · 14 days | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:58876 | Overlay · Extend · days out of range | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:58975 | Overlay · Cancel membership · opened | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59017 | Overlay · Cancel membership · missing fields | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59082 | Overlay · Cancel membership · reason chosen | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59133 | Overlay · Cancel membership · wrong code | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59207 | Memberships · Requests · transfer approved | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59360 | Memberships · Requests · transfer declined | 1440×1100 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59520 | Drawer · Transfer request · decline without reason | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 498:59568 | Drawer · Transfer request · reason chosen | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 513:59889 | Memberships · Assign membership · backdated (owner) | 1440×1291 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 513:60038 | Memberships · Assign membership · backdate blocked (receptionist) | 1440×1237 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 513:60199 | Memberships · Assign membership · custom discount (owner) | 1440×1291 | Partial | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile · product decision · joining fee not approved (Q-02) |
| 513:60352 | Overlay · Freeze membership · over limit (owner) | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 513:60418 | Overlay · Freeze membership · over limit (receptionist) | 1440×900 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 513:61134 | Drawer · Transfer request · Tablet | 768×1024 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |
| 513:61211 | Drawer · Transfer request · Phone | 390×844 | Complete | /admin/memberships, /admin/memberships/requests, /admin/plans, member profile |

## 04 Payments (offline only)

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 256:16930 | Payments · Overview | 1440×1250 | Complete | /admin/payments |
| 256:17395 | Payments · History | 1440×1024 | Complete | /admin/payments |
| 256:17873 | Payments · To reconcile | 1440×1024 | Complete | /admin/payments |
| 256:18178 | Payments · Desk (receptionist) | 1440×1024 | Complete | /admin/payments |
| 256:18399 | Drawer · Record payment | 1440×900 | Complete | /admin/payments |
| 256:18461 | Drawer · Record payment · Validation | 1440×900 | Complete | /admin/payments |
| 256:18523 | Drawer · Receipt | 1440×900 | Complete | /admin/payments |
| 256:18588 | Overlay · Reverse payment | 1440×900 | Complete | /admin/payments |
| 270:26711 | Payments · Overview · Tablet | 768×1024 | Complete | /admin/payments |
| 270:27037 | Payments · Overview · Phone | 390×985 | Complete | /admin/payments |
| 271:30459 | Payments · Overview · Dark | 1440×1250 | Complete | /admin/payments |
| 271:33145 | Payments · Overview · Phone · Dark | 390×985 | Complete | /admin/payments |
| 287:39255 | Drawer · Record payment · Tablet | 768×1024 | Complete | /admin/payments |
| 287:39313 | Sheet · Record payment · Phone | 390×844 | Complete | /admin/payments |

## 05 Attendance &amp; QR scanner

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 55:3284 | Scanner header | 1439×81 | Reference only | — |
| 55:3287 | Scanner · Ready | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 55:3379 | Scanner · Valid member · Confirm identity | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 55:3485 | Scanner · Checked in | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 55:3586 | Scanner · Identity not confirmed | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch; refusals are not logged as suspicious or sent to the owner |
| 57:3353 | Scanner · Expired or replayed code | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 57:3480 | Scanner · Duplicate scan ignored | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 57:3609 | Scanner · Already inside | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 57:3743 | Scanner · Check out confirm | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 58:3422 | Scanner · Checked out | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 58:3551 | Scanner · Suspicious · verify identity | 1194×834 | Blocked | product decision · no risk-signal rules or trusted-device model |
| 58:3679 | Scanner · Concurrent scan conflict | 1194×834 | Blocked | data model · no concurrent desks in a one-browser demo |
| 58:3815 | Scanner · Membership expired | 1194×834 | Partial | /admin/scanner, /admin/attendance · camera · demo pass picker replaces the camera, torch and camera switch |
| 72:4780 | Attendance · Session history | 1440×1024 | Partial | /admin/scanner, /admin/attendance · data model · no challenge or device log on a visit |
| 72:5009 | Security · Suspicious activity review | 1440×1071 | Blocked | product decision · no risk-signal rules or review workflow |
| 257:18050 | Attendance · Inside now | 1440×1024 | Complete | /admin/scanner, /admin/attendance |
| 257:18562 | Attendance · Today (receptionist) | 1440×1024 | Complete | /admin/scanner, /admin/attendance |
| 257:19040 | Attendance · History | 1440×1291 | Complete | /admin/scanner, /admin/attendance |
| 257:19526 | Drawer · Session detail | 1440×900 | Partial | /admin/scanner, /admin/attendance · data model · no duplicate-scan count or challenge log on a visit |
| 257:19593 | Overlay · Manual check-in | 1440×900 | Complete | /admin/scanner, /admin/attendance |
| 257:19641 | Overlay · Correct session | 1440×900 | Complete | /admin/scanner, /admin/attendance |
| 270:27197 | Attendance · Inside now · Tablet | 768×1024 | Complete | /admin/scanner, /admin/attendance |
| 270:27562 | Attendance · Inside now · Phone | 390×938 | Complete | /admin/scanner, /admin/attendance |
| 271:30874 | Attendance · Inside now · Dark | 1440×1024 | Complete | /admin/scanner, /admin/attendance |

## 06 Leads

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 258:19136 | Leads · Directory | 1440×1024 | Complete | /admin/leads |
| 258:19679 | Leads · Follow-ups | 1440×1024 | Complete | /admin/leads |
| 258:19946 | Leads · Lead detail | 1440×1024 | Complete | /admin/leads |
| 258:20243 | Drawer · Add lead | 1440×900 | Complete | /admin/leads |
| 258:20311 | Overlay · Log follow-up | 1440×900 | Complete | /admin/leads |
| 258:20369 | Overlay · Mark lead lost | 1440×900 | Complete | /admin/leads |
| 270:27751 | Leads · Directory · Tablet | 768×1024 | Complete | /admin/leads |
| 270:28075 | Leads · Directory · Phone | 390×938 | Complete | /admin/leads |
| 271:31330 | Leads · Directory · Dark | 1440×1024 | Complete | /admin/leads |
| 287:38036 | Leads · Directory (receptionist) | 1440×1024 | Complete | /admin/leads |

## 07 Workout management

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 259:19992 | Workouts · Exercise library | 1440×1024 | Complete | /admin/exercises, /admin/templates |
| 259:20384 | Drawer · Exercise detail | 1440×900 | Partial | /admin/exercises, /admin/templates · data model · no monthly count of how often members log an exercise |
| 259:20450 | Drawer · Add exercise | 1440×900 | Partial | /admin/exercises, /admin/templates · data model · no image or clip upload; a video link instead |
| 259:20516 | Workouts · Workout plans | 1440×1024 | Partial | /admin/exercises, /admin/templates · data model · one workout per plan; no weekly frequency, usage figures or “recommend to new members” |
| 259:20795 | Workouts · Plan details | 1440×1024 | Partial | /admin/exercises, /admin/templates · data model · one workout per plan; no weekly frequency, usage figures or “recommend to new members” |
| 259:21079 | Workouts · Plan builder | 1440×1028 | Partial | /admin/exercises, /admin/templates · data model · one workout per plan; no weekly frequency, usage figures or “recommend to new members” |
| 271:27406 | Workouts · Exercise library · Tablet | 768×1024 | Complete | /admin/exercises, /admin/templates |
| 271:27664 | Workouts · Exercise library · Phone | 390×1077 | Complete | /admin/exercises, /admin/templates |

## 08 Reports &amp; Analytics

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 261:20962 | Reports · Business overview | 1440×1632 | Complete | /admin/reports |
| 261:21462 | Reports · Business overview · Yearly | 1440×1628 | Complete | /admin/reports |
| 261:21967 | Reports · Memberships &amp; retention | 1440×1301 | Complete | /admin/reports |
| 261:22435 | Reports · Attendance | 1440×1445 | Complete | /admin/reports |
| 261:22940 | Overlay · Export report | 1440×900 | Complete | /admin/reports |
| 271:27789 | Reports · Business overview · Tablet | 768×1073 | Complete | /admin/reports |
| 271:28108 | Reports · Business overview · Phone | 390×1147 | Complete | /admin/reports |
| 271:31812 | Reports · Business overview · Dark | 1440×1632 | Complete | /admin/reports |

## 09 Staff management

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 263:22142 | Staff · Directory | 1440×1024 | Partial | /admin/staff · data model · no on-duty state, last-active time or signed-in devices for desk staff |
| 263:22602 | Staff · Profile | 1440×1111 | Partial | /admin/staff · data model · no on-duty state, last-active time or signed-in devices for desk staff |
| 263:22924 | Staff · Roles &amp; permissions | 1440×1290 | Complete | /admin/staff |
| 263:23400 | Drawer · Add staff | 1440×900 | Partial | /admin/staff · data model · no phone or desk/shift field for desk staff |
| 263:23456 | Overlay · Deactivate staff | 1440×900 | Complete | /admin/staff |
| 271:28277 | Staff · Directory · Tablet | 768×1024 | Partial | /admin/staff · data model · no on-duty state, last-active time or signed-in devices for desk staff |
| 271:28545 | Staff · Directory · Phone | 390×844 | Partial | /admin/staff · data model · no on-duty state, last-active time or signed-in devices for desk staff |
| 271:32283 | Staff · Roles &amp; permissions · Dark | 1440×1290 | Complete | /admin/staff |

## 10 Gym settings

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 73:4846 | Settings · Streaks &amp; milestones | 1440×1041 | Partial | /admin/settings · product decision · thresholds are “Proposed”, so approved levels are read-only |
| 264:23007 | Settings · Gym profile | 1440×1347 | Partial | /admin/settings · data model · no logo, short name or website field |
| 264:23372 | Settings · Opening hours | 1440×1335 | Complete | /admin/settings |
| 264:23825 | Settings · Attendance &amp; membership rules | 1440×1024 | Complete | /admin/settings |
| 264:24160 | Settings · Notifications &amp; receipts | 1440×1262 | Partial | /admin/settings · product decision · no GSTIN (GST invoices are on the roadmap); member alerts are chosen by each member |
| 264:24492 | Settings · My account | 1440×1238 | Partial | /admin/settings · data model · no two-step sign-in or trusted devices |
| 264:24837 | Overlay · Unsaved changes | 1440×900 | Complete | /admin/settings |
| 271:28649 | Settings · Tablet | 768×1024 | Complete | /admin/settings |
| 271:28897 | Settings · Phone | 390×912 | Complete | /admin/settings |
| 271:32748 | Settings · Opening hours · Dark | 1440×1335 | Complete | /admin/settings |
| 274:31826 | Overlay · Add special date | 1440×900 | Complete | /admin/settings |

## 11 Notifications

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 285:34902 | Notifications · Centre | 1440×1362 | Complete | /admin/notifications |
| 285:35278 | Notifications · Unread | 1440×1024 | Complete | /admin/notifications |
| 285:35580 | Notifications · All read | 1440×1440 | Complete | /admin/notifications |
| 285:35919 | Notifications · Centre · Tablet | 768×1362 | Complete | /admin/notifications |
| 285:36238 | Notifications · Phone | 390×1399 | Complete | /admin/notifications |
| 285:36388 | Notification · Detail · Phone | 390×844 | Complete | /admin/notifications |
| 285:36441 | Notifications · Centre · Dark | 1440×1362 | Complete | /admin/notifications |

## 12 Audit history

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 287:36176 | Audit history · Log | 1440×1141 | Complete | /admin/audit |
| 287:36654 | Audit history · Payments | 1440×1024 | Complete | /admin/audit |
| 287:36958 | Drawer · Audit entry | 1440×900 | Complete | /admin/audit |
| 287:37027 | Audit history · Tablet | 768×1024 | Complete | /admin/audit |
| 287:37362 | Audit history · Phone | 390×1063 | Complete | /admin/audit |
| 287:37508 | Audit history · Log · Dark | 1440×1141 | Complete | /admin/audit |
| 287:39612 | Drawer · Audit entry · Tablet | 768×1024 | Complete | /admin/audit |
| 287:39675 | Sheet · Audit entry · Phone | 390×844 | Complete | /admin/audit |

## 13 Expenses

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 284:33494 | Expenses · Overview | 1440×1311 | Complete | /admin/expenses |
| 284:33998 | Expenses · History | 1440×1024 | Complete | /admin/expenses |
| 284:34399 | Drawer · Add expense | 1440×900 | Complete | /admin/expenses |
| 284:34470 | Drawer · Expense details | 1440×900 | Complete | /admin/expenses |
| 284:34534 | Overlay · Expense categories | 1440×900 | Complete | /admin/expenses |
| 284:34617 | Expenses · Overview · Tablet | 768×1373 | Complete | /admin/expenses |
| 284:34999 | Expenses · Overview · Phone | 390×1324 | Complete | /admin/expenses |
| 284:35210 | Expenses · Overview · Dark | 1440×1311 | Complete | /admin/expenses |
| 287:39483 | Drawer · Add expense · Tablet | 768×1024 | Complete | /admin/expenses |
| 287:39547 | Sheet · Add expense · Phone | 390×844 | Complete | /admin/expenses |

## 14 Responsive, States &amp; Prototype

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 200:7724 | Admin · Sign in | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7754 | Admin · Error · 403 | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7777 | Admin · Error · 404 | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7800 | Admin · Error · 500 | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7826 | Admin · Error · 503 | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7850 | Admin · Error · Offline | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7876 | Admin · Error · Session expired | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 200:7900 | Scanner · Camera permission denied | 1194×834 | Blocked | camera · no camera scanning in Phase 1A |
| 200:7984 | Scanner · Scanner unavailable | 1194×834 | Blocked | camera · no camera scanning in Phase 1A |
| 212:10072 | Prototype notes | 1400×230 | Reference only | — |
| 269:25684 | Overlay · Notifications | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |
| 269:25740 | Overlay · Account menu | 1440×900 | Complete | AdminStatus, AdminTopBar, /admin/login |

## 15 Trainers &amp; personal training

| Frame | Design | Size | Status | Implementation and evidence |
|---|---|---|---|---|
| 346:845 | Trainers · Directory | 1440×1024 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no specialisations or sessions done this week |
| 346:1452 | Trainers · Kavya Rao · Overview | 1440×1429 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · profile fields shown; no bookings, no checked identity or certificates |
| 346:2018 | Trainers · Kavya Rao · Clients | 1440×1403 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no next session per client |
| 348:941 | Trainers · Kavya Rao · Schedule | 1440×1153 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · PT hours and time off shown; no limits, no approve or decline |
| 348:1447 | Trainers · Kavya Rao · Bookings | 1440×1218 | Blocked | trainer data · portal bookings aren’t shared with Admin |
| 348:1970 | Trainers · Kavya Rao · Packages | 1440×1178 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 348:2508 | Trainers · Kavya Rao · Attendance | 1440×1108 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · leave is on the Schedule tab, not in the attendance figures |
| 348:3037 | Trainers · Kavya Rao · Performance | 1440×1114 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no cancellations, reply times or plans accepted |
| 349:843 | Drawer · Add trainer | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · product decision · trainer phone is excluded by plan §12 |
| 349:960 | Drawer · Add trainer · Errors | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · product decision · trainer phone is excluded by plan §12 |
| 349:1073 | Drawer · Edit trainer (Kavya) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no phone, photo review or PT-hours approval |
| 349:1197 | Modal · Approve trainer (Zoya) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · the trainer’s submission is shown; no documents, verified badge or “Ask for changes” |
| 349:1278 | Modal · Suspend trainer (Kavya) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no choice for upcoming bookings |
| 349:1345 | Modal · Deactivate trainer (Kavya) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no booking count |
| 349:1404 | Modal · Assign a member | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 349:1526 | Modal · Reassign client (Tanvi) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no upcoming booking |
| 349:1636 | Trainers · Nisha Bhat · Reassign clients | 1440×1024 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · trainer data · no bookings on hold |
| 351:843 | PT packages · Catalogue | 1440×1224 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 351:1525 | Drawer · Edit package (Strength · Single 24) | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 351:1683 | Drawer · Edit package (Functional · Buddy 24) | 1440×900 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · product decision · how two buddies share sessions is not confirmed |
| 351:1795 | Drawer · New package · Validation | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 351:1941 | PT packages · Rules | 1440×1124 | Partial | /admin/trainers, /admin/pt-packages, /admin/payments/pt · product decision · only confirmed rules are shown, read-only |
| 353:1161 | Payments · Desk · PT packages (receptionist) | 1440×1024 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 353:1641 | Payments · Desk · PT packages (receptionist) · Recorded | 1440×1024 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 353:2109 | Drawer · Record PT payment (Anaya) | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 366:82 | Drawer · Package details (Strength · Single 12) | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |
| 366:218 | Modal · Deactivate package (Strength · Single 12) | 1440×900 | Complete | /admin/trainers, /admin/pt-packages, /admin/payments/pt |

## Continuation

The registration service now uses a separate account-first contract. The original phone-required create contract remains for existing callers. Two account service tests cover expiry, replacement, reset, edits and status. Earlier gap descriptions are historical. Every partially wired frame still needs final acceptance.

### Continuation · operational routes

- Production account journeys passed on Chromium and mobile for both roles before the operational routes were added. Evidence under test-results/accounts. No handoff captures.
- Attendance uses the service state machine through manual confirmation. The simulated Member pass is unchanged. Live QR decoding, suspicious scans and the scanner-specific chrome remain open.
- Membership lookup is per member. Queued terms can be managed from the profile. Catalogue, requests, reconciliation and complete frame comparisons remain outstanding.

### Operational QA and owner features

The Overview and Scanner routes supersede the initial stubs. The payments route now checks payments.create. Gym-wide payment history checks payments.view_all in the service. The browser scenarios in admin-desk.spec.ts and admin-accounts.spec.ts passed for both roles on both projects using the production build before expenses. See test-results/admin-final. Six older shell tests failed on stale selectors for Coming soon or Members matching Memberships. Registration now also converts leads in the same transaction. The new expense test checks category deactivation, audited corrections, voids, and receptionist denial. Full visual acceptance remains pending.

### Owner tools and requests

- The six stale shell checks passed on rerun, including both axe scenarios. The subsequent production build with plans, requests, expenses and settings passed. The request service test checks that transfer approval leaves membership terms unchanged and rejects duplicate review. The Member App has not been changed to deliver decision notes.
- Audit history projects selected events from demo records. It does not yet capture all before/after values, role snapshots or settings changes. Notifications are local, derived and owner-only. Settings lacks special dates, account and notification preferences.
- Screenshot comparison of the owner overview at 1440×900 against 224:10285, 224:10303, 224:10502, 225:10083 and 225:10279 shows a mismatch in the hero, missing comparison series, KPI layouts, charts and action lists. No pixel acceptance claimed.

### Staff, workouts and credentials

The owner expense, hours, sale plan and desk permission checks passed on both browser projects (test-results/business). Member regression was 23 passes and one mobile Home timeout, which passed alone. The role test exercises invitation replacement, acceptance, access removal and restoration. Temporary password revocation on deactivation follows AUTHENTICATION §3. Reactivation cannot restore an unused credential. The credential tests passed with a 30 second timeout. Exercise controls retain global scope protection. Media upload, multiple workouts in a plan, member assignment and recommendations remain open.

### Trainer, PT and scanner follow-up

- Local trainer invitations and approval, access changes, capacity, client reassignment and package services now live in the Admin workspace. No edits to the Trainer Portal. The PT service tests exercise deactivation, a 24-hour waiting window, price snapshots, duplicate payment refusal and credit grants. No real money or messages.
- The scanner gained signed, single-use MH2 demo passes for the desk tab. The tests cover changed mode, replay, expiry, rejection of static codes and trainer shifts separated from member credits. Open work includes real camera input, rotating handoff across devices, reactive shift closure, trainer corrections and suspicious-activity review. The Member App is unchanged.
- Eight admin-management and account journeys passed after credential revocation updates, including exercise and template creation. See test-results/management. All statuses remain provisional pending visual review.

### Profile and desk review

The profile header uses the six additional icons from 474:52781 across member actions and owner notifications. Manual check-in receives the member code. Resume asks for the last paused date within the original pause and explains the minimum duration. New checks cover member history, report download, UPI review and a special closure. The production build, TypeScript, ESLint and 1,034 unit tests passed. Visual comparison and workflow verification remain separate.
