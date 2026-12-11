# Decision Summary (Stage B, 2026-12-11)

One page for the owner: what is decided, what is recommended and waiting for approval, what needs the owner's input, and what can wait. The full records stay in [DECISIONS-LOG](DECISIONS-LOG.md) (C-numbers confirmed, SA-numbers proposed) and [OPEN-QUESTIONS](OPEN-QUESTIONS.md) (Q-numbers). **Nothing here turns a proposal into a decision.** A proposal becomes confirmed only when the owner approves it and it is moved into the log with a C-number.

Labels: **Confirmed** = owner-approved (C-number). **Recommended** = proposed by the architecture work, awaiting approval. **Owner input** = a business policy only the owner can set. **Deferred** = safe to decide in a later phase.

"Safe from approved rules?" says whether the recommendation follows directly from rules the owner already confirmed (so approving it adds no new policy) or whether it would add new business policy.

## 1. Confirmed decisions (no action needed)

| Area | Decision | Record |
|---|---|---|
| Product shape | Four experiences: Public Website, Member App, Trainer Portal, Admin Dashboard, on one backend, identity and data model | C-66, C-75 |
| Separate products | Gym Membership, Trainer Package and Workout Plan never combine into one subscription | C-74 |
| Trainers and plans | Trainers recommend plans; the member approves; a trainer never replaces a member's plan | C-67 |
| PT packages | Sold separately, paid offline at the desk | C-68 |
| Usernames | Unique globally (members and trainers), 3–30 chars of `a–z 0–9 . _`, unique ignoring case; members request changes; trainer changes need owner/admin; never a primary key; separate from display name | C-69 |
| Bookings | New bookings are Pending; the trainer confirms or declines; no double booking or overlap; every status change recorded | C-70 |
| Cancellation | ≥ 12 h before: no credit; < 12 h: 1 credit; no-show: 1 credit; time, actor and reason recorded; gym time zone; never deducted twice | C-71 |
| Earnings | Trainers never see earnings or financial analytics; owners/admins do; trainers cannot change prices; receptionists restricted; members see only their own data | C-72 |
| Deactivated packages | New purchase requests stop at once; paid packages stay valid; a request already waiting for payment stays valid 24 h, then expires; balances never silently reset | C-73 |
| QR security | Rotating short-lived signed codes; a static code is not proof of presence; replay blocked | C-76 |
| Server authority | The server derives gym and role from the signed-in session; never trusted from the browser | C-77 |
| Earlier platform decisions still standing | Supabase as the target backend (C-15), offline payments only (C-14), Phase 1A frontend on mock data then Phase 1B backend (C-31, C-34), pnpm (C-33), Node 22 (C-39), paise in the app contracts (C-50) | DECISIONS-LOG |

## 2. Recommended decisions awaiting approval

Technical choices. Each follows from confirmed rules; approving them adds no business policy.

| ID | Plain-language decision | Options considered | Recommendation | Consequence | Safe from approved rules? |
|---|---|---|---|---|---|
| SA-01 | Which database platform | Supabase (Postgres + Auth + Storage), Neon + separate auth, AWS/GCP Postgres, MongoDB Atlas, Firestore, MySQL | **Supabase Postgres, Mumbai region, Pro plan for production** | One vendor for database, sign-in and files; the business rules (no overlaps, one deduction, unique usernames) are enforced by the database itself. Cost from about US$25/month plus add-ons ([DATABASE-COMPARISON](../06-architecture/DATABASE-COMPARISON.md) §8). Not production-ready until the Phase 0 tests pass | Yes (keeps C-15) |
| SA-02 | One app or several | One Next.js app with four areas; separate apps per experience; rename `/app` to `/member` | **One app**: `/`, `/app/*` (members, kept), `/trainer/*` (new), `/admin/*` | One deploy, one sign-in, shared code. `/app` stays because it is already built and linked | Yes |
| SA-03 | How session credits are counted | A balance column that is edited; an append-only list of credit entries | **Append-only ledger**; the balance is the sum | Every credit change has a reason and an actor; a deduction can happen only once per booking; nothing is silently reset (C-73) | Yes (C-71, C-73) |
| SA-04 | How double booking is prevented | Check in code only; database exclusion rule; both | **Database exclusion rule plus a per-trainer lock** | Two confirmations for the same slot cannot both succeed, even at the same millisecond | Yes (C-70) |
| SA-05 | How QR codes rotate | Server-issued token per scan (needs network); time-based signed codes (work offline); static code | **Time-based signed code, new every 20 s, each valid 30 s, used codes blocked** (as the approved screens show) | Works on a phone with no signal; a screenshot stops working within 30 seconds; each code works once | Yes (C-76) |
| SA-06 | Redis or a queue? | Add Redis/queue now; use Postgres jobs and an outbox | **No Redis or queue in the first release** | Fewer moving parts and lower cost. Revisit only if load tests show a need | Yes |
| SA-07 | How screens change data | Server Actions; a separate REST API; direct database calls from the browser | **Server Actions** for changes; URL endpoints only for the scanner, exports, receipts and auth callback | Every change passes the server's permission check | Yes (C-77) |
| SA-08 | How money is stored | Decimal rupees (`numeric(12,2)`); integer paise (`bigint`) | **Integer paise everywhere**, matching the app contracts (C-50) | No rounding drift; one representation from database to screen. Today the schema is mixed (memberships in rupees, packages in paise); this must be fixed before the first migration | Yes (C-50) |
| SA-16 | Schema integrity fixes from the Stage B review | Leave as designed; apply fixes | **Apply the fixes** in [DATABASE-SCHEMA §16](../06-architecture/DATABASE-SCHEMA.md) (same-gym foreign keys, username nullable until onboarding, trainer-scope join table, missing indexes, notification de-duplication, audit coverage) | Closes cross-gym and double-notification gaps before tables exist | Yes |

## 3. Decisions that need the owner's input

Business policies. The recommendation is a suggestion; the owner decides.

| ID | Question in plain words | Options | Recommendation | Business consequence | Technical consequence |
|---|---|---|---|---|---|
| Q-18 / SA-12 | Is there an **Admin** role between Owner and Receptionist? | (a) No Admin: Owner, Receptionist, Trainer only; (b) Admin = everything except billing and staff management (Figma) | **(b) only if the gym has a manager today; otherwise (a)**. The role can be added later without data changes | Without it, the owner does every owner-level task personally (or shares a login, which breaks the audit trail) | One enum value and its rows in the permission matrix; until decided, "owner or admin" means Owner |
| Q-19 | Is a **member's** username change instant or approved by staff? | (a) Instant after validation; (b) staff approves | **(a) Instant**, with history and the old name held 30 days | No desk workload; staff can still revert abuse | `username_change_requests` used only for trainers |
| SA-09 | Can trainers sign in with **username or email**? | Email only; username or email (Figma) | **Username or email for trainers; email only for members** | Matches the approved screens | Same generic error for both, so usernames can't be probed |
| SA-10 | Extra username rules | Base rule only; plus: starts with a letter, no `..`, no trailing `.`/`_`, reserved words (`admin`, `musclehub`…), old name held 30 days | **Add the extras** | Prevents look-alike and impersonation names | Check constraint and reservation table |
| SA-11 | Booking window | As Figma: book up to 14 days ahead, at least 12 h before start; an unanswered request expires 2 h before start | **As Figma** | Gives trainers time to answer; matches the 12 h cancellation rule | Expiry job every 5 minutes |
| SA-13 | When is a package **"expiring soon"**? | As Figma: ≤ 14 days or ≤ 3 sessions left | **As Figma** | Drives reminders and the owner's renewal list | A view, no stored state |
| SA-14 | How long does a trainer's **plan recommendation** wait for the member? | As Figma: 14 days, then expires; never expires | **14 days** | Old suggestions don't pile up | Expiry job |
| SA-15 | Can a PT package be **part-paid**? | (a) Activates only on one payment equal to its price; (b) part payments allowed, activates on first payment | **(a)** | Simple at the desk; no unpaid sessions | One check in `record_package_payment` |
| Q-20 | **Buddy** packages: one shared balance or one each? Does one partner's late cancel use the shared credit? | (a) Shared balance, one debit per booking; (b) separate balances | **(a)** | Matches how a Buddy pack is sold (one price, one pack) | Ledger keyed by package; one debit per booking |
| Q-21 | The **printed member QR card**, now that a static code is not proof | (a) Retire it; (b) keep it as a lookup aid: scanning opens the member's record, staff confirm the photo, recorded as "card lookup", not QR; (c) signed card that expires | **(b)** | Members without phones still get fast service; the record shows staff confirmed identity | One more check-in source value |
| Q-22 | Package **validity start**, **extensions**, **unpaid request expiry** | Start on payment date or on first session; extensions allowed or not; unpaid requests expire after N days or never | **Start on payment date; owner-only extensions with a reason (audited); unpaid requests don't expire except by C-73** | Predictable expiry dates; no surprise extensions | Date change audited; no ledger entry |
| Q-23 | Are **unused sessions refundable**? | No refunds; owner decides case by case; automatic pro-rata | **Owner decides case by case**: records a refund payment and a ledger adjustment with reason | No automatic financial policy invented | Refund = `payments.kind = refund` + ledger adjustment |
| Q-25 | Does **v1 launch** include the Trainer Portal, packages and bookings? | (a) All of roadmap phases 0–7 before launch; (b) launch phases 0–3 (website, members, memberships, payments, member QR), then trainers as release 1.1 | **(b)**: the desk gets real value sooner, and the trainer work launches on a proven base | Trainers wait a few weeks longer for the portal | Phases 4–7 ship as a follow-up release |
| Q-26 | Who is the **Super admin** and what may they do? | Developer/operator: provisioning only; plus support access with the owner's consent | **Provisioning, plus time-limited support access only with the owner's consent; every action audited; no screens in v1** | The owner controls access to gym data | `platform_admins` table; no RLS bypass in app paths |
| Q-27 | What happens to the remaining **Phase 1A** frontend milestones (F4.2.2b awaiting review, then F4.2.3–F11)? | (a) Finish Phase 1A on mock data, then backend; (b) pause 1A after F4.2.2b, start backend Phase 0 and build the remaining screens on real data; (c) both in parallel | **(b)**: approve F4.2.2b, then start backend Phase 0; build the Trainer Portal directly on the backend (no mock pass) | Fewer screens built twice | Service contracts stay; `data.ts` switches to the backend per feature |
| Q-28 | A trainer **leaves or is suspended** while members hold active packages | Owner transfers packages to another trainer (audited); packages pause until reassigned; refund | **Owner transfers to another trainer, with the member told; balance unchanged** | Members keep what they paid for | `transfer_trainer_package` function, audit, notification |

## 4. Deferred (safe to decide later)

| Item | Why it can wait | Decide by |
|---|---|---|
| Q-24 Trainer at several gyms | The schema already allows one trainer row per gym; v1 has one gym | Before a second gym signs up |
| Q-13 Trainer pay or commission tracking | C-72 already hides earnings from trainers; tracking pay is out of scope | After launch |
| Q-09 add-ons (locker, towel) | Can be sold as a custom plan | After launch |
| Realtime updates (live booking list) | Polling and refresh-after-change work for v1 | Roadmap 6, only if trainers ask |
| Read replicas, larger compute, PITR add-on | Only after load tests or with real data volume | Before launch (PITR), after launch (replicas) |
| Retention periods for bookings, ledger and payments | Fold into the DPDP and legal review (Q-04) | Before go-live |
| A PT session during the trainer's floor shift | Not stated anywhere; v1 allows it and shows a warning | Roadmap 6 |
| Visual direction (README C-20 vs approved Figma White Glass / Minimal Navy) | Tokens unchanged; affects only README wording | Before the next frontend milestone |
| C-40 (spec stays local) vs the 2026-12-04 authorisation to track `.design-system/` in git | Wording fix in the log | Next owner review |

## 5. ADR status

| ADR | Status | Waiting on |
|---|---|---|
| [001 One app, four experiences](../06-architecture/adr/ADR-001-one-app-four-experiences.md) | Proposed | SA-02 |
| [002 Database platform](../06-architecture/adr/ADR-002-database-platform.md) | Proposed | SA-01 |
| [003 Identity and usernames](../06-architecture/adr/ADR-003-identity-and-usernames.md) | Rules confirmed; mechanism proposed | SA-09, SA-10, Q-19 |
| [004 Session-credit ledger](../06-architecture/adr/ADR-004-session-credit-ledger.md) | Proposed | SA-03, Q-20 |
| [005 Booking concurrency](../06-architecture/adr/ADR-005-booking-concurrency.md) | Rules confirmed; mechanism proposed | SA-04, SA-11 |
| [006 Rotating QR](../06-architecture/adr/ADR-006-rotating-qr-attendance.md) | Rule confirmed; mechanism proposed | SA-05, Q-21 |
| [007 Permission enforcement](../06-architecture/adr/ADR-007-permission-enforcement.md) | Rules confirmed; matrix proposed | Q-18, Q-26 |
| [008 Server Actions and Route Handlers](../06-architecture/adr/ADR-008-server-actions-and-route-handlers.md) | Proposed | SA-07 |
| [009 Background work without Redis](../06-architecture/adr/ADR-009-background-work-without-redis.md) | Proposed | SA-06 |
| [010 Product separation](../06-architecture/adr/ADR-010-product-separation.md) | Confirmed rule | — |

## 6. Inconsistencies found and how they were handled

| Inconsistency | Where | Handling |
|---|---|---|
| Money: `numeric(12,2)` rupees in §3–§11, `bigint` paise in §15 and the app contracts | DATABASE-SCHEMA | Column-by-column fix written in §16, applied on SA-08 approval |
| QR timing: ADR-006 said a 30 s step; the approved screens say "refreshes every 20 seconds" and "codes last 30 seconds" | ADR-006 vs Figma | **Spec changed to match the approved design** (20 s step, valid 30 s); no screen changed |
| `user_profiles.username not null`, but the profile is created when the account is created, before the person chooses a username | DATABASE-SCHEMA §15.3 | Fixed in §16: nullable until onboarding; the app requires it before first use |
| `package_templates.trainer_scope uuid[]` can't be a foreign key | DATABASE-SCHEMA §15.5 | Fixed in §16: join table `package_template_trainers` |
| Old names still mentioned (`profiles`, `member_qr_credentials`, `member_workout_plans`, `trainer_assignments`, `members.notification_prefs`) | DATABASE-SCHEMA §1–§12 | §16 lists each with its replacement; §15.1 mapping stands |
| Q-13 still says "Phase 2 trainer scope" | OPEN-QUESTIONS | Reworded to point at C-72 |
| Trainers "Phase 2" captions in Admin › Staff | Figma | Left (design wording only); listed for the next design pass |
| Persona name clash (Kavya Iyer owner in code, Kavya Rao trainer in Figma) | Code vs Figma | Note in USER-PERSONAS; rename before trainer demo data is built |
| README visual direction (C-20) vs approved Figma | README | Noted in README; owner decision (deferred) |
| C-40 vs authorised git tracking | DECISIONS-LOG | Deferred wording fix (owner) |

## 7. Approval checklist for the owner

Tick, change or reject each line. Unticked lines stay proposed.

**Technical (recommended as a batch)**
- [ ] SA-01 Supabase Postgres (Mumbai, Pro for production), conditional on the Phase 0 tests
- [ ] SA-02 One app: `/`, `/app`, `/trainer`, `/admin`
- [ ] SA-03 Append-only session-credit ledger
- [ ] SA-04 Database-enforced no-overlap for confirmed bookings
- [ ] SA-05 Rotating signed QR codes (new every 20 s, valid 30 s)
- [ ] SA-06 No Redis or queue in the first release
- [ ] SA-07 Server Actions for all changes
- [ ] SA-08 Money as integer paise everywhere
- [ ] SA-16 Stage B schema integrity fixes

**Business policy (owner's call)**
- [ ] Q-18 Admin role: yes / no
- [ ] Q-19 Member username change: instant / staff-approved
- [ ] SA-09 Trainer sign-in with username or email
- [ ] SA-10 Extra username rules and 30-day hold
- [ ] SA-11 Booking window: 14 days ahead, ≥ 12 h before, pending expires 2 h before
- [ ] SA-13 "Expiring soon" = ≤ 14 days or ≤ 3 sessions
- [ ] SA-14 Recommendations expire after 14 days
- [ ] SA-15 PT packages activate only on full payment
- [ ] Q-20 Buddy: shared balance
- [ ] Q-21 Printed card as a lookup aid only
- [ ] Q-22 Validity from payment date; owner-only extensions; no automatic expiry of unpaid requests
- [ ] Q-23 Refunds case by case by the owner
- [ ] Q-25 Launch scope: phases 0–3 first, trainers as release 1.1
- [ ] Q-26 Super admin: provisioning plus consented support only
- [ ] Q-27 After F4.2.2b, start backend Phase 0
- [ ] Q-28 Owner transfers packages when a trainer leaves

**Go-ahead**
- [ ] Approve implementation to start with roadmap Phase 0 ([IMPLEMENTATION-ROADMAP](../09-development/IMPLEMENTATION-ROADMAP.md))
