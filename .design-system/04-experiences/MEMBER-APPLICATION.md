# Member Application

Surface: `data-surface="member"` (dark only, v1) · Primary reference 5; supplementary 6–8 · Mobile-first installable PWA at `/app`

## 1. Goals
1. Get through the desk fast (QR one tap away, always).
2. Know what to train today and log it effortlessly.
3. See progress and keep streaks.
4. Know membership status without asking reception.

## 2. Information architecture

**Bottom nav (5):** Home · Workout · Progress · Attendance · Profile, plus the **QR button** (FAB) beside the nav.
**App drawer (glass):** Membership & card · Workout library · Workout history · Personal records · Body metrics · Achievements · Goals · Notifications · Announcements · Settings · Help · Sign out. Phase 2: Nutrition · Progress photos · Challenges · My trainer.

| Route | Screen |
|---|---|
| `/app` | Home dashboard |
| `/app/card` | Full-screen QR membership card |
| `/app/membership` | Membership details, renewal history, payments |
| `/app/workout` | Today, plan, start; `/app/workout/session/[id]` logger; `/app/workout/history` |
| `/app/library`, `/app/library/[category]`, `/app/library/exercise/[slug]` | Library |
| `/app/progress` | Body / Strength / Consistency |
| `/app/attendance` | Visits calendar and list |
| `/app/profile` | Profile, goals, settings, privacy |
| `/app/achievements`, `/app/notifications`, `/app/announcements` | Drawer destinations |

## 3. Shell
> **Built 2026-12-16 [C-85]:** the tab bar, QR FAB and top-bar menu below are replaced by the Figma dock and menu (component set 20:1161, open 20:597). The text below is kept for history.
>
> - **Dock** (every member route, fixed 20 px above the safe area, centred): launcher key · current section (icon and name, "You are in …" for screen readers) · Check-in QR link (`/app/qr`). Hidden for an inactive membership, which shows its own Sign out.
> - **Menu** (launcher, loaded on first press): modal dialog named after the member, with member code and status; six tiles (Home, Workouts, Progress, Attendance, Membership, Profile; the current one marked `aria-current`); links Personal training, Exercise library, Workout history, Streaks & milestones, Settings; Sign out (D-F5-2). Closes on Escape, the scrim, the close key or any navigation; focus returns to the launcher; reduced motion turns the entrance off.
> - **Headers:** Home has its own top row (avatar → Profile, streak capsule → Streaks & milestones, bell → Notifications) and no title bar; other screens keep a title header in a 480 px column.
> - **Not built yet:** each unbuilt destination opens `/app/<section>` with a "Not built yet" card and Back to Home (progress, attendance, membership, profile, training, library, history, streaks, settings, notifications, insights, schedule, qr). Unknown sections show the not-found page.
- **Top bar** (56 px + safe area): menu (drawer) left; screen title or greeting; right: notifications bell, and on Home a **"Today ⌄"** scope chip where relevant (ref 5). Transparent at top, glass after scroll with edge blur.
- **Content:** single column, 16 px gutters, cards radius 20, 12–16 px gaps; bottom padding clears the nav.
- **Bottom nav + QR FAB:** [COMPONENT-SYSTEM §3](../03-design-system/COMPONENT-SYSTEM.md).
- **Page transitions:** tab switches cross-fade (150 ms) without slide (tabs are peers); drill-in screens slide from right 24 px + fade (250 ms spring, no bounce); back reverses. Implemented with Motion `AnimatePresence` on the route segment, or same-document View Transitions where supported [Proposed].

## 4. Home dashboard (top to bottom)

| Block | Content | Notes |
|---|---|---|
| Greeting | "Good evening, Meera" + date | `app-title` |
| Membership status strip | Status pill + "Valid until 14 Feb · 73 days left"; grace/expiring in amber with "Renew at reception"; expired in red | Taps to Membership |
| Live attendance | "Checked in · 7:42 am · 48 min" (open session) or "Last visit: yesterday" | Realtime |
| **Hero: Today's workout** | Ref 5 hero card: blurred motion photo, `app-hero` title ("Push day"), meta (est. 50 min · 5 exercises), white pill **Start workout** (or **Resume**) | One hero per screen |
| Streaks row | Gym streak card + Workout streak card | [STREAKS](../05-features/STREAKS-AND-ACHIEVEMENTS.md) |
| Weekly goal | Ref 6 "balance" slider metaphor or CapsuleMeter: "2 of 3 workouts this week" | |
| Weekly activity | 7-day bars: workouts completed (cyan) with attendance dots underneath (separate encodings) | |
| Monthly visits | Dot-matrix number "14" visits this month + mini calendar heat strip | Credits |
| Fitness progress | MetricRow: weight latest + delta; link to Progress | |
| Recent achievements | Horizontal row of up to 5 badges | |
| Announcements | Pinned announcement card (if any) | |
| Notifications | Bell badge (not a block) | |

Loading: skeletons per block; each block loads independently (Suspense boundaries) so one slow query doesn't blank the page.

**Rebuilt to Figma 2026-12-16 [C-85]** (23:519, full scroll 142:5641, no plan 23:1109), on the White Glass surface over the athlete photo: top row; greeting with the date and an "In the gym · since …" pill while checked in; Today's workout card (plan day, Start Workout, Choose another workout, Edit my schedule; "Train anything you like" without a plan; rest days); At a glance (workouts this week, visits this month, days left on the membership); This week (ring, seven day marks, minutes, last workout, last visit); Workouts per week (8 weeks against the target); Fitness progress (last 4 weeks against the 4 before); Attendance (visits, open days attended, day streak); Shortcuts with the streaks banner. Every card reads the same services (`src/features/member/data.ts`, figures in `src/features/member/home-stats.ts`), so the counts agree. Workout figures need logged workouts, which the demo seed has none of: they show 0 and the empty states (D-F5-1). Loading skeletons, a retryable error per card, and "Try again" if the lower half fails to download. Tablet and desktop are adaptations (D-F5-4): from 768 px the greeting sits bottom-left and the cards in a right-hand column; from 1024 px the photo covers the right 62 % and fades into navy; the lower sections run in two columns. The paragraph below describes the earlier C-62 build.

**Phase 1A build (F4.2.1, C-62).** Built from live demo data: greeting, membership status strip (expiring ≤ 7 days, a queued renewal shown instead of "Renew at reception"), live attendance, gym streak (`progress.memberStreaks`), this week (Mon–Sun, closed days hatched) and visits this month. The workout hero shows the same plan day for today as the Workout tab (WT-7), or "No plan yet" when the gym hasn't assigned a plan (2026-12-11: it was a fixed empty state from F4.2.1, which contradicted the Workout tab once F4.2.2b shipped). **Not shown until their data exists:** the workout streak card, weekly goal, workout bars, fitness progress, achievements, announcements and the bell badge. No "Today ⌄" scope chip (nothing to scope yet). Each block loads and fails on its own, with "Try again". **Phase 1B optimization:** closed days for the week and month grids come from one `gym.dayHours` call per date (about 37 local calls, acceptable for the demo); with Supabase this becomes a single range read of weekly hours plus overrides.

## 5. QR membership card (`/app/card`)
- Opens from the FAB as a full-screen sheet (drag down to dismiss).
- **White panel** with the QR (≥ 260 px, EC level M, quiet zone), member name, `MH-` code, plan and valid-until, status pill. A teal gradient card frame with the MH monogram surrounds it.
- Screen brightness can't be set by the web; the UI goes white-on-white around the QR to maximise contrast and requests Wake Lock while open.
- Actions: **Download** (PNG 1080×1350), **Print card** (CR80 layout), **Add to home screen** hint.
- Offline: the last fetched token is cached in IndexedDB so the QR shows without network (the server still validates at scan). The cache is cleared on sign-out and replaced when a `my-qr` realtime event or app focus finds a newer credential.
- If membership is expired: the QR still displays (scan will show the reason at the desk), with a banner "Membership expired on 12 Nov."

## 6. Other screens
- **Membership:** current plan card with term progress bar (SegmentedBar), start, expiry, days left, status, freeze info; Renewal history timeline; Payments list with receipt links [A-14] (outstanding balance hidden pending Q-07).
- **Workout:** [WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md). Logger is full-height, bottom nav hidden while scrolling down, rest timer capsule.
  - **Phase 1A build (F4.2.2b, C-65).** `/app/workout`: a workout in progress first (resume banner), then today's plan day as the hero (WT-7) and the whole plan, or "No plan yet". `/app/workout/day/[planDayId]`: the day's exercises in order with sets × reps, rest and notes. `/app/workout/day/[planDayId]/exercise/[exerciseId]`: exercise detail with that day's target. Start and Resume are visible but disabled until the logger (F4.2.2c). Drill-in screens keep the Workout tab active and title. Not yet: "Repeat last workout", "From library", "Empty workout" (D6), page-transition motion.
- **Library:** [WORKOUT-LIBRARY](../05-features/WORKOUT-LIBRARY.md).
- **Progress:** [FITNESS-PROGRESS](../05-features/FITNESS-PROGRESS.md).
- **Attendance:** month calendar with credited days filled cyan (closed days hatched), list of sessions (date, in, out, duration, status: "Completed", "Auto checked out at closing", "Inside now"). Summary: visits this month, average duration (completed visits only), gym streak.
- **Profile:** photo, name, code, contact (editable fields per MM-5), weekly goal, notification preferences, privacy (download my data, Phase 2 delete request), app version, sign out.

## 7. Visual language (Figma, approved: "White glass", synced 2026-12-16 [C-81])
Figma section **MEMBER APP** (16:54), approved overview 93:4917–96:4935, visual direction board 68:4691, motion board 68:4642. Tokens: [DESIGN-TOKENS §2, §6.1, §7.1](../03-design-system/DESIGN-TOKENS.md); components: [COMPONENT-LIBRARY §2](../03-design-system/COMPONENT-LIBRARY.md); screens: [SCREEN-FIGMA-MAP §1](../09-development/SCREEN-FIGMA-MAP.md).

- **Canvas:** navy `#060B22` with a full-bleed, blue-graded athlete photo behind every screen and a lower-half navy scrim (30% → 70%). Until licensed photos exist (C-03) the fallback is open (FQ-02).
- **Material:** white glass cards, 13% base / 16% raised / 20% floating / 25% strong (drawer and sheets 35%), heavy background blur, 1 px white border (22–28%), 1 px inner highlight. Radii 18–32 (cards 20–24, Home hero and drawer 32, sheets 28 top corners).
- **Colour jobs:** white is the accent (primary buttons are white pills with black text and a trailing black arrow circle); green `#3DFF6E` only for live states; orange `#FF8A3D` only for streaks; amber/red for warning/danger with dedicated on-tint text colours. One accent per region; one glow per screen at most.
- **Type:** Plus Jakarta Sans. Screen titles Light 300 / 30 px, often mixed with a SemiBold word ("Your **schedule**"); stats SemiBold 44/36/24; body Regular 14; overlines uppercase +8%.
- **Data:** white for met, 20% white track for not yet, dashed for partial; no categorical chart colours.
- **Navigation (Figma):** floating dock (Launcher · current-section pill · QR) and a glass App Drawer with six primary tiles (Home, Workouts, Progress, Attendance, Membership, Profile) plus Personal training, Exercise library, Workout history, Streaks & milestones, Settings. This differs from §2–3 (5-tab bar + QR FAB, already built); which one ships is open (FQ-04).
- **Superseded wording, kept for history:** "Hero numbers dot-matrix/mono; segmented bars and capsules for progress; thin cyan line charts; photography blurred behind hero cards only; everything else solid teal surfaces. No lime except the logo dot [C-20]." This describes the implemented pre-Figma code.

## 8. PWA
- `manifest.webmanifest`: name "MuscleHub", short_name "MuscleHub", `start_url: /app`, `display: standalone`, `background_color: #050B0C`, `theme_color: #050B0C`, icons 192/512 + maskable, shortcuts: "Show my QR" (`/app/card`), "Start workout".
- Service worker: app-shell and static assets cache-first; API never cached except the QR token (IndexedDB) and library pages (stale-while-revalidate); offline fallback page.
- Install prompt: a gentle card on the 2nd visit (Android `beforeinstallprompt`; iOS instructions sheet).

## 9. Accessibility
Bottom nav labels for screen readers; 44 px targets; Dynamic Type up to 200% without overlap; reduced motion and transparency honoured; charts with table alternatives; QR has an accessible name "Your membership QR code" and the member code as text.

## 10. Acceptance criteria
- [ ] AC-APP-01: From a cold start of the installed PWA, the QR is visible within 2 taps and 1.5 s (cached token).
- [ ] AC-APP-02: Home shows all §4 blocks from live data; no hardcoded values.
- [ ] AC-APP-03: Checking in at the desk updates Home's live attendance within 2 s without refresh.
- [ ] AC-APP-04: The bottom nav and drawer are fully keyboard and screen-reader operable; the drawer traps focus and restores it.
- [ ] AC-APP-05: Glass surfaces fall back to solid under reduced transparency; motion reduces to cross-fades under reduced motion.
- [ ] AC-APP-06: Layout correct on 360×780 and 430×932, notch and home-indicator safe.

## 11. Personal training (2026-12-11)

Figma Member App PT screens: **My trainer** (trainer card, package, balance), PT package request and "Waiting for payment" (pay at reception), booking (slot picker; up to 14 days ahead and at least 12 hours before, SA-11), booking statuses (Pending · waiting for the trainer, Confirmed, Cancelled late with the credit used), cancellation sheet that states the policy and outcome before confirming (C-71), plan recommendations to accept or decline (C-67). The member's username is shown with the display name; changing it is a request (C-69, Q-19). The QR card becomes a rotating code (C-76, QR-ATTENDANCE §13). None of this is built; the PT screens arrive with roadmap phases 5–7.
