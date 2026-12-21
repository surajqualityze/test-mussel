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
