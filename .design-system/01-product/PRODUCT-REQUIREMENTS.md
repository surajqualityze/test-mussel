# Product Requirements (PRD)

Requirement IDs (`R-<area>-nn`) are referenced by feature docs and by [ACCEPTANCE-CRITERIA](../09-development/ACCEPTANCE-CRITERIA.md). The phase column follows [FEATURE-ROADMAP](FEATURE-ROADMAP.md).

## 1. Public website

| ID | Requirement | Phase |
|---|---|---|
| R-WEB-01 | Pages: Home, About, Membership Plans, Trainers, Facilities, Programs, Blog (index + article), Contact, Free Trial / Enquiry, Login. | v1 |
| R-WEB-02 | Home sections in the order given in [PUBLIC-WEBSITE §3](../04-experiences/PUBLIC-WEBSITE.md). | v1 |
| R-WEB-03 | Plans page reads plans and prices from `membership_plans` (`is_public = true`). No prices are hardcoded in markup. | v1 |
| R-WEB-04 | Enquiry and free-trial forms create `leads` rows, with spam protection and a confirmation email. | v1 |
| R-WEB-05 | Full SEO: metadata, canonical, OG/Twitter, sitemap, robots, `HealthClub`/`LocalBusiness` JSON-LD, blog `Article` JSON-LD. See [SEO](../08-engineering/SEO.md). | v1 |
| R-WEB-06 | p75 mobile LCP < 2.5 s, INP < 200 ms, CLS < 0.1. | v1 |
| R-WEB-07 | Gym name, address, phone, hours and social links come from Gym Settings and render everywhere they appear (footer, contact, JSON-LD). | v1 |

## 2. Authentication and accounts

| ID | Requirement | Phase |
|---|---|---|
| R-AUTH-01 | Email + password sign-in for members and staff [C-12]. | v1 |
| R-AUTH-02 | Staff-created member accounts receive an email invitation to set a password [C-12, A-18]. | v1 |
| R-AUTH-03 | Password reset by email. | v1 |
| R-AUTH-04 | After sign-in, route by role: member → `/app`, staff → `/admin`. Someone holding both picks one. | v1 |
| R-AUTH-05 | App sessions are independent from gym attendance [C-23]. | v1 |
| R-AUTH-06 | Owner invites staff and assigns roles. | v1 |

## 3. Members

| ID | Requirement | Phase |
|---|---|---|
| R-MEM-01 | Create, edit, view, search (name, phone, email, `MH-` code) and filter (status, plan, expiring, balance due). | v1 |
| R-MEM-02 | Sequential `member_code` per gym, generated atomically and never reused [C-13, A-19]. | v1 |
| R-MEM-03 | QR credential generated on member creation [A-21]. | v1 |
| R-MEM-04 | Activate/deactivate. Deactivated members cannot sign in or check in. | v1 |
| R-MEM-05 | Member detail tabs: Overview, Memberships, Payments, Attendance, Workouts, Progress, Notes, Audit. | v1 |

## 4. Memberships

| ID | Requirement | Phase |
|---|---|---|
| R-MSH-01 | Plan types: monthly, quarterly, half-yearly, annual (1/3/6/12 calendar months) and custom (N months or N days). | v1 |
| R-MSH-02 | Sell, renew (queued after current expiry [C-10]), freeze [C-11], extend, cancel [A-27]. History is append-only. | v1 |
| R-MSH-03 | Status derived from dates and adjustments (see [GLOSSARY](GLOSSARY.md)). | v1 |
| R-MSH-04 | Grace period setting, default 0 [C-07]. | v1 |
| R-MSH-05 | Discounts: plan preset (any staff) or custom (owner) [A-22]. | v1 |

## 5. Offline payments

| ID | Requirement | Phase |
|---|---|---|
| R-PAY-01 | Record payment: member, membership, amount, date, method (cash/UPI/bank transfer/other), reference, notes. Partial payments allowed. | v1 |
| R-PAY-02 | Outstanding balance and payment status per membership and per member. | v1 |
| R-PAY-03 | Refunds and adjustments, owner-only [C-14]. Original rows are immutable. | v1 |
| R-PAY-04 | Printable receipt with sequential number [C-16, A-15]. | v1 |
| R-PAY-05 | Receptionist can create payments only. No edits, refunds or revenue views [C-14]. | v1 |

## 6. QR attendance (critical)

| ID | Requirement | Phase |
|---|---|---|
| R-ATT-01 | Camera scanner page with backend validation and an immediate result card. | v1 |
| R-ATT-02 | Manual search fallback with the same validation path. | v1 |
| R-ATT-03 | 60-second duplicate suppression [C-05]. | v1 |
| R-ATT-04 | Already-inside members show their open session and an explicit Check Out button [C-05]. | v1 |
| R-ATT-05 | One credit per member per gym day via a DB unique constraint [C-22]. | v1 |
| R-ATT-06 | Auto-checkout at closing time via `pg_cron` [C-24], marked `system_auto` [C-25]. | v1 |
| R-ATT-07 | Attendance corrections are audited (before/after, reason, actor). | v1 |
| R-ATT-08 | Live "currently inside" list and recent scans update in real time. | v1 |
| R-ATT-09 | History filters: today, yesterday, week, month, custom range, member, inside, checked out, auto-closed. CSV/XLSX export. | v1 |
| R-ATT-10 | Member sees own visits: date, in, out, duration, status. | v1 |

## 7. Member application

| ID | Requirement | Phase |
|---|---|---|
| R-APP-01 | Mobile-first PWA (installable) with floating glass bottom nav: Home, Workout, Progress, Attendance, Profile. Glass app drawer for everything else. | v1 |
| R-APP-02 | Home dashboard widgets listed in [MEMBER-APPLICATION](../04-experiences/MEMBER-APPLICATION.md). | v1 |
| R-APP-03 | Digital membership card with QR: view, download PNG, print card. | v1 |
| R-APP-04 | Workout library by muscle group, exercise detail, favourites. | v1 |
| R-APP-05 | Workout tracking: start, log sets (weight × reps), rest timer, complete, history, PRs. | v1 |
| R-APP-06 | Body metrics with charts. | v1 |
| R-APP-07 | Attendance and workout streaks (separate), weekly goal, badges. | v1 |
| R-APP-08 | In-app notifications and announcements. | v1 |
| R-APP-09 | Progress photos (private by default). | Phase 2 |
| R-APP-10 | Nutrition, water, diet plans. | Phase 2 |
| R-APP-11 | Monthly challenges. | Phase 2 |
| R-APP-12 | Trainer-assigned routines and trainer chat/notes. | Phase 2 |

## 8. Admin dashboard

| ID | Requirement | Phase |
|---|---|---|
| R-ADM-01 | Overview KPIs listed in [ADMIN-DASHBOARD](../04-experiences/ADMIN-DASHBOARD.md), all from live queries. | v1 |
| R-ADM-02 | Modules: Members, Memberships & Plans, Payments, Attendance (scanner, live, history), Exercises, Leads, Expenses, Reports, Notifications, Settings, Staff, Audit log. | v1 |
| R-ADM-03 | Light and dark themes [C-20]. | v1 |
| R-ADM-04 | Exports: members, payments, attendance, expenses, leads (CSV; XLSX). | v1 |
| R-ADM-05 | Trainer management. | Phase 2 |

## 8b. Trainer Portal, packages and bookings (2026-12-11)

| ID | Requirement | Phase |
|---|---|---|
| R-TRN-01 | Separate Trainer Portal with its own sign-in (username or email), account states (pending approval, suspended, inactive) [C-66] | Roadmap 4 |
| R-TRN-02 | Global, case-insensitive usernames with history; trainer changes need owner/admin approval [C-69] | Roadmap 0 |
| R-TRN-03 | Trainer–client relationships with history; trainers see only active clients | Roadmap 4 |
| R-TRN-04 | Availability (trainer proposes, owner approves), floor shifts (owner), time off | Roadmap 4 |
| R-TRN-05 | Trainer shift attendance by rotating staff QR; corrections by request [C-76] | Roadmap 4 |
| R-TRN-06 | PT package catalogue priced by owner/admin; request → offline payment → activation; 24 h rule on deactivation [C-68, C-73] | Roadmap 5 |
| R-TRN-07 | Session credits from an append-only ledger; exactly-once deductions [C-71] | Roadmap 5 |
| R-TRN-08 | Bookings: Pending → trainer confirms/declines; no overlaps; full status history [C-70] | Roadmap 6 |
| R-TRN-09 | Cancellation policy: ≥ 12 h free, < 12 h or no-show uses 1 credit, gym time zone [C-71] | Roadmap 6 |
| R-TRN-10 | Trainers recommend plans; members accept or decline [C-67] | Roadmap 7 |
| R-TRN-11 | Trainers never see earnings or financial analytics; owners see PT revenue and trainer performance [C-72] | Roadmap 4–7 |
| R-APP-12 (revised) | Trainer recommendations and trainer notes marked visible to the member; chat stays Future (Figma "Messages (future)") | Roadmap 7 |
| R-ADM-05 (revised) | Trainer management in the Admin Dashboard (directory, approval, clients, schedules, attendance, packages, pricing, performance) | Roadmap 4–6 |

## 9. Non-functional

| ID | Requirement |
|---|---|
| R-NFR-01 | WCAG 2.2 AA across all three experiences. |
| R-NFR-02 | Every permission enforced by RLS or a `SECURITY DEFINER` function. |
| R-NFR-03 | Daily automated backups plus a weekly off-site logical dump ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)). |
| R-NFR-04 | All timestamps stored as `timestamptz` (UTC). Business dates are computed in the gym's time zone. |
| R-NFR-05 | Money stored as `numeric(12,2)` INR. Never as floats. |
| R-NFR-06 | Scanner validate round trip < 1 s p95 on 4G. |
| R-NFR-07 | `prefers-reduced-motion`, `prefers-reduced-transparency` and `prefers-contrast` are honoured. |
