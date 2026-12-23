# Production readiness (2026-12-23)

Audited on branch `production-readiness`, cut from `main` at `d2363ea`. This page holds the deployment report, the gap matrix, the security findings and the blockers. The backend plan is [BACKEND-IMPLEMENTATION-PLAN](../06-architecture/BACKEND-IMPLEMENTATION-PLAN.md).

## 1. Status

| Question | Answer |
|---|---|
| Is the frontend finished? | **Mostly.** Admin 213 of 283 frames complete, 60 partial, 10 blocked. Trainer: all 12 sections built, with approvals and shared bookings missing |
| Does the demo work? | **Yes**, on a local machine. Evidence in section 6 |
| Is it a secure production application? | **No.** Sign-in, permissions and data exist only in the visitor's browser. There is no server and no database |
| Is it deployed? | **No deployment of this repository was found.** Section 2 |

## 2. Deployment verification

| Check | Result | Verified? |
|---|---|---|
| Hosting configuration in the repository (`vercel.json`, `.vercel`, Docker, Netlify, Supabase) | None | Verified |
| GitHub: deployments, environments, releases, Pages, commit statuses | None. CI only checks code | Verified |
| `main` branch protection | GitHub reports `protected: false` | Verified |
| GitHub webhooks and repository secrets | Not readable without the owner's sign-in | **Not verified** |
| Vercel team of the connected account | 0 projects for this repository | Verified |
| A second Vercel account scope the connection can see by name | Access refused, so its projects are unknown | **Not verified** |
| `musclehub.com`, `www.musclehub.com` | A "Coming Soon" page that isn't this app. Owner unknown | Verified that it isn't this app |
| `musclehub.vercel.app` | Another app ("Vite + React"). Owner unknown | Verified that it isn't this app |
| Database, auth provider, email, monitoring, backups | None configured | Verified in the repository |
| Production build on a Vercel production deployment | Refused by the build guard, also with `DEMO_DATA=allow` | Verified locally with `VERCEL_ENV=production` |
| Plain `pnpm build` and `pnpm start` anywhere else | Refused since C-107 | Verified |
| Demo build (`pnpm demo build`) | Works | Verified |

**The owner has to configure:** a Vercel project linked to the repository, Deployment Protection for previews, the domain (Q-03), `NEXT_PUBLIC_SITE_URL`, branch protection for `main` with the CI checks required, two Supabase projects, an email provider, error monitoring, and off-site backups. Values and places: backend plan §1.

**Needs the owner's knowledge:** who owns the two `musclehub` addresses, and whether the second Vercel account holds an older deployment. If it does, that deployment could be serving demo sign-in from before today's guard.

## 3. Gap matrix

Status: **Complete**, **Partial**, **Missing**, **No design**, **Backend** (blocked by it), **Decision** (needs the owner). "Complete" means built and tested on demo data. It is not a pixel-perfect claim. Per-frame evidence: [Admin inventory](ADMIN-IMPLEMENTATION-INVENTORY.md), [Trainer inventory](TRAINER-IMPLEMENTATION-INVENTORY.md).

Priority: **P0** before any real data, **P1** before launch, **P2** can follow launch.

### Across all apps

| Screen or workflow | Status | Expected | Evidence | Priority |
|---|---|---|---|---|
| Sign-in and sessions | Backend | Server-verified, HTTP-only cookies | `services/mock/services/auth.ts` runs in the browser | P0 |
| Permissions and data isolation | Backend | Checked by server and database | Every mock method checks, but in the browser | P0 |
| Saving data | Backend | Shared database | `localStorage`, one copy per browser | P0 |
| Owner two-step sign-in | No design, Backend | Required for owners (SECURITY §1) | Figma has one settings row and calls it "recommended" | P0 |
| Email: resets, invitations | Backend | Sent to the person | The demo writes to a local outbox | P0 |
| Privacy policy, terms, consent text | Decision (Q-04, Q-05, Q-10) | Approved legal text | Placeholder pages | P1 |
| Placeholder content check | Missing | Block launch while prices, bios or claims are placeholders | `scripts/check-placeholders.ts` was described but never written | P1 |

### Admin

| Module | Workflow | Status | What is absent | Priority |
|---|---|---|---|---|
| Overview | Owner and desk dashboards | Partial | "PT bookings today" needs shared bookings; risk signals need a rule | P1 |
| Members | Register, edit, password, deactivate, anonymise | Complete | — | — |
| Members | Benefits, last sign-in | Backend | No data model | P2 |
| Memberships | Sell, renew, pause, extend, change, cancel, requests | Complete | — | — |
| Memberships | Joining fee, tiers, plan versions | Decision (Q-02) | Rules not set | P1 |
| Payments | Record, refund, reverse, receipts, reconcile | Complete | GSTIN on receipts needs the owner | P1 |
| Attendance and scanner | Manual check-in, live list, corrections | Complete | — | — |
| Attendance and scanner | Camera scanning | Partial | Camera is outside Phase 1A; codes need a server | P1 |
| Leads | Enquiry to member | Complete | Website enquiries don't leave the browser | P1 |
| Workout management | Exercises, plans | Partial | Several workouts per plan, image upload | P2 |
| Reports, Notifications, Audit, Expenses | All designed screens | Complete | Real figures need the backend | — |
| Staff | Invite, roles, deactivate | Partial | On-duty status, devices, phone | P2 |
| Gym settings | Profile, hours, rules | Partial | Logo upload, some rules | P2 |
| Trainers | Add, invite, approve, suspend, deactivate, assign | Complete | — | — |
| Trainers | See what the trainer wrote before approving | **Complete since today** | — | — |
| Trainers | See PT hours, time off, correction requests | **Complete since today** (read only) | — | — |
| Trainers | Decide time off | Missing | Designed in 348:941. Safe to build next | P1 |
| Trainers | Approve changes to PT hours | Decision (TI-08) | 348:941 says "Need your approval"; the portal applies them at once | P1 |
| Trainers | Verify identity and certificates, "Ask for changes" | Backend, Decision | Needs private file storage and a rule for each outcome | P1 |
| Trainers | Correct a trainer's shift | No design | The request is visible; no frame shows the decision | P1 |
| Trainers | Bookings tab | Backend | Needs one booking record shared by three apps | P1 |
| PT packages | Catalogue, sell, record payment | Complete | — | — |
| PT packages | Buddy credits, refunds, transfers | Decision (Q-20, Q-22, Q-23, Q-28) | Rules not set | P1 |

### Trainer Portal

| Module | Workflow | Status | What is absent | Priority |
|---|---|---|---|---|
| Access | Invitation, set-up, approval, suspended, reset | Complete | Real email and server checks | P0 |
| Home, Clients | Assigned members only | Complete | The demo trainer also has 14 invented Figma clients | — |
| Shift pass, Attendance | Show pass, history, ask for a correction | Partial | The owner can't answer in Admin | P1 |
| Schedule and availability | Hours, time off, agenda | Partial | Approval by the owner (TI-08, TI-10) | P1 |
| Bookings | Confirm, decline, complete, no-show | Partial | Three separate demo sets: the Member App has its own sample bookings and Admin has none. Completed sessions don't lower Admin's balance | P1 |
| Packages | Catalogue, client packages | Complete | — | — |
| Workouts | Templates, recommend, live session, logs | Complete | A recommendation doesn't reach the member: the Member App shows a fixed sample from "Kavya" | P1 |
| Profile, settings, help | Edit, preview, notifications | Complete | Photo and certificates need checking by the gym | P1 |
| Messages | Conversation | Decision | Shows "Coming later" | P2 |

### Missing Figma designs

Kept apart from missing code. Not invented here:
- Owner two-step sign-in: enrolment, code entry, recovery codes, lost device.
- Admin: deciding a trainer's shift correction.
- Admin: reviewing one proposed change to PT hours. Only the table and the limit line exist.
- Trainer Portal: a change-password form (TI-06; a reset link is used).
- Member section 15 (31 frames) is marked *exploratory, not approved* and was not treated as a design.

### Visual comparison

Frame text was compared with the code for all 283 Admin frames; sizes and colours were compared for 119 Trainer frames. Today three trainer frames (346:1452, 348:941, 349:1197) were viewed beside the new screens. They follow the same structure, but aren't identical: absent items are in the table above. **No screen is claimed to be pixel-perfect.**

## 4. Security findings

| # | Severity | Finding | State |
|---|---|---|---|
| S1 | **Critical** | Sign-in runs in the browser with published demo passwords. Anyone can become the owner | Open: needs the backend. Can't reach a host by accident any more (S4) |
| S2 | **Critical** | No server checks any permission. All rules can be changed with browser tools | Open: needs the backend |
| S3 | **Critical** | No database, no RLS, no shared or durable records, no backups | Open: needs the backend |
| S4 | **High** | The guard only recognised Vercel production. On any other host, a normal build served demo sign-in | **Fixed**: production-mode builds and servers refuse demo data unless told otherwise (C-107) |
| S5 | **High** | No two-step sign-in for the owner | Open: design and backend |
| S6 | **High** | `main` isn't protected on GitHub | Open: owner setting |
| S7 | **High** | Sign-in attempts are limited only in the browser | Open: needs the backend |
| S8 | Medium | No security headers | **Fixed**, with S9 left |
| S9 | Medium | The content policy allows inline scripts. Pages are built in advance, so they can't carry a one-time code | Open: use script hashes before launch |
| S10 | Medium | The owner approved trainers without seeing what they had submitted | **Fixed** |
| S11 | Medium | Consent, retention and age rules undecided, while the app collects health data | Open: Q-04, Q-05, Q-10 |
| S12 | Medium | Uploaded images are checked by type and size only. No re-encoding, no malware check | Open: with file storage |
| S13 | Medium | No monitoring, alerting or tested restore | Open: with hosting |
| S14 | Low | The first-visit screen told every member that their password isn't stored and to use `demo-password`. For members registered at the desk that is wrong | **Fixed** |
| S15 | Low | Rights to member photos in `public/` aren't recorded (FQ-02). Website photos are recorded as Unsplash | Open: owner |
| S16 | Low | `members.reset_password` is missing from the frontend matrix. It checks `members.edit`, held by the same roles | Open: with the backend |

Checked and in order: no secrets in the repository; `pnpm audit` finds 0 vulnerabilities; CI is read-only with pinned actions; no server actions or API routes exist, apart from one development-only photo route; structured data is escaped; exported CSV cells can't run formulas; nothing personal is written to the console; new-tab links don't pass on the page address.

Cross-site request forgery doesn't apply yet, because there are no cookies and no server writes. It will with the backend.

## 5. What must be enforced by the server and the database

Today every one of these is checked in the browser only.

| Operations | Who | Server and database must check |
|---|---|---|
| Register, edit, reset password | Owner, desk | `members.create`, `members.edit`, `members.reset_password`, same gym |
| Deactivate, anonymise | Owner | `members.deactivate`, `members.anonymize`; end sessions |
| Sell, renew, pause | Owner, desk within limits | `memberships.*`; price, discount and limits recalculated on the server |
| Extend, change plan, cancel, override limits, backdate | Owner | Own permission keys; reason stored |
| Record payment, print receipt | Owner, desk | `payments.create`; amount against the balance; one receipt number |
| Refund, reverse, reconcile, see all payments | Owner | `payments.refund`, `payments.reverse`, `payments.view_all`; never edit or delete |
| Check in and out, correct today | Owner, desk | `attendance.scan`, `attendance.correct_today`; one open visit |
| Correct past days | Owner | `attendance.correct_past` |
| Leads | Owner, desk | `leads.*`; public form rate-limited |
| Expenses, reports, exports, audit, settings, plans, library | Owner | Own keys; the export writes its own log |
| Staff and roles | Owner | `staff.manage`; the last owner can't be removed |
| Invite, approve, suspend, deactivate trainers; assign clients; read their submission | Owner | `staff.manage`; approval needs a finished profile |
| PT catalogue and prices | Owner | `plans.manage` |
| PT requests and payments | Owner, desk | `payments.create`; amount equals the price at request time |
| Every trainer read and action | Active trainer | The owner's record says active, and the member is assigned now. Unshared logs excluded |
| Every member read and action | Member | Their own row only; an unfinished first sign-in opens nothing else |

Pending, suspended, inactive and unfinished trainers get nothing. In the demo this is tested; on the server it has to be `my_trainer_id()` returning nothing (backend plan §3).

## 6. Verification

Run on 2026-12-23 on this branch, on a Windows computer. GitHub has not run it, because nothing was pushed.

| Check | Baseline `d2363ea` | This branch |
|---|---|---|
| Frozen install, repository check, types, lint | Pass | Pass |
| Unit tests | 1,075 | **1,077** passed, 0 failed |
| Browser tests, desktop and phone (Chromium) | 417 passed, 15 skipped | **421** passed, 15 skipped, 0 failed, 0 retried |
| `pnpm audit` | 0 vulnerabilities | 0 vulnerabilities |
| Demo build | Pass | Pass |
| Plain build, plain start | Served demo data | Refused, with a message |
| Build with `VERCEL_ENV=production` | Refused | Refused, also with `DEMO_DATA=allow` |

The 15 skips are tests written for only one of the two screen types; the number is unchanged. The browser suite covers the Admin, Trainer (isolation, suspension, invitation), Member and website flows.

- The two trainer tabs that changed most, plus Attendance, were measured at 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px: no sideways scrolling. Overview and Schedule were looked at on phone and desktop.
- **Evidence for S1:** 13 files of the demo build's browser code contain a demo password. That is how the demo works, and why it must never be hosted openly.
- **Not tested:** any hosted deployment, Safari and Firefox, real phones, the new trainer cards in dark mode, load, and screen readers by hand.

## 7. Changes made on this branch

1. **Demo data only on request (C-107).** `pnpm demo build` and `pnpm demo start` are for local use, tests and CI. A plain build stops and says why. CI proves that it stops.
2. **Security headers** on every page: content policy, no framing, HTTPS only, no type guessing, limited referrer, camera for this site only. The version header is gone.
3. **The owner sees the trainer's submission** before approving, plus PT hours, time off and correction requests. Read only, and refused to everyone else.
4. **Correct password advice** at the first visit.
5. Screens no longer promise things "when the Trainer Portal is merged".

## 8. Decisions and settings needed

| # | From the owner | Unblocks |
|---|---|---|
| 1 | Start the backend phase (ends C-31) and accept SA-01…SA-16 | Everything P0 |
| 2 | Create the Supabase, Vercel and email accounts; enter the keys there | Hosting |
| 3 | Turn on branch protection for `main` | S6 |
| 4 | Domain, and who owns the two `musclehub` addresses (Q-03) | Email, launch |
| 5 | Must PT-hours changes wait for approval (TI-08)? Figma says yes | Trainer approvals |
| 6 | PT rules: Buddy credits, validity, refunds, leaving trainers (Q-20, Q-22, Q-23, Q-28). Today, when a client is reassigned, their paid package stays with the previous trainer and neither trainer sees it | Packages, bookings |
| 7 | Prices, joining fee, GSTIN (Q-01, Q-02) | Sales, receipts |
| 8 | Legal texts, retention, under-18s, health form (Q-04, Q-05, Q-10) | Launch |
| 9 | Designs for the screens listed in section 3 | S5, trainer corrections |
