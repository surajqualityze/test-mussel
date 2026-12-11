# Admin Dashboard

Surface: `data-surface="admin"`, light and dark [C-20] · References 9–10 · Desktop-first, tablet-critical (reception), phone-capable

## 1. Goals
1. Reception processes arrivals, registrations and payments quickly and correctly.
2. The owner understands the business at a glance and can verify any number.
3. Every action is permission-checked and auditable.

## 2. Navigation (sidebar groups)

| Group | Items | Visible to |
|---|---|---|
| — | Overview | Owner, Receptionist (operational view) |
| Front desk | Scanner · Attendance | Owner, Receptionist |
| People | Members · Leads | Owner, Receptionist |
| Business | Memberships · Plans · Payments · Expenses · Reports | Memberships: both; Reports: both (Receptionist: operational reports only, `reports.operational`; money reports need `reports.financial`, Owner) [C-59]; Plans/Payments ledger/Expenses: Owner |
| Content | Exercises · Templates · Announcements | Owner (Trainer P2: Exercises, Templates) |
| System | Settings · Staff · Audit log | Owner |

Top bar: page title + breadcrumb, ⌘K command palette, theme toggle, notifications, profile menu (switch to member app if dual role, sign out). The gym switcher slot is reserved (multi-gym Future).

Default landing: Owner → Overview; Receptionist → **Scanner** (their primary tool). Until F7 builds the scanner, `/admin/scanner` is a "coming soon" screen and the Scanner nav item is disabled [C-59].

## 3. Overview

### Owner layout (desktop, 12-col)
1. **Header row:** "Good morning, Ravi" · date · range control (Today / 7D / 30D / MTD / Custom) affecting the trend tiles.
2. **Hero metric (ref 10 style, one per page):** Today's unique visitors as a large dot-matrix numeral with a live "Inside now" sub-count and a mini hourly bar chart (today vs average weekday).
3. **KPI grid** (StatCards, each linking to rows):
   - Members: Total members · Active members · New members (range) · Expiring soon · Expired · Frozen
   - Attendance: Monthly attendance (credits MTD) · Avg visits/member · Sessions today
   - Money (owner only): Collections MTD · Expenses MTD · Estimated profit MTD · Outstanding balances
   - Retention: Renewal rate (last complete month) · Churn
4. **Charts row:** Revenue by month (12M columns, net) · Active members trend (line) · Peak hours heatmap (30D).
5. **Action lists:** Expiring this week (with Renew/Call) · Balances due · New leads / follow-ups due · Recent scans.

### Receptionist layout
Same shell without the money tiles, revenue chart and profit; adds a prominent **Open scanner** card and "New member" shortcut.

All values come from `admin_overview` and report functions ([BUSINESS-ANALYTICS](../05-features/BUSINESS-ANALYTICS.md)) [C-27].

## 4. Module pages

| Page | Key UI | Spec |
|---|---|---|
| Scanner | Camera + result card + manual search + recent scans | [QR-ATTENDANCE §4](../05-features/QR-ATTENDANCE.md) |
| Attendance | Inside now / Today / History tabs, KPI strip, corrections, export | QR-ATTENDANCE |
| Members | DataTable + filters + slide-over quick view + detail page with tabs | [MEMBER-MANAGEMENT](../05-features/MEMBER-MANAGEMENT.md) |
| Leads | List/board, follow-ups | [LEADS](../05-features/LEADS-AND-ENQUIRIES.md) |
| Memberships | Views: All · Active · Expiring · Expired · Frozen · Upcoming; sell/renew flows | [MEMBERSHIPS](../05-features/MEMBERSHIPS.md) |
| Plans | Plan cards editor | MEMBERSHIPS |
| Payments | Ledger, daily close, refunds/reversals/waivers | [OFFLINE-PAYMENTS](../05-features/OFFLINE-PAYMENTS.md) |
| Expenses | List, add, categories | [EXPENSES](../05-features/EXPENSES.md) |
| Reports | Revenue · Memberships · Retention · Attendance · Expenses & Profit · Leads | BUSINESS-ANALYTICS |
| Exercises / Templates | Library management, template builder | [WORKOUT-LIBRARY](../05-features/WORKOUT-LIBRARY.md), [WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md) |
| Announcements | Composer with phone preview | [NOTIFICATIONS](../05-features/NOTIFICATIONS.md) |
| Settings / Staff / Audit | | [GYM-SETTINGS](../05-features/GYM-SETTINGS.md), [AUTHORIZATION](../06-architecture/AUTHORIZATION-AND-PERMISSIONS.md), [AUDIT-LOGS](../05-features/AUDIT-LOGS.md) |

## 5. Patterns
- **List → slide-over → full page:** clicking a row opens a 440 px slide-over with summary and primary actions; "Open full page" for depth (ref 9). URL updates (`?member=…`) so slide-overs are linkable and the back button closes them.
- **Filters** in one row above tables, as chips with popovers; active filters summarised; "Clear all". URL-synced.
- **Bulk actions** only: export, notify (announcement to selection), Phase 2 assign trainer.
- **Inline money and status:** amounts tabular right-aligned; status pills with icon.
- **Command palette (⌘K / Ctrl K):** search members (name/code/phone), jump to pages, run actions ("Record payment for…", "Open scanner", "New member").
- **Keyboard:** `g o` Overview, `g s` Scanner, `g m` Members, `n` New (contextual), `/` search, `?` shortcuts help.
- **Empty states** with a single next action (e.g., "No plans yet. Create your first plan").
- **Confirmation:** AlertDialog for destructive or financial actions; type-to-confirm for refunds > ₹10,000, cancellations, QR regeneration and anonymisation.

## 6. Visual language
Neutral layered surfaces, minimal borders, soft shadows (light) / lighter surfaces (dark), restrained neumorphism on KPI tiles, glass only for top bar, palette and slide-over chrome ([GLASSMORPHISM](../03-design-system/GLASSMORPHISM.md)). Lime marks primary actions, selection and the "now" indicator; status colours are separate. One hero visual per page. Charts per [DATA-VISUALIZATION](../03-design-system/DATA-VISUALIZATION.md).

## 7. Responsive
[RESPONSIVE-DESIGN §Admin](../03-design-system/RESPONSIVE-DESIGN.md). The reception tablet in landscape is a first-class layout for Scanner, Members and Record payment.

## 8. Acceptance criteria
- [ ] AC-ADM-01: Every module page renders correctly in light and dark (visual regression), with no hardcoded colours.
- [ ] AC-ADM-02: Receptionist navigation shows only permitted items, and direct URL access to owner pages returns a 403 page (and the data APIs refuse).
- [ ] AC-ADM-03: Every KPI tile links to a filtered list with a matching count.
- [ ] AC-ADM-04: ⌘K finds a member by code in ≤ 300 ms after typing stops.
- [ ] AC-ADM-05: All flows are keyboard-complete; focus is visible on every control in both themes.
- [ ] AC-ADM-06: At 768×1024 landscape, the scanner, member search and record-payment flows need no horizontal scrolling.

## 9. Trainers and personal training (2026-12-11)

Figma "Admin · 15 Trainers & personal training" (owner tools for the Trainer Portal) is the design. Modules: Trainers directory; trainer detail tabs (Overview, Clients, Schedule, Bookings, Packages, Attendance, Performance); add/edit trainer; approve, suspend, deactivate; assign and reassign clients; PT package catalogue, rules and price editing (owner/admin only, C-72); deactivate package (24 h rule for waiting requests, C-73); desk view "PT packages waiting for payment" and "Record PT payment" for receptionists (no revenue totals). Trainer earnings and PT revenue appear only to the owner (and admin, Q-18). The receptionist sees trainer schedules and scans trainer shift QR codes but cannot edit trainers. Scanner gains a "Staff shift" mode (QR-ATTENDANCE §13).
