# Member App implementation inventory

Baseline on 18 December 2026 against the [screen map](SCREEN-FIGMA-MAP.md#1-member-app-section-1654--phone-only-393--852-tokens-member-core-member-text-and-effect-styles). Each status covers all variants in the indicated group unless split out below. A placeholder route counts as missing. No screen is certified complete at baseline.

| Screen group | Status | Evidence |
| --- | --- | --- |
| Foundations, dock and drawer | Needs refinement | Plus Jakarta Sans and the glass theme exist. The dock and drawer use Lucide substitutions. Retain the C-85 sign-out and contrast exceptions. |
| Sign-in | Needs refinement | Browser comparison with 22:408 shows obsolete invitation instructions. |
| Invalid credentials, inactive, recovery and reset | Incomplete | Error handling and shared forms exist. The member states need their own layouts. |
| Email verification | Missing | No member verification route. |
| First login, password replacement, consent, profile completion, sheets and first visit | Missing | The existing invite flow predates C-86. |
| Home and scroll content | Needs refinement | Live mock data and glass cards exist. Header and dock positions differ from 23:519. |
| Home loading, failure, offline, expired and resume | Incomplete | Per-block states exist. Resume lacks a working logger. |
| Choose another workout and expanded streak | Missing | No matching sheet or expanded view. |
| Workout overview, plan day and exercise detail | Incomplete | Existing read-only routes use the older theme and disable workout start. |
| Plan selection, schedule and day picker | Missing | Schedule opens the generic placeholder. |
| Active workout, logger, all overlays, completion and history | Missing | No active session UI. History is a placeholder. |
| Exercise library, selection and custom workouts | Missing | Library is a placeholder. |
| Progress, body overview, insights and strength trends | Missing | Progress and insights are placeholders. |
| Attendance, secure QR, check-in, checkout and re-entry | Missing | Attendance and QR are placeholders. Resolve /app/qr versus mapped /app/card. |
| Membership, card, states, benefits and requests | Missing | Only Home summaries exist. Exclude upgrades under C-89. |
| Streaks, achievements, milestones and sharing | Missing | Only a Home summary exists. |
| Profile, edit, pickers and saved state | Missing | Profile is a placeholder. Preserve C-88 identity locks. |
| Settings, password change, deletion and legal | Missing | Settings is a placeholder. |
| Notifications and empty state | Missing | Notifications is a placeholder. |
| Help, reports, feedback and sign-out | Incomplete | Drawer sign-out works independently of the missing support and confirmation screens. |
| System states | Incomplete | Session gate and framework errors exist without the mapped member views. |
| Personal training, trainer directory, packages, requests, booking states, cancellation, history and recommendations | Missing | Training is a placeholder. |

## Delivery order

1. Verify the shared navigation and sign-in against Product Screens 16:54.
2. Implement the first-login gate, profile, Home and workouts through feature data modules and mock contracts.
3. Connect attendance, membership, progress, achievements, settings and support, then member PT.
4. Test persisted journeys and compare mobile screenshots with each approved frame.

Baseline browser sample used Edge at 393 × 852 for sign-in, Home, drawer and workout overview. Other rows reflect code inspection. Demo sign-in uses sara@musclehub.com with sara@123 or member.b@example.com with demo-password. Use only dummy information in this localStorage demo.

FQ-02 remains open for licensed production photos. Separate Goals, Personal Records and Body Metrics designs are pending. Exclude superseded QR, membership and upgrade frames.

## Verification log, 18 December 2026

- The dock and drawer use the Figma 20:597 exports. Home summary captions and unselected drawer labels use stronger text tokens for contrast at 320 and 430 px.
- The member login handles failed attempts and inactivity. The C-86 demo credentials in [fixtures](../../src/services/fixtures/README.md) open the welcome, password, consent and skippable profile flow. A partial profile can be resumed from Home.
- FQ-02 owner direction on 18 December allows additional Figma photography only in local development. The ignored folder `.local-testing/member-photos/` contains the background exports from Profile 27:1865, Notifications 27:2240, Settings 27:2062 and Workouts 24:903 as profile.png, notifications.png, settings.png and workout.png. Use `pnpm dev` for visual QA. The local photo handler returns 404 in a production build. These files do not travel with Git. Production photography remains unresolved.

## Member frontend delivery, 21 December 2026

The table above records the starting point. The current implementation uses the existing Next.js App Router, TypeScript, Tailwind semantic tokens and Plus Jakarta Sans. Member reads and actions pass through feature data modules and service contracts. The browser demo stores data locally. The generic unbuilt section has been removed. No Admin or Trainer screen was edited.

The reference is [Product Screens, Member App](https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o/code-structure?node-id=16-54). Figma inspections included the drawer variants and the Member frames in the [screen map](SCREEN-FIGMA-MAP.md). The following table records working journeys and outstanding differences. It does not certify pixel equality.

| Group and principal frames | Where to exercise it | Result and limits |
| --- | --- | --- |
| Sign-in and first visit, 22:408, 431:51462–431:52202 | /login → /app | Invalid credentials, inactive account, welcome, consents, password replacement, pickers, profile save, skip and resume. No public registration. |
| Recovery, 22:536, 22:568, 197:7537, 197:7568 | /forgot-password → demo outbox → /auth/reset | Resend supersedes the first link. Links work once for an hour. The contract keeps 10–72 characters. The Figma example shows 12. No password storage or external breach check. C-88 locks email, so the member email-change flow in 197:7588 and 197:7606 is excluded. |
| Home and navigation, 20:597, 142:5641, 66:4298, 128:4476, 28:2509 | /app | Drawer, QR dock, profile, offline indication, weekly summary, alternate workout chooser, streak expansion and resume. The dock and demo badge remain on member screens. Saved data is available while the demo is loaded. No offline cold-start guarantee. |
| Workouts, 24:903, 28:2364, 137:4613, 171:7158, 171:6993 | /app/workout, /app/schedule | Default rotation follows completed plan days. Week editor saves rest days and exercise days explicitly. Plan choices reflect the member’s actual plans, including accepted recommendations. The demo library has Full Body A and B. |
| Plan days, exercises and logger, 162:6811, 24:1283, 24:1463, 157:5326–157:5522 | /app/workout/day/[planDayId], its /exercise/[exerciseId] detail and /app/workout/active | Instructions, safety, targets, session-only customization, logging, edits, rest, pause and completion. Exercise demo media is unavailable. The fixture text is labelled unreviewed. Saved sets survive reload. Transient pause and rest controls reset on reload. |
| Library and history, 137:4831, 138:4897, 25:1612, 25:1680 | /app/library, /app/history | Filter, select, reorder, set targets, add to an active session, complete and review. |
| Progress, 26:1505, 67:4425, 67:4649 | /app/progress, /app/insights | Measurements, charts, strength and consistency. Separate Goals, Personal Records and Body Metrics screens await approved designs. |
| Visits and QR, 26:1702, 51:2955–53:3375 | /app/attendance, /app/qr, /app/card alias | Date selection, refresh, expired and failed states, new-phone simulation, denial, check-in, checkout and same-day visits. A demo scan consumes an expiring reference. The plate is Figma artwork. No scannable credential or real device trust. QR-R1 supersedes printed proof. |
| Membership, 61:3487, 61:3692, 63:4088, 61:3891, 62:4054 | /app/membership and /benefits, /pause and /transfer underneath it | Read-only terms, status, benefits and pending requests. No payment, purchase, self-approval or upgrade under C-89. Benefit details depend on the seeded plan. |
| Streaks, 65:4193, 65:4333, 143:5651, 143:5766 | /app/streaks and Home | Open-day credits, one-time milestone notices, share preview, native share where available and local PNG. The browser tests use seeded credits and check export without sharing externally. |
| Account, 27:1865, 197:7626, 27:2062, 27:2240 | /app/profile, /app/profile/edit, /app/notifications, /app/settings, /app/settings/password, /app/settings/delete | Photo and allowed profile fields, preferences, notification reads, export, password form, deletion request and sign-out. Name and email stay locked. |
| Support, 197:7734–197:7949 | /app/help with /contact, /faqs, /feedback, /guides, /legal, /report and /safety | Local reports and feedback, short guides and legal links. No live support delivery. |
| System states, 197:7967–197:8095 | Member route boundary and session gate | Missing-route navigation, runtime retry and error fallback. Sign-in prompts are transitional because the role gate redirects to the appropriate login or home. No standalone production outage or permission test environment. |
| Personal training, 359:49655–361:52128, 367:2, 367:164, 367:292 | /app/training and its view links | Directory, trainer and packages, payment-waiting request, slots, booking review, pending/confirmed/cancelled history, privacy and recommendations. Confirmed cancellation under 12 hours uses a credit. Pending withdrawal uses none. Approvals and payment are outside this frontend. |

### Reproduce the demo

Run `pnpm dev` and open /login. Use invented information only. Sara (sara@musclehub.com / sara@123) has an active package and plan. Rahul (member.b@example.com / demo-password) exercises the empty state. For onboarding use member@musclehub.demo / MuscleHub@123, then demo-password after setup. Password reset and support never send an email.

Additional local-only photos include detail, membership, attendance, progress, Kavya and Rohan. All ten allowed photo names returned HTTP 404 under `pnpm start`. The production build retains the approved sign-in and Home photography. The other backgrounds need licensed production assets. Do not publish the local reference directory.

### Checks and remaining risk

- Browser screenshots were inspected at 393 × 852 for representative sign-in, recovery, Home, workout, attendance, membership, progress, streak, account, support, system and training views. A 320 px check exposed clipped Home links and a truncated weekly count. The weekly grid and caption sizes were adjusted.
- The responsive sweep covered 320 × 640, 360 × 800, 375 × 812, 390 × 844, 393 × 852, 414 × 896, 430 × 932, 768 × 1024, 1024 × 768, 1280 × 800, 1440 × 900 and 1920 × 1080. The final 31-route sweep found no page-width overflow, out-of-bounds dock, off-screen non-scrollable controls or uncaught page errors. Wider sizes use responsive adaptations.
- Verification used Node 24.14.1 and pnpm 10.33.0 on Windows. Node 22 remains the repository target. Type checking, lint, the production build and 1,014 unit tests passed.
- Playwright ran 334 cases against the production build. The three-worker run passed 324 and skipped seven project-specific cases. Three mobile assertions timed out while waiting for Home loading, offline recovery and schedule reset. All three passed on an isolated single-worker rerun with unchanged code. Parallel timeouts remain a test reliability risk.
- Design differences remain in glass contrast, some iconography, text weight, spacing, compact controls, sheet height, demo labels, and fixture-dependent copy and charts. Pixel comparison is incomplete for individual states and transitions. Physical device safe areas, virtual keyboards, real external sharing, camera scanning and production integrations were not tested.

## Member QA against eeb2293 · 21 December 2026

The earlier delivery log is historical. This table separates the QA result from implementation coverage. Each numbered comparison refers to the official Product Screens → Member App section of [MuscleHub](https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o/code-structure?node-id=16-54). The numbers are node IDs. Only rows with an actual browser and Figma comparison are eligible for Pass. Pass means the sampled state and interaction were satisfactory. Different fixture values, the demo marker and the C-85 drawer exceptions are intentional. A UI can still work with a Visual issue.

Local evidence is in `.local-testing/qa/review.html`. Select a screen for the full-size 393 × 852 images. The baseline and after folders include 54 paired browser captures. The extra and status folders cover additional states, including earlier and later versions of the membership and booking screens. There are 79 distinct browser captures by state name, 74 with Figma references, including a second pause capture after reload. Five have browser evidence only. Transparent overlay exports show the foreground separately. The screenshots, local photo files, test logs and fixture manipulations stay outside Git.

| Screen or state | QA status | Comparison and functional evidence |
| --- | --- | --- |
| Sign-in, invalid credentials, inactive | Pass | 22:408, 22:444, 22:596. Checked light title, forms, validation, access block and sign-out. The Member face now exposes weights 200–800 in one variable declaration. |
| Forgotten and reset password | Pass | 22:536, 197:7537. Compared form hierarchy and keyboard access. Password and mail remain simulated. |
| Email sent, password updated and verification links | Blocked | No paired capture for the success and verification variants. No mail delivery service. |
| Welcome, set password and profile completion | Pass | 431:51595, 22:485, 431:51686. Reviewed initial states, consent gating, persistence and skip. Optional profile fields still require physical keyboard checks. |
| Home, streak expansion and offline | Pass | 23:519, 66:4298, 28:2509. Compared settled cards, expansion and offline message. Cached content varies by connection timing. |
| Choose another workout | Visual issue | 128:4476. Working chooser with the shared sheet header. Height and list composition vary with the assigned workouts. |
| Dock and drawer | Pass | 23:789. Compared open panel, dock, current destination, keyboard trap, Escape, sign-out and reduced motion. Retained C-85 contrast and sign-out exceptions. Figma's brighter panel gave 3.44:1 on the selected label. |
| Workout overview, schedule and no plan | Visual issue | 24:903, 171:7158, 28:2364. Save, restore and library access work. The rows and save area differ in density, and empty-state actions use demo wording. |
| Day and exercise details | Visual issue | 162:6811, 24:1283. Navigation works. The demo exercise, target summary and instructions differ. Form video is unavailable. |
| Library, customization and review | Interaction issue | 137:4831 compared. Fixed Back from Add exercise so it returns to review with draft selections intact. Regression covers removal and reordering. Review and picker variants lack individual visual sign-off. |
| Active workout, set entry and rest | Visual issue | 162:5835, 157:5389, 157:5447. Fixed collapsed card fills, stepper sizing, cleared number handling and rest restoration. Warm-up, Cancel and the dock change sheet height and rest positioning. |
| Paused workout | Pass | 157:5522. Fixed the reload returning to a running clock. Verified pause icon, 345 px card, Resume and rest recovery. Timer UI survives same-tab reloads only. Workout records still use the service. |
| Finish, completion and history | Visual issue | 157:5504, 25:1612, 25:1680. Verified save, summary and persisted history. Note placement, session list density and achievement content differ. |
| Body, strength, consistency and insights | Visual issue | 26:1505, 67:4649, 67:4425. Measurement validation, update and tab switching work. Sparse fixture charts, filter placement and header treatment differ. |
| Streaks | Visual issue | 65:4193. Milestone logic and private card export tested. Belt and current-streak emphasis still differ. |
| Attendance history and active visit | Visual issue | 26:1702, 53:3107. Calendar navigation and visits work. Grid density and session summaries differ. |
| QR pass, phone verification, expiry and offline retry | Visual issue | 51:2955, 52:3033, 51:3070, 51:3121. Exercised expiry, renewal, offline failure, retry and verification. Demo simulation controls add height. |
| Check-in, checkout and same-day return | Interaction issue | 52:3166, 53:3338, 53:3375. Fixed competing pass issuance on a discarded development mount and a hidden checkout failure. Immediate duplicate scans now show a neutral message. Later re-entry created two sessions with one daily credit. Success summaries still differ. |
| Active membership and flip | Pass | 61:3487 compared front. Flip and renewal exercised. Reverse artwork lacks separate visual sign-off. |
| Expiring, expired, upcoming, paused and no membership | Visual issue | 432:51826, 432:51921, 432:52018, 62:3848, 432:52115. Reproduced with isolated local fixtures. Restored status banners, icons, date context, expired-card opacity and 228 px empty card. Retained reception and benefit links where available. Pause history layout differs. |
| Benefits, pause and transfer | Visual issue | 63:4088, 61:3891, 62:4010. Exercised review, pending, reload and cancellation without changing the membership. Benefit rows depend on plan allowances. Forms and confirmation controls differ. |
| Profile and editing | Pass | 27:1865, 197:7626. Compared group layout, photo and fields. Verified saves and locked name and email under C-88. |
| Settings and password change | Pass | 27:2062, 197:7657. Preferences persist. The demo explains its discarded password. |
| Deletion request and sign-out | Visual issue | 197:7694, 197:7949. Demo disclosure, destructive action styling and dialog contrast differ. Request and cancellation exercised. |
| Notifications and empty inbox | Pass | 27:2240, 28:2803. Read state persists. Empty state checked with an isolated fixture without notification-generating records. |
| Help, report, feedback and thanks | Visual issue | 197:7734, 197:7803, 197:7862, 197:7929. Tested form saves and all five rating labels. Attachment controls and demo disclosure affect spacing. |
| Legal, guides, FAQs, safety and contact | Blocked | 211:10057 compared. Only existing policy destinations are linked. Cookie, membership, cancellation and acceptable-use content need approved destinations. Other four pages captured without matching standalone frames. |
| Missing route | Pass | 197:8014. Compared recovery actions. Development emitted a Next.js ResolvePath prerender timing warning. Production sweep had no uncaught page errors. |
| PT overview, trainer directory, coach and assigned trainer | Visual issue | 359:49655, 359:49931, 359:50159, 361:50129. Directory, profile and privacy controls exercised. Coach chips, profile details and upcoming sessions differ. |
| PT offers and owned package | Visual issue | 360:49693, 361:50447. Corrected self-link on owned package. Tightened detail rows. Request and waiting workflows use mock data. Offer details 360:50275 are distinct from the owned package. |
| Slots, booking review and pending booking | Responsive issue | 360:50768, 360:51028, 361:51229. Corrected the dock overlapping Request session at 393 × 852. The button now ends at y=706 and dock starts at y=744. Empty slot arrays are guarded. |
| Session history and recommendations | Visual issue | 361:50720, 361:51020. Exercised history, booking withdrawal and recommendation actions. Row structure and recommendation comparison differ. |
| Other secondary states | Blocked | No complete visual comparison of every 401, 403, session-expired, outage, unavailable trainer, sold-out, confirmed cancellation, loading and retry variant. Runtime failure and route gate tests provide functional coverage only. |

### QA method and limits

- The responsive sweep covered 39 signed-in routes and view links at all 12 sizes listed above, both locally and in production. The 468 production combinations showed no document-width overflow, out-of-bounds dock or non-scrollable control outside the horizontal viewport. This geometry check cannot establish touch usability or rule out every overlap. No desktop or tablet design was added.
- A short-viewport check used 320 × 360 and 393 × 430 with focused fields, scrolling and hit testing. Ten apparent misses were visually hidden rating radios. All five visible labels selected the correct value at each width. Real iOS and Android keyboards, notch insets, orientation changes, screen readers, physical scanning and sharing remain manual checks.
- Parallelized independent schedule and plan reads. Paused timers stop ticking and the screen writes only timer changes to tab storage. No new dependencies or performance score claims. Existing demo-only authentication, payment, mail, booking and QR limitations remain.
- FQ-02 stays open. The production endpoint returned 404 for attendance, detail, kavya, membership, notifications, profile, progress, rohan, settings and workout. Two other local reference files also returned 404. No matching file hashes in the production static or server output and no local-testing paths in production file traces. Keep local references out of published assets.
- Node 22.24.0 ran from an isolated pnpm cache on Windows because the system default is Node 24. Production build, standalone type checking, lint and 1,014 unit tests passed. Playwright passed 327 tests with two workers and default timeouts. Nine further mobile checks passed with three workers, repeating Home data, offline recovery and weekly schedule reset three times each. The prior timeout did not recur. These samples cannot rule out intermittent failures.
- The seven existing conditional skips cover phone sheet on desktop, desktop sidebar on mobile, keyboard-only and explicit-size auth checks on mobile, desktop wheel emulation, desktop pinning and hover switching. No assertions or timeouts were relaxed.
- Skipped backend, production photography, Admin and Trainer implementation changes. Physical-device and full variant parity remain unverified. Local references and production licences must be reviewed separately before launch.
