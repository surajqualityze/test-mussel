# Figma Design Inventory

> **Audit date:** 2026-12-16, read-only, through the Figma Plugin API (variables, styles, components, node properties and text) plus screenshots of representative frames. Nothing in the Figma file was changed.
> **File:** `zTX6ZmzmEANsNFMHAuZK7o` (https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o). Frame links: `…/design/zTX6ZmzmEANsNFMHAuZK7o/?node-id=<id with - instead of :>`.
> **Rule [C-81]:** Figma is the visual source of truth. Product rules (what a screen must do) still come from this specification; where Figma and a product rule disagree, the conflict is listed in §6 and is not silently resolved.

Exact values: [DESIGN-TOKENS](DESIGN-TOKENS.md). Component specs: [COMPONENT-LIBRARY](COMPONENT-LIBRARY.md). Screen map and build order: [SCREEN-FIGMA-MAP](../09-development/SCREEN-FIGMA-MAP.md). Code gaps: [FIGMA-IMPLEMENTATION-AUDIT](../09-development/FIGMA-IMPLEMENTATION-AUDIT.md).

## 1. What was inspected

| Page | Content | Inspected |
|---|---|---|
| **System Design** (0:1) | One frame "System Design" (2:2) containing only a heading text ("code structure"). No components, variables or screens. | Yes; nothing to document |
| **Product Screens** (12:2) | Six top-level sections (below) | Yes: every section, subsection and frame listed; components, variants and specs read; boards' text extracted |
| **Architecture** (381:51313) | 11 diagram frames (01 Architecture overview … 10 Implementation roadmap, plus 05b). Documentation, not UI. | Frame list only; covered by the Stage B docs |

Product Screens sections:

| Section | Subsections | Screens (approx.) |
|---|---|---|
| MEMBER APP (16:54) | 00 Foundations, 01 Components, 02 Authentication, 03 Home & App Drawer, 04 Workouts, 05 Progress · Attendance · Membership, 06 Profile · Settings · Notifications, 07 States, 08 Secure QR & Attendance, 09 Membership card, actions & benefits, 10 Streak & Milestones, 11 Insights, charts & motion, 12 White glass overview (approved), 13 Personal training | ~190 phone frames (393 × 852), incl. overlays, states and one full-scroll Home reference |
| TRAINER PORTAL (308:38173) | 00 Foundations & components, 01 Sign in & account states, 02 Home, 03 QR attendance, 04 Profile, 05 Clients, 06 Packages (read-only), 07 Schedule & availability, 08 Bookings, 09 Workouts, 10 Notifications & settings, 11 Tablet & desktop | ~125 phone frames + 11 tablet + 1 desktop (6 tablet added 2026-12-18, finalised; see SCREEN-FIGMA-MAP §2.1) |
| GYM ADMIN DASHBOARD (16:63) | 00 Foundations & Components, 01 Overview, 02 Members, 03 Memberships, 04 Payments (offline only), 05 Attendance & QR scanner, 06 Leads, 07 Workout management, 08 Reports & Analytics, 09 Staff management, 10 Gym settings, 11 Notifications, 12 Audit history, 13 Expenses, 14 Responsive, States & Prototype, 15 Trainers & personal training | ~200 frames: desktop 1440, tablet 768, phone 390, dark variants, scanner 1194 × 834 |
| PUBLIC WEBSITE (190:7168) | 00 Foundations & components, 01 Informational, 02 Support, 03 Legal & policy | Out of scope here (foundations read; tokens already match code) |
| SHARED SYSTEM STATES (190:7169) | 01 Error pages (401, 403, 404, 500, 503, offline, session expired; desktop + mobile), 02 Reusable state components & gallery | Yes |
| ARCHITECTURE & SECURITY REVIEW (42:2951) | Review matrix, spec conflicts, limitations, 12 diagrams | Frame list only (not visual design) |

Variable collections: **Member**, **Member · White glass core**, **Member · Prototype state** (prototype logic, not tokens), **Trainer**, **Admin** (Light/Dark), **Website**, **Scale**. Text styles: 50 (Member 22, Admin 10, Website 13… see DESIGN-TOKENS §6). Effect styles: 17 (Member 7, Admin 10). Paint styles: none (all colour is in variables).

## 2. Member App: "White glass over cinematic photos" (approved board 93:4916…)

| Category | Figma evidence |
|---|---|
| Visual identity | Full-bleed blue-graded athlete photo behind every screen (AI placeholders, "replace with licensed photo"), navy `#060B22` base, a lower-half navy scrim (30% → 70%), white glass cards (13–25%) with heavy background blur, thin white borders and a 1 px inner highlight. **White is the accent**; green `#3DFF6E` only for live states; orange `#FF8A3D` only for streaks. |
| Typography | **Plus Jakarta Sans** throughout (not Geist). Light 300 screen titles (30), SemiBold stats (44/36/24), Medium labels, Regular 14 body. Overlines uppercase with +8% tracking. |
| Colour | `member/*` and `core/*` variables (DESIGN-TOKENS §2). Status tints with dedicated on-tint text colours. |
| Layout | 393 × 852 phone frames, 16 px gutters (361 content), vertical rhythm 10–14 inside sections and 36 between Home sections; status bar 54, home indicator 34. No tablet or desktop frames. |
| Components | Button (Primary white pill with trailing circle, White, Secondary glass, Ghost, Danger), Icon button / Icon circle (44, 32), Chip, Status pill (black pill), List row, Text field, Segmented control, Toggle, Toast, App Drawer (12 variants), Bottom bar dock, Membership card (3 tiers × front/back), Streak capsule, Milestone badge (6 belt levels), PT package summary (6 states), Divider, 56 custom 24 px icons. |
| Navigation | **No tab bar.** A floating dock (Launcher · current-section pill · QR) opens a glass **App Drawer** with six primary destinations (Home, Workouts, Progress, Attendance, Membership, Profile) plus Personal training, Exercise library, Workout history, Streaks & milestones, Settings. Back chevrons on drill-ins. |
| Interactions | Selected = white fill + black text; unselected = 13% glass. Overlays (configure exercise, log set, rest timer, options, finish, paused, sign out) as bottom sheets with radius 28 and navy scrim. Variable-driven prototype for exercise selection and weekly schedule. Motion board (68:4642) with reduced-motion alternatives. |
| Responsive | Phone only in Figma. |
| Assets | AI-generated placeholder photography (Sign in, Home hero, Workout details), custom 24 px line icon set, belt-colour milestone badges, share-card themes (Midnight, Glass, Gold). |

## 3. Trainer Portal: Member language without the photo

| Category | Figma evidence |
|---|---|
| Visual identity | Navy `#060B22` base with two radial ambient lights (blue `#2457C5` 42%, warm `#FF8A3D` 10%) instead of a photo; white glass cards; white pill actions; floating 5-tab bar. Dark only. Decisions board 315:39316 confirms "Member App's dark photo language … Not the Admin shell". |
| Typography | Member text styles (Plus Jakarta Sans), e.g. "Good morning, **Kavya**" (Light + SemiBold). |
| Colour | All Member/core tokens + Trainer collection: info, ambient lights, near-solid sheet `#0C1433` 96%, slot-booked, QR plate, 8 category accents used only on session counts and dots. |
| Layout | Phone 393 × 852, content padding 8/16/124/16 with 14 gap (Home); tablet 1194 × 834 and 834 × 1194; desktop 1440 × 900 with rail + day column + requests column. |
| Components | Reused: Button, Primary button, Chip, Icon button, Text field, Toggle, Toast, status bar, icons, styles. New: Trainer/Tab bar (5), Trainer/Slot (5 states), Trainer/Package card (Single/Buddy × priced/not configured), Trainer/Client card (5 statuses), Trainer/Duration selector. |
| Navigation | Tab bar Home · Clients · Schedule · Workouts · Profile (selected tab = white pill, black SemiBold 12 label). Tablet/desktop: vertical rail 82 wide, radius 32, same destinations. |
| Interactions | Sheets for every secondary action (sort, filter, decline, suggest time, mark complete/no-show, notes, time off); confirm/decline pairs (white primary + glass secondary); pending = amber outline. |
| Responsive | Phone (all), tablet (Home, Clients + profile, Packages, Schedule + requests, Workouts), desktop (Schedule + requests only). |
| Assets | AI-generated trainer photos ("demo only"), fictional demo cast. |

## 4. Admin Dashboard: "Minimal Navy & Frosted White" (board 288:38141)

| Category | Figma evidence |
|---|---|
| Visual identity | Bright, solid, quiet: ~80% white and pale blue-grey, 15% navy and dark neutral, 5% blue/cyan/teal highlight. Supersedes "Premium Blue Glass" and the older lime admin. Navy derived from the Member base. Soft-lift cards (radius 20), pill segments, soft-blue selected states. One dark navy hero band per Overview (unique visitors + hourly chart). |
| Typography | Geist and Geist Mono (unchanged from code). 10 text styles; KPI values SemiBold 28, page title 32. |
| Colour | `admin/*` Light and Dark modes (DESIGN-TOKENS §4) with measured contrast table. Primary = solid navy (light) / near-white (dark). Destructive = solid red, never navy. |
| Layout | 1440 desktop: floating sidebar 264 (inset 12, radius 20), top bar 64, content 1128 on a 12-column grid, 24 between regions, 16 between cards. 768 tablet: 72 px rail. 390 phone: top bar + off-canvas menu. |
| Components | 51 icons (20 px), Button (4 kinds × 3 states × 2 sizes), Icon button, Badge (6 tones), Avatar (S/M/L), Segment item, Tab, Toggle, Checkbox, Nav item, Search field, Filter chip, Form field (input/select/textarea × 4 states), Table cell (6 types), Person cell, Pagination, Toast, KPI card, Card header, Page header, Empty state, Loading skeleton, Error state, Confirmation dialog, Modal header/footer, Drawer header, Dropdown menu, Date range, Sidebar (owner/receptionist × expanded/rail), Top bar (desktop/phone). Dark component board 271:33277. |
| Navigation | Grouped sidebar. Owner: Front desk (Overview, QR Scanner, Attendance) · People (Members, Leads, Staff, Trainers) · Business (Memberships, PT packages, Payments, Expenses, Reports & Analytics) · Content (Exercise Library, Workout Plans) · System (Notifications, Audit History, Gym Settings). Receptionist: Overview (operational), QR Scanner, Attendance, Members, Leads, Memberships (lookup, sell, renew), Payments (record only). Owner lands on Overview, receptionist on QR Scanner. Top bar: breadcrumb, search (members, codes, phone; ⌘K hint), theme toggle, notifications, account. |
| Interactions | List → drawer (440) → full profile page with tabs; confirmation modals for destructive and financial actions; frosted (blur 6–8, 96–97%) only on floating layers; focus ring 3 px `#2457C5` 90%. |
| Responsive | Desktop for every module; tablet + phone for each module's main list and its drawer/sheet; dark variants for the main screen of each module. |
| Assets | Avatars as initials on soft blue, no photography, heatmap and slate/cyan charts. |

## 5. Shared vs experience-specific

| Element | Shared | Member | Trainer | Admin |
|---|---|---|---|---|
| Spacing base (4 px) and `Scale` variables | ✓ | | | |
| Navy `#060B22` | ✓ (member base = admin navy-950) | | | |
| Motion durations and reduced-motion rules | ✓ | | | |
| Shared error pages and `State/Message`, `State/Skeleton card` (website + admin light) | Website + Admin | Member has its own glass state screens (07 States) | Own states | |
| Font | | Plus Jakarta Sans | Plus Jakarta Sans | Geist / Geist Mono |
| Colour, glass, effects | | White glass | White glass + Trainer collection | Admin collection |
| Primary button | | White pill, trailing black circle | Same | Navy, radius 10 |
| Navigation | | Dock + App Drawer | Tab bar / rail | Sidebar + top bar |
| Icons | | 24 px custom set | Member set | 20 px admin set |

Member and Trainer share components by design (Trainer reuses Member components); Admin shares nothing visual with them except navy and spacing. Do not unify them.

## 6. Unresolved design questions [Open]

| ID | Question | Where |
|---|---|---|
| FQ-01 | Does the lime logo dot (C-20) survive? The Member and Trainer sign-in use an "MH" brand mark; Admin uses a navy "M" tile. No lime appears in Member, Trainer or Admin frames. | BRAND-IDENTITY, C-20 |
| FQ-02 | Member screens rely on full-bleed photos, but C-03 forbids shipping AI placeholders and no licensed photos exist. What does the app show until then: navy + ambient light (the Trainer recipe), or a licensed photo set? | MEMBER-APPLICATION §7 |
| FQ-03 | No Member tablet/desktop frames. Keep the specified centred phone column (480 max) on a navy canvas? | RESPONSIVE-DESIGN |
| FQ-04 | **Answered 2026-12-16 [C-85]: the Figma dock and menu ship.** Member navigation in Figma (dock + drawer) replaces the specified 5-tab bottom nav + QR FAB, which is already built (F4.1). Confirm the Figma model before rebuilding the shell. | MEMBER-APPLICATION §2–3, C-62 |
| FQ-05 | `member/blue-600` holds white 50%. Rename or delete in Figma. | DESIGN-TOKENS §2.2 |
| FQ-06 | The drawer panel and bottom sheets use 35% glass, above the board's own 25% maximum. Accept 35% for sheets/drawer, or lower it? | GLASSMORPHISM |
| FQ-07 | Admin variables `glass-highlight`, `glow`, `neu-light`, `ambient-1/2` are all 0% alpha. Delete from Figma? | DESIGN-TOKENS §4 |
| FQ-08 | `admin/chart-area`: board text says blue, variable is cyan. Variable assumed correct. | DESIGN-TOKENS §4 |
| FQ-09 | Duplicate text styles `Member/glass-*` vs `Member/app-*`. One set should go. | DESIGN-TOKENS §6.1 |
| FQ-10 | Figma blur radii (24/40/48, admin 6/8) need browser calibration. | DESIGN-TOKENS §7 |
| FQ-11 | Admin table rows: board says 52, component is 56. | DESIGN-TOKENS §8 |
| FQ-12 | Admin card padding: board says 24, KPI component uses 18/20. | DESIGN-TOKENS §8 |
| FQ-13 | Spec features with no Figma frame: admin command palette (only a ⌘K hint in search), keyboard shortcuts, admin Announcements, member Goals / Personal records / Body metrics as separate screens, Achievements beyond streak milestones. Keep the product rule; design the UI before building. | ADMIN-DASHBOARD §5, MEMBER-APPLICATION §2 |
| FQ-14 | Admin nav labels differ from the code and spec ("QR Scanner" vs "Scanner", "Workout Plans" vs "Templates", "Audit History" vs "Audit log", Plans folded into Memberships, Staff moved to People, Trainers/PT packages added, Notifications under System). Figma labels assumed to win. | ADMIN-DASHBOARD §2 |
| FQ-15 | Frames marked "superseded" (23:1056 Membership QR card, 26:1958 Membership) and "static reference" overlays stay in the file; build from the replacements listed in SCREEN-FIGMA-MAP. | — |

## 7. Limitations of this audit

- **Present mode / prototype flows were not run** (needs a Figma sign-in in a browser). Interactions are documented from frame names, overlays, variables and the motion board, not from playing the prototype.
- Hover states exist as variants only for Admin components (Button, Icon button, Nav item). Member and Trainer components have no hover variants (touch-first); focus-visible states are not drawn for Member/Trainer at all. Focus rules therefore come from [ACCESSIBILITY](../08-engineering/ACCESSIBILITY.md).
- Screenshots were taken of representative frames only (Member Home full scroll, Trainer Home full scroll, Admin Owner Overview, Trainer desktop schedule). All other frames were read structurally (names, sizes, variables, styles), not visually checked one by one.
- Website pages were not audited beyond their foundations; the website is already built and its tokens match.
- The Figma file is not published as a library; `search_design_system` was not used. Components were read from the canvas.
