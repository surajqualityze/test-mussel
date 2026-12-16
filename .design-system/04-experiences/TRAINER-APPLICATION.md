# Trainer Portal (experience)

Feature rules: [TRAINER-MANAGEMENT](../05-features/TRAINER-MANAGEMENT.md), [TRAINER-PACKAGES](../05-features/TRAINER-PACKAGES.md), [BOOKINGS](../05-features/BOOKINGS.md). Design: Figma "TRAINER PORTAL" section (11 subsections, approved by the owner 2026-12-11).

> **Rewritten 2026-12-11 [C-66].** Trainers no longer use the Admin shell. The Trainer Portal is the fourth experience: a separate, mobile-first app in the Member App's dark photo language, sharing the same backend, identity and data model [C-75]. Route group `(trainer)` at `/trainer/*` [Proposed, SA-02]. Not built yet.

## Approach
Phone-first (one-handed, 44 px targets), with tablet and desktop layouts for schedule-heavy work. Dark only, like the Member App. Navy base, blue and restrained warm ambient light, white glass cards, white pill actions, floating tab bar. Trainer-specific tokens live in the Figma "Trainer" collection (info, info-tint, ambient-blue, ambient-warm, sheet, slot-booked, qr-plate, category accents `cat-*`).

## Navigation
Tab bar: **Home · Clients · Schedule · Workouts · Profile**. Tablet uses a rail with the same destinations. Notifications, settings, help and legal open from Home and Profile. Default landing: Home.

## Screens (Figma subsections)
| # | Area | Screens |
|---|---|---|
| 01 | Sign in and account states | Sign in (username or email, SA-09), invalid credentials, not a trainer account (pointer to the right app), forgot/reset password, choose username (taken, invalid, available), pending approval, suspended, inactive, session expired |
| 02 | Home | Today's sessions, shift status, requests waiting, clients needing attention; checked-in, no clients, no sessions, loading, error |
| 03 | QR attendance | Shift check-in pass, check-out pass, expired, checked in/out, invalid, already in/out, scanner unavailable, network error, history, correction request |
| 04 | Profile | Profile, edit, add certification, member preview, my activity (no earnings) |
| 05 | Clients | List, search, filters (Expiring), empty/loading/error, sort; client profile states (active, Buddy, expiring, no sessions left, completed, no active package); booking history; notes; request booking change; contact |
| 06 | Packages (read-only) | Overview, Single, Buddy, duration filter, details, session breakdown (ledger), empty, active/expiring/completed |
| 07 | Schedule and availability | Day, week, day off, loading, error; weekly hours, edit hours, conflicts, open slots preview, time off |
| 08 | Bookings | Requests, request detail (all checks pass, Buddy, can't confirm, clash), confirmed, decline, suggest another time, upcoming, ready to close, no check-in, complete, no-show, trainer cancel, past (no-show, late cancellation) |
| 09 | Workouts | Templates (library, detail, edit), add exercise, recommend to a client, recommendations (waiting), client log, logs not shared, live session |
| 10 | Notifications and settings | Notifications, empty, messages (future), settings, sign out, help and legal |
| 11 | Tablet and desktop | Tablet home, clients + profile, packages, schedule + requests, workouts; desktop schedule + requests |

## Member-side counterparts
Member App drawer item **My trainer** and PT screens: trainer card, package and balance, bookings (Pending / Confirmed / Cancelled late), plan recommendations to accept or decline. The Member App never shows "Assigned by" a trainer for a plan the member didn't accept [C-67].

## Visual (Figma, synced 2026-12-16 [C-81])
Member App language, not Admin tokens. Tokens: [DESIGN-TOKENS §2–3](../03-design-system/DESIGN-TOKENS.md); components: [COMPONENT-LIBRARY §2–3](../03-design-system/COMPONENT-LIBRARY.md); screens: [SCREEN-FIGMA-MAP §2](../09-development/SCREEN-FIGMA-MAP.md).

- **Canvas:** navy `#060B22` with two radial ambient lights (`trainer/ambient-blue` `#2457C5` 42%, `trainer/ambient-warm` `#FF8A3D` 10%); no photo behind screens.
- **Material and type:** Member white glass and Plus Jakarta Sans text styles. Sheets are near-solid `trainer/sheet` (`#0C1433` 96%) over a 62% navy scrim, unlike the member's 35% glass sheets.
- **Colour jobs:** category accents `trainer/cat-*` only on session counts and dots; `trainer/info` chips for neutral notices; pending bookings amber-outlined (`member/warning`).
- **Layout:** phone 393 with 16 px gutters and a floating 5-tab bar (361 × 64, selected tab white); tablet (1194 × 834, 834 × 1194) and desktop (1440) use an 82 px rail (radius 32) with columns (desktop schedule: day column 680 + requests column 592).
- **Components:** Member Button, Chip, Icon button, Text field, Toggle, Toast reused; new Tab bar, Slot (Available, Selected, Booked, Unavailable, Pending), Package card, Client card, Duration selector.

Contrast tokens `member/warning-on-tint` and `member/danger-on-tint` are used on tinted chips (Phase 7 contrast pass: 0 failures of 4,457 checked texts against the dark base; photo highlights not measured).

## Acceptance criteria
- [ ] AC-TRX-01: A trainer account can open only `/trainer/*`; `/admin/*` and other members' data return 403/redirect; checked on the server, not only in navigation.
- [ ] AC-TRX-02: Confirming a booking shows it in the member's app as Confirmed in the next read (Realtime or refresh).
- [ ] AC-TRX-03: Trainer screens are usable one-handed on a 390 px phone.
- [ ] AC-TRX-04: No screen in the portal shows earnings, revenue or editable prices.
