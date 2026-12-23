# MuscleHub: complete implementation audit, Figma against code

Audited 23 December 2026. Read only: no application code, branch, Figma file or deployment was changed. This report is the only file added.

| | |
|---|---|
| Code audited | Branch `production-readiness`, commit `5de980c`, local only |
| On GitHub | `main` and `trainer` at `d2363ea`, five commits older |
| Design | [MuscleHub Figma file](https://www.figma.com/design/zTX6ZmzmEANsNFMHAuZK7o), read through the Figma connector. The separate `mucle` file was not used |

## The answer

**If you copy this repository to your personal GitHub account and deploy it, will the whole product be complete and work? No.**

1. **The public website is far from complete.** 26 of its 32 approved Figma frames were never built, 4 are placeholders and 2 show a different page. The main buttons, "Try for free", "Plans" and "Contact", lead to a 404 page from every page of the site.
2. **There is no backend.** Sign-in, permissions and all data live in each visitor's own browser. Two people on two devices never see the same gym. A deployed copy cannot run a business.
3. **The three apps are mostly built, but only as a demo.** Many screens work well on sample data. Most Member App photos are missing from any production build, and bookings and workout recommendations do not pass between the member, the trainer and the owner.

**What happens when you deploy:**

| You copy | On Vercel production | On any other host, or a Vercel preview |
|---|---|---|
| GitHub `main` (`d2363ea`) | The build stops with an error | **It goes live with published demo passwords, including the owner's, and no security headers** |
| Local `production-readiness` (`5de980c`) | The build stops with an error | The build stops with an error, unless someone sets `DEMO_DATA=allow` |

So copying what is on GitHub today is the riskier choice. The safety fixes are only on this computer.

## 1. Executive summary

| Status | Public Website | Member App | Admin Dashboard | Trainer Portal | Shared | **Total** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| COMPLETE | 0 | 41 | 205 | 98 | 0 | **344** |
| PARTIAL | 0 | 39 | 68 | 7 | 0 | **114** |
| NOT IMPLEMENTED | 26 | 0 | 0 | 0 | 14 | **40** |
| PLACEHOLDER | 4 | 0 | 0 | 0 | 0 | **4** |
| VISUAL MISMATCH | 2 | 77 | 0 | 0 | 0 | **79** |
| BACKEND BLOCKED | 0 | 10 | 4 | 21 | 0 | **35** |
| DESIGN BLOCKED | 0 | 0 | 6 | 0 | 0 | **6** |
| NOT TESTED | 0 | 4 | 0 | 0 | 0 | **4** |
| **Approved frames inspected** | **32** | **171** | **283** | **126** | **14** | **626** |

How to read these numbers:

- **COMPLETE means complete as a frontend on demo data.** The elements are present, the actions work, and no visual difference is known. It does not mean ready for real users: every one of these screens still needs the backend.
- **COMPLETE is not a pixel-perfect claim.** Of the 41 complete Member frames, 16 were compared with Figma by picture and 25 only through code and wording. Trainer frames were measured for size, colour and text (119 of 128). For Admin, 44 of 283 frames were compared by eye and the rest by wording and structure.
- Each frame has one status, the most limiting one. A frame with missing content and a missing photo is PARTIAL, not VISUAL MISMATCH.
- A repeated cause can move many frames. The missing production photos alone explain most of the Member App's VISUAL MISMATCH rows.
- The Admin PARTIAL count is 8 higher than the project's own inventory. This audit found that the pause and transfer request drawers lack parts of the design.

**Not counted:** section headers, component boards, prototype notes, static references and 16 architecture boards; superseded frames (23:1056, 26:1958, 63:3985, 63:4055); the email-change frames excluded by decision C-88 (197:7588, 197:7606); Trainer Messages, marked "future" (340:43922); and the Member tablet and desktop section (535:61354, 31 frames), which is exploratory and deferred, so it is **not** treated as missing.

**Checks run on `5de980c`:**

| Check | Result |
|---|---|
| TypeScript, lint, repository check | Pass |
| Unit tests | 1,077 of 1,077 pass |
| Browser tests (desktop and mobile) | 419 passed, 15 skipped, 2 failed. Both failures passed 6 of 6 when rerun alone, so they are timing-sensitive on a busy computer, not proven faults |
| Known vulnerabilities in packages | None |
| Plain production build | Refused, as designed |
| Demo build | Pass, 133 static pages |
| Website link check, 15 pages | 3 broken destinations, linked from all 15 pages |

The green website tests hide the broken buttons: `tests/e2e/site-blog.spec.ts:15` lists `/plans`, `/free-trial` and `/contact` as known unbuilt pages, and the other tests check only that the link text points there.

## 2. Complete screen-by-screen inventory

All 626 counted frames. "Measured QA" and "Compared in dev build" are the project's earlier checks; "side by side, this audit" was done now. Development builds show photos that production builds do not, so an earlier "pass" can still be a VISUAL MISMATCH here.

### Public Website

| Application | Figma section | Screen/frame | Frame ID | Route | Component/file | Status | Missing work | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Public Website | Web · 01 Informational pages | Info · About MuscleHub · Desktop | 203:8668 | `/about` | `src/app/(site)/about/page.tsx`, `src/content/site/pages.ts` | VISUAL MISMATCH | Different page: other headline, sections and copy; founder story is an empty box. Decide which content is right, then rebuild | Side by side, this audit. 23 of 54 Figma labels found |
| Public Website | Web · 01 Informational pages | Info · About MuscleHub · Mobile | 203:9076 | `/about` | `src/app/(site)/about/page.tsx`, `src/content/site/pages.ts` | VISUAL MISMATCH | Different page: other headline, sections and copy; founder story is an empty box. Decide which content is right, then rebuild | 23 of 54 Figma labels found |
| Public Website | Web · 01 Informational pages | Info · Contact Us · Desktop | 203:8790 | `/contact` | none | NOT IMPLEMENTED | Page, form, validation, delivery | HTTP 404. submitWebsiteEnquiry() in src/features/leads/data.ts has no caller |
| Public Website | Web · 01 Informational pages | Info · Contact Us · Mobile | 203:9188 | `/contact` | none | NOT IMPLEMENTED | Page, form, validation, delivery | HTTP 404. submitWebsiteEnquiry() in src/features/leads/data.ts has no caller |
| Public Website | Web · 01 Informational pages | Info · Contact Us · Message sent · Desktop | 203:8922 | `/contact (sent)` | none | NOT IMPLEMENTED | Confirmation state | No form exists on any website page |
| Public Website | Web · 01 Informational pages | Info · Contact Us · Message sent · Mobile | 203:9310 | `/contact (sent)` | none | NOT IMPLEMENTED | Confirmation state | No form exists on any website page |
| Public Website | Web · 01 Informational pages | Info · Safety Guidelines · Desktop | 203:8960 | `/safety` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 01 Informational pages | Info · Safety Guidelines · Mobile | 203:9338 | `/safety` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Help Center · Desktop | 205:9204 | `/help` | none | NOT IMPLEMENTED | Page and header/footer links | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Help Center · Mobile | 205:9793 | `/help` | none | NOT IMPLEMENTED | Page and header/footer links | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · FAQs · Desktop | 205:9340 | `/faqs` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · FAQs · Mobile | 205:9919 | `/faqs` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Report a Problem · Desktop | 205:9472 | `/report` | none | NOT IMPLEMENTED | Page, form, delivery | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Report a Problem · Mobile | 205:10041 | `/report` | none | NOT IMPLEMENTED | Page, form, delivery | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Report a Problem · Sent · Desktop | 205:9593 | `/report (sent)` | none | NOT IMPLEMENTED | Confirmation state | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Report a Problem · Sent · Mobile | 205:10152 | `/report (sent)` | none | NOT IMPLEMENTED | Confirmation state | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Feedback · Desktop | 205:9631 | `/feedback` | none | NOT IMPLEMENTED | Page, form, delivery | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Feedback · Mobile | 205:10180 | `/feedback` | none | NOT IMPLEMENTED | Page, form, delivery | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Feedback · Sent · Desktop | 205:9755 | `/feedback (sent)` | none | NOT IMPLEMENTED | Confirmation state | HTTP 404 |
| Public Website | Web · 02 Support pages | Support · Feedback · Sent · Mobile | 205:10294 | `/feedback (sent)` | none | NOT IMPLEMENTED | Confirmation state | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Privacy Policy · Desktop | 201:7756 | `/privacy` | `src/app/(site)/_components/LegalPlaceholder.tsx` | PLACEHOLDER | All 11 sections, contents list, dates; approved legal text (Q-04) | Side by side, this audit. Page lists what a policy “will cover” |
| Public Website | Web · 03 Legal & policy pages | Legal · Privacy Policy · Mobile | 201:7912 | `/privacy` | `src/app/(site)/_components/LegalPlaceholder.tsx` | PLACEHOLDER | All 11 sections, contents list, dates; approved legal text (Q-04) | Page lists what a policy “will cover” |
| Public Website | Web · 03 Legal & policy pages | Legal · Terms & Conditions · Desktop | 201:8048 | `/terms` | `src/app/(site)/_components/LegalPlaceholder.tsx` | PLACEHOLDER | All sections, contents list, dates; approved legal text | Page lists what the terms “will cover” |
| Public Website | Web · 03 Legal & policy pages | Legal · Terms & Conditions · Mobile | 201:8190 | `/terms` | `src/app/(site)/_components/LegalPlaceholder.tsx` | PLACEHOLDER | All sections, contents list, dates; approved legal text | Page lists what the terms “will cover” |
| Public Website | Web · 03 Legal & policy pages | Legal · Cookie Policy · Desktop | 201:8312 | `/cookies` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Cookie Policy · Mobile | 201:8443 | `/cookies` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Membership Policy · Desktop | 202:8212 | `/membership-policy` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Membership Policy · Mobile | 202:8347 | `/membership-policy` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Cancellation & Refund Policy · Desktop | 202:8464 | `/refund-policy` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Cancellation & Refund Policy · Mobile | 202:8594 | `/refund-policy` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Acceptable Use Policy · Desktop | 202:8707 | `/acceptable-use` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |
| Public Website | Web · 03 Legal & policy pages | Legal · Acceptable Use Policy · Mobile | 202:8847 | `/acceptable-use` | none | NOT IMPLEMENTED | Page and footer link | HTTP 404 |

### Member App

| Application | Figma section | Screen/frame | Frame ID | Route | Component/file | Status | Missing work | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Member App | 02 Authentication | Auth / Sign in | 22:408 | `/login` | `src/features/auth/components` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E sign-in tests |
| Member App | 02 Authentication | Auth / Sign in · Error | 22:444 | `/login` | `src/features/auth/components` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E sign-in tests |
| Member App | 02 Authentication | Auth / Account inactive | 22:596 | `/login` | `src/features/auth/components` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E sign-in tests |
| Member App | 14 First login, profile & me | First login · 1 Sign in with temporary password | 431:51462 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | First login · 3b Set new password · Errors | 431:51518 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 02 Authentication | Auth / First login · Set new password | 22:485 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-first-visit |
| Member App | 14 First login, profile & me | First login · 2 Welcome | 431:51595 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-first-visit |
| Member App | 14 First login, profile & me | First login · 4 Complete your profile | 431:51686 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-first-visit |
| Member App | 14 First login, profile & me | First login · 4b Complete your profile · Errors | 431:51803 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | First login · 5 Profile saved | 431:51904 | `/login → /app (first visit)` | `src/app/(member)/app/_components/FirstVisit.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | Sheet · Gender (onboarding) | 436:52528 | `/app (first visit)` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | Sheet · Relationship (onboarding) | 436:52570 | `/app (first visit)` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | Sheet · Date of birth (onboarding) | 442:52987 | `/app (first visit)` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-first-visit |
| Member App | 14 First login, profile & me | Sheet · Gender (edit) | 436:52627 | `/app/profile/edit` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. Same component as first visit |
| Member App | 14 First login, profile & me | Sheet · Relationship (edit) | 436:52669 | `/app/profile/edit` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. Same component as first visit |
| Member App | 14 First login, profile & me | Sheet · Date of birth (edit) | 442:53143 | `/app/profile/edit` | `src/app/(member)/app/_components/ProfileFields.tsx` | COMPLETE | — | Never compared by picture; code and labels only. Same component as first visit |
| Member App | 02 Authentication | Auth / Forgot password | 22:536 | `/forgot-password`, `/auth/reset` | `src/features/auth/components` | COMPLETE | Email is only simulated | Compared in dev build 21 Dec: pass. E2E member-entry |
| Member App | 02 Authentication | Auth / Reset link sent | 22:568 | `/forgot-password`, `/auth/reset` | `src/features/auth/components` | COMPLETE | Email is only simulated | Never compared by picture; code and labels only. E2E member-entry |
| Member App | 02 Authentication | Auth / Reset password · New password | 197:7537 | `/forgot-password`, `/auth/reset` | `src/features/auth/components` | COMPLETE | Email is only simulated | Compared in dev build 21 Dec: pass. E2E member-entry |
| Member App | 02 Authentication | Auth / Password updated | 197:7568 | `/forgot-password`, `/auth/reset` | `src/features/auth/components` | COMPLETE | Email is only simulated | Never compared by picture; code and labels only. E2E member-entry |
| Member App | 03 Home & App Drawer | Home | 23:519 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Side by side, this audit. Compared in dev build 21 Dec: pass. E2E member-home |
| Member App | 10 Streak & Milestones | Home · Streak expanded | 66:4298 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-home |
| Member App | 03 Home & App Drawer | Home · No plan yet | 23:1109 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-home |
| Member App | 07 States | State · Home · Error & offline | 28:2509 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-home |
| Member App | 07 States | State · Home loading | 28:2233 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-home |
| Member App | 07 States | State · Home · Membership expired | 28:2664 | `/app` | `src/app/(member)/app/_components/MemberHome.tsx`, `src/app/(member)/app/_components/home/` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-home |
| Member App | 03 Home & App Drawer | Home · Drawer open | 23:789 | `/app (menu)` | `src/app/(member)/app/_components/MemberMenu.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-home |
| Member App | 03 Home & App Drawer | Home · Start a workout (choose) | 128:4476 | `/app` | `src/app/(member)/app/_components/home/` | VISUAL MISMATCH | Sheet height and list differ; Home workouts and Full body C not in the demo library | Compared in dev build 21 Dec: differences recorded. |
| Member App | 14 First login, profile & me | First login · 6 Home · First visit | 431:51928 | `/app` | `src/app/(member)/app/_components/home/` | VISUAL MISMATCH | Figma headings “Your fitness journey starts here” and “Four steps to get going” are not in the code | Never compared by picture; code and labels only. Getting-started list works (E2E) |
| Member App | 14 First login, profile & me | First login · 6b Home · Profile incomplete | 431:52202 | `/app` | `src/app/(member)/app/_components/home/` | VISUAL MISMATCH | Figma headings “Your fitness journey starts here” and “Four steps to get going” are not in the code | Never compared by picture; code and labels only. Getting-started list works (E2E) |
| Member App | 04 Workouts | Workouts · Overview (My Training Plan) | 24:903 | `/app/workout` | `src/app/(member)/app/_components/workout/WorkoutScreen.tsx` | PARTIAL | No “Change plan”, no “Other workout options / Create custom workout”; background photo absent from every production build (fq-02) | Side by side, this audit. Compared in dev build 21 Dec: differences recorded. E2E member-workout |
| Member App | 04 Workouts | Workout details · Push day | 24:1099 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Pull day | 140:5056 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Legs day | 140:5135 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Legs & core | 140:5214 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Full body · Full body C | 162:7131 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Home dumbbells · Home upper body | 162:7291 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Home dumbbells · Home lower body | 162:7451 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Home dumbbells · Home full-body circuit | 162:7611 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Upper / Lower · Upper body | 175:7126 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Upper / Lower · Lower body | 175:7304 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | PARTIAL | This workout does not exist in the data: only Full Body A and B do; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic day screen works |
| Member App | 04 Workouts | Workout details · Full body · Full body A | 162:6811 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); density differs | Compared in dev build 21 Dec: differences recorded. E2E member-workout |
| Member App | 04 Workouts | Workout details · Full body · Full body B | 162:6971 | `/app/workout/day/[planDayId]` | `src/app/(member)/app/_components/workout/PlanDayScreen.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); density differs | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Exercise details · Chest · Barbell bench press | 24:1283 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Compared in dev build 21 Dec: differences recorded. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Exercise details · Back · Lat pulldown | 164:6466 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Exercise details · Shoulders · Overhead press | 164:6624 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Exercise details · Legs · Back squat | 164:6782 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Exercise details · Arms · Barbell curl | 164:6940 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Exercise details · Core · Plank | 164:7098 | `/app/workout/day/…/exercise/[exerciseId]` | `src/app/(member)/app/_components/workout/ExerciseScreen.tsx` | PARTIAL | No exercise photo or video; instructions unreviewed; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Screen says “No photo or video yet” |
| Member App | 04 Workouts | Active workout · Push day | 24:1463 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Pull day | 162:5418 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Legs day | 162:5557 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Legs & core | 162:5696 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Full body C | 162:6113 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Home upper body | 162:6252 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Home lower body | 162:6391 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Home full-body circuit | 162:6530 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | PARTIAL | Logger works, but this workout does not exist in the data; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Generic logger works (E2E) |
| Member App | 04 Workouts | Active workout · Full body A | 162:5835 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: differences recorded. E2E member-workout |
| Member App | 04 Workouts | Active workout · Full body B | 162:5974 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Active workout · Free workout | 162:6669 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Active workout · Custom (your choice) | 159:5918 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Active workout · Blank start | 139:4951 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 07 States | State · Workouts · Resume in progress | 28:2932 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Overlay · Configure exercise | 157:5326 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Overlay · Exercise options | 157:5468 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | COMPLETE | — | Never compared by picture; code and labels only. E2E member-workout |
| Member App | 04 Workouts | Overlay · Workout paused | 157:5522 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. E2E member-workout |
| Member App | 04 Workouts | Overlay · Log set | 157:5389 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Sheet height and control placement differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 04 Workouts | Overlay · Rest timer | 157:5447 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Sheet height and control placement differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 04 Workouts | Overlay · Finish workout? | 157:5504 | `/app/workout/active` | `src/app/(member)/app/_components/workout/ActiveWorkout.tsx` | VISUAL MISMATCH | Sheet height and control placement differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 04 Workouts | Workout complete | 25:1612 | `/app/history` | `src/app/(member)/app/_components/workout/History.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); note placement and list density differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 04 Workouts | Workout history | 25:1680 | `/app/history` | `src/app/(member)/app/_components/workout/History.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); note placement and list density differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 04 Workouts | Workouts · Choose a plan | 137:4613 | `/app/workout (sheet)` | `src/app/(member)/app/_components/workout/WorkoutScreen.tsx` | PARTIAL | Only assigned plans; no plan catalogue, “train without a plan” or custom plan | Never compared by picture; code and labels only. |
| Member App | 04 Workouts | Exercise library · Browse | 137:4831 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: differences recorded. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Exercise library · Chest · select exercises | 137:5131 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Exercise library · No results | 137:5403 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Exercise library · Adding during workout | 139:5367 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Custom workout · Reordering | 138:5043 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Custom workout · Reordered | 159:6399 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Filter, select, reorder tested by E2E |
| Member App | 04 Workouts | Custom workout · Review & organize | 138:4897 | `/app/library` | `src/app/(member)/app/_components/workout/Library.tsx` | PARTIAL | A custom workout cannot be named and saved for later; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. Start and targets work |
| Member App | 04 Workouts | Overlay · Choose a workout for a day | 171:6993 | `/app/schedule` | `src/app/(member)/app/_components/workout/WorkoutScreen.tsx` | COMPLETE | — | Never compared by picture; code and labels only. |
| Member App | 04 Workouts | Workouts · Edit My Schedule | 171:7158 | `/app/schedule` | `src/app/(member)/app/_components/workout/WorkoutScreen.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row density differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 07 States | State · Workouts · No plan yet | 28:2364 | `/app/workout` | `src/app/(member)/app/_components/workout/TodayHero.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); empty-state wording differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 05 Progress · Attendance · M | Progress · Body | 26:1505 | `/app/progress`, `/app/insights` | `src/app/(member)/app/_components/Progress.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); charts, filters and header differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 11 Insights, charts & motion | Progress · Insights | 67:4425 | `/app/progress`, `/app/insights` | `src/app/(member)/app/_components/Progress.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); charts, filters and header differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 11 Insights, charts & motion | Progress · Strength trends | 67:4649 | `/app/progress`, `/app/insights` | `src/app/(member)/app/_components/Progress.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); charts, filters and header differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 05 Progress · Attendance · M | Attendance | 26:1702 | `/app/attendance` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); grid and summaries differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 08 Secure QR & Attendance | Attendance · Active session | 53:3107 | `/app/attendance` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); grid and summaries differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 06 Profile · Settings · Noti | Profile | 27:1865 | `/app/profile` | `src/app/(member)/app/_components/Profile.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: pass. Dev build matches |
| Member App | 14 First login, profile & me | Profile · Updated (toast) | 432:52218 | `/app/profile` | `src/app/(member)/app/_components/Profile.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Dev build matches |
| Member App | 06 Profile · Settings · Noti | Settings | 27:2062 | `/app/settings` | `src/app/(member)/app/_components/Settings.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: pass. Dev build matches |
| Member App | 06 Profile · Settings · Noti | Notifications | 27:2240 | `/app/notifications` | `src/app/(member)/app/_components/Notifications.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: pass. Dev build matches |
| Member App | 07 States | State · Notifications · Empty | 28:2803 | `/app/notifications` | `src/app/(member)/app/_components/Notifications.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: pass. Dev build matches |
| Member App | 06 Profile · Settings · Noti | Profile · Edit profile | 197:7626 | `/app/profile/edit` | `src/app/(member)/app/_components/ProfileForm.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. |
| Member App | 06 Profile · Settings · Noti | Settings · Change password | 197:7657 | `/app/settings/password` | `src/app/(member)/app/(shell)/settings/password/page.tsx` | COMPLETE | — | Compared in dev build 21 Dec: pass. |
| Member App | 06 Profile · Settings · Noti | Settings · Request account deletion | 197:7694 | `/app/settings/delete` | `src/app/(member)/app/(shell)/settings/delete/page.tsx` | VISUAL MISMATCH | Disclosure text and button styling differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 06 Profile · Settings · Noti | Settings · Deletion requested | 197:7714 | `/app/settings/delete` | `src/app/(member)/app/(shell)/settings/delete/page.tsx` | COMPLETE | Staff never receive the request | Never compared by picture; code and labels only. |
| Member App | 06 Profile · Settings · Noti | Overlay · Sign out? | 197:7949 | `/app/settings (dialog)` | `src/app/(member)/app/_components/Settings.tsx` | VISUAL MISMATCH | Dialog contrast differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 06 Profile · Settings · Noti | Help & support | 197:7734 | `/app/help`, `/report`, `/feedback` | `src/app/(member)/app/_components/Support.tsx` | VISUAL MISMATCH | Spacing and disclosure text differ; nothing is sent | Compared in dev build 21 Dec: differences recorded. Screen says “Nothing is sent” |
| Member App | 06 Profile · Settings · Noti | Help · Report a problem | 197:7803 | `/app/help`, `/report`, `/feedback` | `src/app/(member)/app/_components/Support.tsx` | VISUAL MISMATCH | Spacing and disclosure text differ; nothing is sent | Compared in dev build 21 Dec: differences recorded. Screen says “Nothing is sent” |
| Member App | 06 Profile · Settings · Noti | Help · Send feedback | 197:7862 | `/app/help`, `/report`, `/feedback` | `src/app/(member)/app/_components/Support.tsx` | VISUAL MISMATCH | Spacing and disclosure text differ; nothing is sent | Compared in dev build 21 Dec: differences recorded. Screen says “Nothing is sent” |
| Member App | 06 Profile · Settings · Noti | Help · Feedback sent | 197:7929 | `/app/help`, `/report`, `/feedback` | `src/app/(member)/app/_components/Support.tsx` | VISUAL MISMATCH | Spacing and disclosure text differ; nothing is sent | Compared in dev build 21 Dec: differences recorded. Screen says “Nothing is sent” |
| Member App | 06 Profile · Settings · Noti | Help · Problem reported | 197:7842 | `/app/help/report` | `src/app/(member)/app/_components/Support.tsx` | COMPLETE | Nothing is sent | Never compared by picture; code and labels only. |
| Member App | 06 Profile · Settings · Noti | Settings · Legal & information | 211:10057 | `/app/help/legal` | `src/app/(member)/app/_components/Support.tsx` | PARTIAL | Cookie, Membership, Refund and Acceptable Use rows missing; Privacy and Terms open placeholders | Compared in dev build 21 Dec: differences recorded. |
| Member App | 07 States | State · Page not found (404) | 197:8014 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | COMPLETE | Unknown /app URLs return HTTP 200, not 404 | Compared in dev build 21 Dec: pass. E2E runtime-failure |
| Member App | 07 States | State · Something went wrong (500) | 197:8041 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | COMPLETE | Unknown /app URLs return HTTP 200, not 404 | Never compared by picture; code and labels only. E2E runtime-failure |
| Member App | 07 States | State · Sign in required (401) | 197:7967 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | NOT TESTED | State exists in code; could not be produced in a browser (needs a server) | Never compared by picture; code and labels only. |
| Member App | 07 States | State · Access restricted (403) | 197:7987 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | NOT TESTED | State exists in code; could not be produced in a browser (needs a server) | Never compared by picture; code and labels only. |
| Member App | 07 States | State · Temporarily unavailable (503) | 197:8075 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | NOT TESTED | State exists in code; could not be produced in a browser (needs a server) | Never compared by picture; code and labels only. |
| Member App | 07 States | State · Session expired | 197:8095 | `/app/*` | `src/app/(member)/app/_components/MemberStatus.tsx` | NOT TESTED | State exists in code; could not be produced in a browser (needs a server) | Never compared by picture; code and labels only. |
| Member App | 08 Secure QR & Attendance | QR · Secure pass (live) | 51:2955 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | BACKEND BLOCKED | The code is a fixed picture, not scannable; no live time or “This phone” chip; background photo absent from every production build (fq-02) | Side by side, this audit. Compared in dev build 21 Dec: differences recorded. “Simulate check-in” button |
| Member App | 08 Secure QR & Attendance | QR · Check-out pass | 53:3297 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | BACKEND BLOCKED | The code is a fixed picture, not scannable; no live time or “This phone” chip; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. “Simulate check-in” button |
| Member App | 08 Secure QR & Attendance | QR · Verification required | 52:3033 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | BACKEND BLOCKED | Trusted-phone check is simulated | Compared in dev build 21 Dec: differences recorded. “Simulate new phone” button |
| Member App | 08 Secure QR & Attendance | QR · Refreshing | 51:3016 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | QR · Expired | 51:3070 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: differences recorded. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | QR · Refresh failed | 51:3121 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Compared in dev build 21 Dec: differences recorded. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | QR · Membership not active | 52:3082 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | QR · Access denied | 52:3124 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | Check-out · Confirm | 53:3248 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Flow tested by E2E |
| Member App | 08 Secure QR & Attendance | Check-in · Confirmed | 52:3166 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); success summary differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 08 Secure QR & Attendance | Check-out · Done | 53:3338 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); success summary differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 08 Secure QR & Attendance | Check-in · Same-day re-entry | 53:3375 | `/app/qr` | `src/app/(member)/app/_components/Attendance.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); success summary differs | Compared in dev build 21 Dec: differences recorded. |
| Member App | 09 Membership card, actions  | Membership card | 60:3602 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | PARTIAL | “PRO” is hardcoded for every plan; no Plus or Elite card | Never compared by picture; code and labels only. Code: Card in Membership.tsx |
| Member App | 09 Membership card, actions  | Membership · Pro card | 61:3487 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | PARTIAL | “PRO” hardcoded; benefits show only pause days; background photo absent from every production build (fq-02) | Side by side, this audit. Compared in dev build 21 Dec: pass. |
| Member App | 09 Membership card, actions  | Membership · Card flipped | 61:3692 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. |
| Member App | 09 Membership card, actions  | Pause · Requested | 61:3949 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. |
| Member App | 09 Membership card, actions  | Transfer · Requested | 62:4054 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. |
| Member App | 09 Membership card, actions  | Pause · Request | 61:3891 | `/app/membership/pause`, `/transfer` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); form controls differ | Compared in dev build 21 Dec: differences recorded. Pause reached Admin and came back (this audit) |
| Member App | 09 Membership card, actions  | Transfer · Request | 62:4010 | `/app/membership/pause`, `/transfer` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); form controls differ | Compared in dev build 21 Dec: differences recorded. Pause reached Admin and came back (this audit) |
| Member App | 09 Membership card, actions  | Pause · Not available | 62:3801 | `/app/membership/pause` | `src/app/(member)/app/_components/Membership.tsx` | PARTIAL | Generic “not available”; the reasons are missing | Never compared by picture; code and labels only. |
| Member App | 09 Membership card, actions  | Membership · Paused | 62:3848 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 14 First login, profile & me | Membership · Expiring soon | 432:51826 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 14 First login, profile & me | Membership · Expired | 432:51921 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 14 First login, profile & me | Membership · Upcoming | 432:52018 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 14 First login, profile & me | Membership · No membership assigned | 432:52115 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 09 Membership card, actions  | Benefits · Usage | 63:4088 | `/app/membership/benefits` | `src/app/(member)/app/_components/Membership.tsx` | PARTIAL | Only pause days; no PT days, classes or usage records (no benefit data model) | Side by side, this audit. Compared in dev build 21 Dec: differences recorded. 2 of 6 labels |
| Member App | 09 Membership card, actions  | Membership · Plus · No benefits | 63:4148 | `/app/membership` | `src/app/(member)/app/_components/Membership.tsx` | PARTIAL | No Plus tier | Never compared by picture; code and labels only. |
| Member App | 10 Streak & Milestones | Streak · Milestones | 65:4193 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); “You are here” missing | Compared in dev build 21 Dec: differences recorded. |
| Member App | 10 Streak & Milestones | Streak · Milestone unlocked | 65:4333 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Achievement · Green Belt | 143:5651 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Share · Preview · Midnight | 143:5766 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Share · Shared | 144:5676 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Streak · Milestones · Empty | 144:5792 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Share · Preview · Glass | 165:7064 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Share · Preview · Gold | 165:7102 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02) | Never compared by picture; code and labels only. Milestones and image export tested |
| Member App | 10 Streak & Milestones | Share · Device share sheet | 144:5585 | `/app/streaks (phone share sheet)` | `src/app/(member)/app/_components/Streaks.tsx` | COMPLETE | — | Never compared by picture; code and labels only. Uses the phone’s own share sheet |
| Member App | 10 Streak & Milestones | Share · Unavailable | 144:5728 | `/app/streaks` | `src/app/(member)/app/_components/Streaks.tsx` | PARTIAL | “Copy image” missing; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Personal training (Sara) | 359:49655 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | PARTIAL | Two trainers are hardcoded, not the gym’s real trainers; “Next free” missing; trainer photos absent; background photo absent from every production build (fq-02) | Side by side, this audit. Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · Trainers (directory) | 359:49931 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | PARTIAL | Two trainers are hardcoded, not the gym’s real trainers; “Next free” missing; trainer photos absent; background photo absent from every production build (fq-02) | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · Trainer profile (Kavya) | 359:50159 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | PARTIAL | Two trainers are hardcoded, not the gym’s real trainers; “Next free” missing; trainer photos absent; background photo absent from every production build (fq-02) | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · Packages · Single (Kavya) | 360:49693 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · Packages · Buddy (Kavya) | 360:50022 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Package details (Strength · Single 12) | 360:50275 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · My PT package · Waiting for payment (Anaya) | 360:50531 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Review booking | 360:51028 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | Sheet · Request package (Anaya) | 360:50504 | `/app/training (sheet)` | `src/app/(member)/app/_components/Training.tsx` | COMPLETE | — | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | Sheet · Cancel booking (Wed 9 Dec) | 361:51877 | `/app/training (sheet)` | `src/app/(member)/app/_components/Training.tsx` | COMPLETE | — | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | Sheet · What Kavya can see | 361:51897 | `/app/training (sheet)` | `src/app/(member)/app/_components/Training.tsx` | COMPLETE | — | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · My trainer (Sara) | 361:50129 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · My PT package (Sara) | 361:50447 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · Session history (Sara) | 361:50720 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row details differ | Compared in dev build 21 Dec: differences recorded. |
| Member App | 13 Personal training | PT · My trainer · No trainer yet (state) | 361:51928 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row details differ | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · My PT package · No active package (state) | 361:52128 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | VISUAL MISMATCH | Background photo absent from every production build (FQ-02); row details differ | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Choose a slot (Kavya) | 360:50768 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Needs one booking record shared with Trainer and Admin | Compared in dev build 21 Dec: differences recorded. Booking sent as Sara; trainer list unchanged (this audit) |
| Member App | 13 Personal training | PT · Request sent (pending) | 360:51254 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Needs one booking record shared with Trainer and Admin | Never compared by picture; code and labels only. Booking sent as Sara; trainer list unchanged (this audit) |
| Member App | 13 Personal training | PT · Booking · Pending (Mon 14 Dec) | 361:51229 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Needs one booking record shared with Trainer and Admin | Compared in dev build 21 Dec: differences recorded. Booking sent as Sara; trainer list unchanged (this audit) |
| Member App | 13 Personal training | PT · Booking · Confirmed (Wed 9 Dec) | 361:51446 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Needs one booking record shared with Trainer and Admin | Never compared by picture; code and labels only. Booking sent as Sara; trainer list unchanged (this audit) |
| Member App | 13 Personal training | PT · Booking · Pending (Fri 11 Dec) | 367:2 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Needs one booking record shared with Trainer and Admin | Never compared by picture; code and labels only. Booking sent as Sara; trainer list unchanged (this audit) |
| Member App | 13 Personal training | PT · Booking · Cancelled late (Sat 21 Nov) | 361:51662 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | PARTIAL | “Rule applied” and “ask reception to review” missing; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Booking · Cancelled late (Wed 9 Dec) | 367:164 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | PARTIAL | “Rule applied” and “ask reception to review” missing; background photo absent from every production build (fq-02) | Never compared by picture; code and labels only. |
| Member App | 13 Personal training | PT · Recommendation from Kavya | 361:51020 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Shows a fixed sample; a real trainer recommendation never arrives | Compared in dev build 21 Dec: differences recorded. Code: fixed “Full Body B” |
| Member App | 13 Personal training | PT · Recommendation accepted | 367:292 | `/app/training` | `src/app/(member)/app/_components/Training.tsx` | BACKEND BLOCKED | Shows a fixed sample; a real trainer recommendation never arrives | Never compared by picture; code and labels only. Code: fixed “Full Body B” |

### Admin Dashboard

| Application | Figma section | Screen/frame | Frame ID | Route | Component/file | Status | Missing work | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Admin Dashboard | 01 Overview | Overview · Owner · Desktop | 224:10056 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | PARTIAL | “PT bookings today” needs portal bookings | Side by side, this audit. Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Receptionist · Desktop | 226:10855 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · Desktop · Dark | 226:11639 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | PARTIAL | “PT bookings today” needs portal bookings | Side by side, this audit. Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · Loading | 228:10123 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · New gym (no data yet) | 228:10987 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · Widget failed to load | 228:11811 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · Tablet 768 | 230:10204 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overview · Owner · Phone | 230:10976 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 01 Overview | Overlay · Admin phone menu | 230:11750 | `/admin` | `src/app/(admin)/admin/(shell)/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Entitlements & usage | 71:4710 | `/admin/members`, `/admin/members/profile` | none | DESIGN BLOCKED | no benefit-allowance ledger | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Record usage | 71:4954 | `/admin/members`, `/admin/members/profile` | none | DESIGN BLOCKED | no benefit-allowance ledger | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory | 245:11990 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Side by side, this audit. Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory · Expiring soon | 245:12635 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory · No results | 245:13152 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Member quick view | 245:13480 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Overview | 246:13053 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership | 246:13467 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Payments | 246:13848 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Attendance | 247:13827 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Notes | 247:14388 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Overview · Deactivated | 247:14717 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member | 247:14980 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member · Validation errors | 247:15319 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Edit member | 247:15651 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Deactivate account | 247:15699 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) | 247:15729 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory (receptionist) | 267:25764 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory · Tablet | 270:25677 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory · Phone | 270:26029 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Directory · Dark | 271:28987 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Overview · Dark | 271:29571 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Member quick view · Tablet | 287:39372 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Sheet · Member quick view · Phone | 287:39427 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security | 474:52781 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security · Awaiting first sign-in | 474:53295 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security · Temporary password expired | 474:53811 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security (receptionist) | 474:54331 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reactivate account | 475:53764 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reset password | 475:53809 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Issue new credentials (expired) | 475:53869 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reset password · failed | 475:53929 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Edit member · Email already used | 475:53995 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership (receptionist) | 475:54127 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · after plan change | 479:55121 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member · Tablet | 481:56024 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member · Phone | 481:56390 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member · Validation errors · Tablet | 482:55440 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Members · Add member · Validation errors · Phone | 482:55817 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · Tablet | 482:56046 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · Phone | 482:56093 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security · Awaiting first sign-in · Tablet | 482:56141 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security · Awaiting first sign-in · Phone | 482:56501 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reset password · Tablet | 482:56713 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reset password · Phone | 482:56758 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Edit member · Tablet | 482:56804 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Drawer · Edit member · Phone | 482:56848 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · Tablet | 482:56893 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · Phone | 482:57322 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Deactivate account · Phone | 482:57603 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reactivate account · Phone | 482:57637 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · confirmed | 473:53008 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Sara Shah | 493:58963 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Sara Shah · confirmed | 493:59008 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Aarav Nair | 493:59060 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Aarav Nair · confirmed | 493:59105 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Rohan Das | 493:59158 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Credentials (one-time) · reset · Rohan Das · confirmed | 493:59203 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Overlay · Reset password · Aarav Nair | 493:59256 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · after extend 7 days | 498:58084 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · after extend 14 days | 498:58285 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Membership · after cancel | 498:58486 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Overview · after cancel | 513:62054 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 02 Members | Member · Profile · Security · after cancel | 513:62253 | `/admin/members`, `/admin/members/add`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/members/page.tsx` | PARTIAL | “Last sign-in” is not recorded | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Plans · Benefits & allowances | 70:4642 | `/admin/memberships`, `/admin/plans` | none | DESIGN BLOCKED | no benefit allowances; Plus benefits undefined [D7] | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Plans · Edit allowance · New version | 70:4854 | `/admin/memberships`, `/admin/plans` | none | DESIGN BLOCKED | no plan versions | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · All | 253:15167 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Expiring | 253:15726 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Plans · Catalogue | 253:16206 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | no plan tier, so no tier filter or grouping | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Plans · Create plan | 253:16547 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | no joining fee, minimum days per freeze or draft state | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Plans · Plan details | 253:16900 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | no price version history | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Sell membership | 253:17261 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Renew membership | 255:16840 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership | 255:16913 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Deactivate plan | 255:16977 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Membership sold | 255:17015 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Tablet | 270:26209 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Phone | 270:26544 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · All · Dark | 271:29954 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Lookup (receptionist) | 287:38624 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Resume membership | 477:54116 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend membership | 477:54183 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan | 477:54253 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · field errors | 478:54234 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · date before start | 478:54346 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · data changed | 478:54426 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · blocked · membership ended | 478:54471 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · blocked · paused | 478:54538 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · blocked · pause booked | 478:54605 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · blocked · queued renewal | 478:54672 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · blocked · not started | 478:54739 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership | 478:54806 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests | 479:54464 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Drawer · Pause request | 479:54957 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | Member’s note and freeze allowance missing; one “Decision note” is required even to approve, Figma asks a reason only to decline | Code read, this audit |
| Admin Dashboard | 03 Memberships | Drawer · Transfer request | 479:55039 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | “Note to member” and the decline-reason list missing; one “Decision note” is required even to approve | Code read, this audit |
| Admin Dashboard | 03 Memberships | Memberships · Assign membership · Tablet | 483:56709 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Assign membership · Phone | 483:57082 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests · Tablet | 483:57307 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests · Phone | 483:57697 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Drawer · Pause request · Tablet | 483:57939 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | Member’s note and freeze allowance missing; one “Decision note” is required even to approve, Figma asks a reason only to decline | Code read, this audit |
| Admin Dashboard | 03 Memberships | Drawer · Pause request · Phone | 483:57985 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | Member’s note and freeze allowance missing; one “Decision note” is required even to approve, Figma asks a reason only to decline | Code read, this audit |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership · Tablet | 483:58032 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership · Phone | 483:58088 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Resume membership · Tablet | 483:58145 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Resume membership · Phone | 483:58210 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend membership · Phone | 483:58276 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Change plan · Phone | 483:58337 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership · Phone | 483:58425 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests (receptionist) | 483:58608 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership · from request | 493:59306 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend · opened | 498:58695 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend · reason missing | 498:58740 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend · 14 days | 498:58816 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Extend · days out of range | 498:58876 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership · opened | 498:58975 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership · missing fields | 498:59017 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership · reason chosen | 498:59082 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Cancel membership · wrong code | 498:59133 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests · transfer approved | 498:59207 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Requests · transfer declined | 498:59360 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Drawer · Transfer request · decline without reason | 498:59520 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | “Note to member” and the decline-reason list missing; one “Decision note” is required even to approve | Code read, this audit |
| Admin Dashboard | 03 Memberships | Drawer · Transfer request · reason chosen | 498:59568 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | “Note to member” and the decline-reason list missing; one “Decision note” is required even to approve | Code read, this audit |
| Admin Dashboard | 03 Memberships | Memberships · Assign membership · backdated (owner) | 513:59889 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Assign membership · backdate blocked (receptionist) | 513:60038 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Memberships · Assign membership · custom discount (owner) | 513:60199 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | joining fee not approved (Q-02) | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership · over limit (owner) | 513:60352 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Overlay · Freeze membership · over limit (receptionist) | 513:60418 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 03 Memberships | Drawer · Transfer request · Tablet | 513:61134 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | “Note to member” and the decline-reason list missing; one “Decision note” is required even to approve | Code read, this audit |
| Admin Dashboard | 03 Memberships | Drawer · Transfer request · Phone | 513:61211 | `/admin/memberships`, `/admin/memberships/requests`, `/admin/plans`, `/admin/members/profile` | `src/app/(admin)/admin/(shell)/memberships/page.tsx` | PARTIAL | “Note to member” and the decline-reason list missing; one “Decision note” is required even to approve | Code read, this audit |
| Admin Dashboard | 04 Payments (offline only) | Payments · Overview | 256:16930 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · History | 256:17395 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · To reconcile | 256:17873 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · Desk (receptionist) | 256:18178 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Drawer · Record payment | 256:18399 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Drawer · Record payment · Validation | 256:18461 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Drawer · Receipt | 256:18523 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Overlay · Reverse payment | 256:18588 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · Overview · Tablet | 270:26711 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · Overview · Phone | 270:27037 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · Overview · Dark | 271:30459 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Payments · Overview · Phone · Dark | 271:33145 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Drawer · Record payment · Tablet | 287:39255 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 04 Payments (offline only) | Sheet · Record payment · Phone | 287:39313 | `/admin/payments` | `src/app/(admin)/admin/(shell)/payments/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Ready | 55:3287 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Side by side, this audit. Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Valid member · Confirm identity | 55:3379 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Checked in | 55:3485 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Identity not confirmed | 55:3586 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch; refusals are not logged as suspicious or sent to the owner | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Expired or replayed code | 57:3353 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Duplicate scan ignored | 57:3480 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Already inside | 57:3609 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Check out confirm | 57:3743 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Checked out | 58:3422 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Suspicious · verify identity | 58:3551 | `/admin/scanner`, `/admin/attendance` | none | DESIGN BLOCKED | no risk-signal rules or trusted-device model | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Concurrent scan conflict | 58:3679 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | BACKEND BLOCKED | no concurrent desks in a one-browser demo | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Scanner · Membership expired | 58:3815 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | demo pass picker replaces the camera, torch and camera switch | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Session history | 72:4780 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | no challenge or device log on a visit | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Security · Suspicious activity review | 72:5009 | `/admin/scanner`, `/admin/attendance` | none | DESIGN BLOCKED | no risk-signal rules or review workflow | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Inside now | 257:18050 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Today (receptionist) | 257:18562 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · History | 257:19040 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Drawer · Session detail | 257:19526 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | PARTIAL | no duplicate-scan count or challenge log on a visit | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Overlay · Manual check-in | 257:19593 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Overlay · Correct session | 257:19641 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Inside now · Tablet | 270:27197 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Inside now · Phone | 270:27562 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 05 Attendance & QR scanner | Attendance · Inside now · Dark | 271:30874 | `/admin/scanner`, `/admin/attendance` | `src/app/(admin)/admin/(shell)/scanner/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Directory | 258:19136 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Follow-ups | 258:19679 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Lead detail | 258:19946 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Drawer · Add lead | 258:20243 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Overlay · Log follow-up | 258:20311 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Overlay · Mark lead lost | 258:20369 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Directory · Tablet | 270:27751 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Directory · Phone | 270:28075 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Directory · Dark | 271:31330 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 06 Leads | Leads · Directory (receptionist) | 287:38036 | `/admin/leads` | `src/app/(admin)/admin/(shell)/leads/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Exercise library | 259:19992 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Drawer · Exercise detail | 259:20384 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | PARTIAL | no monthly count of how often members log an exercise | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Drawer · Add exercise | 259:20450 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | PARTIAL | no image or clip upload; a video link instead | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Workout plans | 259:20516 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | PARTIAL | one workout per plan; no weekly frequency, usage figures or “recommend to new members” | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Plan details | 259:20795 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | PARTIAL | one workout per plan; no weekly frequency, usage figures or “recommend to new members” | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Plan builder | 259:21079 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | PARTIAL | one workout per plan; no weekly frequency, usage figures or “recommend to new members” | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Exercise library · Tablet | 271:27406 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 07 Workout management | Workouts · Exercise library · Phone | 271:27664 | `/admin/exercises`, `/admin/templates` | `src/app/(admin)/admin/(shell)/exercises/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Business overview | 261:20962 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Business overview · Yearly | 261:21462 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Memberships & retention | 261:21967 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Attendance | 261:22435 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Overlay · Export report | 261:22940 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Business overview · Tablet | 271:27789 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Business overview · Phone | 271:28108 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 08 Reports & Analytics | Reports · Business overview · Dark | 271:31812 | `/admin/reports` | `src/app/(admin)/admin/(shell)/reports/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Directory | 263:22142 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | PARTIAL | no on-duty state, last-active time or signed-in devices for desk staff | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Profile | 263:22602 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | PARTIAL | no on-duty state, last-active time or signed-in devices for desk staff | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Roles & permissions | 263:22924 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Drawer · Add staff | 263:23400 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | PARTIAL | no phone or desk/shift field for desk staff | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Overlay · Deactivate staff | 263:23456 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Directory · Tablet | 271:28277 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | PARTIAL | no on-duty state, last-active time or signed-in devices for desk staff | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Directory · Phone | 271:28545 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | PARTIAL | no on-duty state, last-active time or signed-in devices for desk staff | Wording compared 23 Dec |
| Admin Dashboard | 09 Staff management | Staff · Roles & permissions · Dark | 271:32283 | `/admin/staff` | `src/app/(admin)/admin/(shell)/staff/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Streaks & milestones | 73:4846 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | PARTIAL | thresholds are “Proposed”, so approved levels are read-only | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Gym profile | 264:23007 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | PARTIAL | no logo, short name or website field | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Opening hours | 264:23372 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Attendance & membership rules | 264:23825 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Notifications & receipts | 264:24160 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | PARTIAL | no GSTIN (GST invoices are on the roadmap); member alerts are chosen by each member | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · My account | 264:24492 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | PARTIAL | no two-step sign-in or trusted devices | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Overlay · Unsaved changes | 264:24837 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Tablet | 271:28649 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Phone | 271:28897 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Settings · Opening hours · Dark | 271:32748 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 10 Gym settings | Overlay · Add special date | 274:31826 | `/admin/settings` | `src/app/(admin)/admin/(shell)/settings/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · Centre | 285:34902 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · Unread | 285:35278 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · All read | 285:35580 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · Centre · Tablet | 285:35919 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · Phone | 285:36238 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notification · Detail · Phone | 285:36388 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 11 Notifications | Notifications · Centre · Dark | 285:36441 | `/admin/notifications` | `src/app/(admin)/admin/(shell)/notifications/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Audit history · Log | 287:36176 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Audit history · Payments | 287:36654 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Drawer · Audit entry | 287:36958 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Audit history · Tablet | 287:37027 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Audit history · Phone | 287:37362 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Audit history · Log · Dark | 287:37508 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Drawer · Audit entry · Tablet | 287:39612 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 12 Audit history | Sheet · Audit entry · Phone | 287:39675 | `/admin/audit` | `src/app/(admin)/admin/(shell)/audit/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Expenses · Overview | 284:33494 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Expenses · History | 284:33998 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Drawer · Add expense | 284:34399 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Drawer · Expense details | 284:34470 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Overlay · Expense categories | 284:34534 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Expenses · Overview · Tablet | 284:34617 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Expenses · Overview · Phone | 284:34999 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Expenses · Overview · Dark | 284:35210 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Dark: scanned for contrast only. Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Drawer · Add expense · Tablet | 287:39483 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 13 Expenses | Sheet · Add expense · Phone | 287:39547 | `/admin/expenses` | `src/app/(admin)/admin/(shell)/expenses/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Sign in | 200:7724 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · 403 | 200:7754 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · 404 | 200:7777 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · 500 | 200:7800 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · 503 | 200:7826 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · Offline | 200:7850 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Admin · Error · Session expired | 200:7876 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Scanner · Camera permission denied | 200:7900 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | BACKEND BLOCKED | no camera scanning in Phase 1A | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Scanner · Scanner unavailable | 200:7984 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | BACKEND BLOCKED | no camera scanning in Phase 1A | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Overlay · Notifications | 269:25684 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 14 Responsive, States & Prot | Overlay · Account menu | 269:25740 | `/admin/login`, `/admin/*` | `src/app/(admin)/admin/login/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Directory | 346:845 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no specialisations or sessions done this week | Side by side, this audit. Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Overview | 346:1452 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | profile fields shown; no bookings, no checked identity or certificates | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Clients | 346:2018 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no next session per client | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Schedule | 348:941 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | PT hours and time off shown; no limits, no approve or decline | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Bookings | 348:1447 | `/admin/trainers`, `/admin/pt-packages` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | BACKEND BLOCKED | portal bookings aren’t shared with Admin | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Packages | 348:1970 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Attendance | 348:2508 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | leave is on the Schedule tab, not in the attendance figures | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Kavya Rao · Performance | 348:3037 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no cancellations, reply times or plans accepted | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Add trainer | 349:843 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | trainer phone is excluded by plan §12 | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Add trainer · Errors | 349:960 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | trainer phone is excluded by plan §12 | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Edit trainer (Kavya) | 349:1073 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no phone, photo review or PT-hours approval | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Approve trainer (Zoya) | 349:1197 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | the trainer’s submission is shown; no documents, verified badge or “Ask for changes” | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Suspend trainer (Kavya) | 349:1278 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no choice for upcoming bookings | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Deactivate trainer (Kavya) | 349:1345 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no booking count | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Assign a member | 349:1404 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Reassign client (Tanvi) | 349:1526 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no upcoming booking | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Trainers · Nisha Bhat · Reassign clients | 349:1636 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | no bookings on hold | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | PT packages · Catalogue | 351:843 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Edit package (Strength · Single 24) | 351:1525 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Edit package (Functional · Buddy 24) | 351:1683 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | how two buddies share sessions is not confirmed | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · New package · Validation | 351:1795 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | PT packages · Rules | 351:1941 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | PARTIAL | only confirmed rules are shown, read-only | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Payments · Desk · PT packages (receptionist) | 353:1161 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Payments · Desk · PT packages (receptionist) · Recorded | 353:1641 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Record PT payment (Anaya) | 353:2109 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Drawer · Package details (Strength · Single 12) | 366:82 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |
| Admin Dashboard | 15 Trainers & personal train | Modal · Deactivate package (Strength · Single 12) | 366:218 | `/admin/trainers`, `/admin/pt-packages`, `/admin/payments/pt` | `src/app/(admin)/admin/(shell)/trainers/page.tsx` | COMPLETE | — | Wording compared 23 Dec |

### Trainer Portal

| Application | Figma section | Screen/frame | Frame ID | Route | Component/file | Status | Missing work | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Trainer Portal | 01 Sign in & account states | Trainer · Sign in | 311:38226 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Sign in · Invalid credentials | 311:38270 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Sign in · Not a trainer account | 311:38321 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Forgot password | 311:38370 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Reset link sent | 311:38415 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Reset password | 311:38448 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Choose username · Taken | 311:38508 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Choose username · Invalid characters | 311:38575 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Choose username · Available | 311:38634 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Account pending approval | 311:38696 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Account suspended | 311:38748 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Trainer · Account inactive | 311:38800 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 01 Sign in & account states | Overlay · Session expired | 311:38846 | `/trainer/login`, `/forgot-password`, `/invite` | `src/app/(trainer)/trainer/invite/AcceptInvite.tsx`, `src/app/(trainer)/trainer/_components/Setup.tsx`, `src/app/(trainer)/trainer/_components/AccountState.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home | 313:38527 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Side by side, this audit. Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home · Checked in | 313:38886 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home · No clients | 313:39247 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home · No sessions today | 313:39357 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home · Loading | 313:39515 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 02 Home | Trainer · Home · Error | 313:39598 | `/trainer` | `src/app/(trainer)/trainer/_components/Home.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR attendance | 314:38984 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | BACKEND BLOCKED | Pass is simulated; nothing can scan it | Measured QA 23 Dec (119 of 128 frames). “Demo: there is no scanner here” |
| Trainer Portal | 03 QR attendance | Trainer · QR · Check-out pass | 314:39056 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | BACKEND BLOCKED | Pass is simulated; nothing can scan it | Measured QA 23 Dec (119 of 128 frames). “Demo: there is no scanner here” |
| Trainer Portal | 03 QR attendance | Trainer · QR · Expired | 314:39120 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · Attendance · Checked in | 314:39182 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · Attendance · Checked out | 314:39230 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR · Invalid | 314:39278 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR · Already checked in | 314:39327 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR · Already checked out | 314:39370 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR · Scanner unavailable | 314:39411 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · QR · Network error | 314:39454 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Trainer · Attendance history | 314:39491 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | PARTIAL | “Missed check-out · correction approved” row missing | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 03 QR attendance | Sheet · Request attendance correction | 314:39621 | `/trainer/qr`, `/trainer/attendance` | `src/app/(trainer)/trainer/_components/Shift.tsx` | PARTIAL | Request is saved, but the owner cannot answer it | Measured QA 23 Dec (119 of 128 frames). Admin shows it read only |
| Trainer Portal | 04 Profile | Trainer · Profile | 339:43493 | `/trainer/profile` | `src/app/(trainer)/trainer/_components/Profile.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 04 Profile | Trainer · Profile · Edit | 339:43661 | `/trainer/profile` | `src/app/(trainer)/trainer/_components/Profile.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 04 Profile | Sheet · Add a certification | 339:43793 | `/trainer/profile` | `src/app/(trainer)/trainer/_components/Profile.tsx` | PARTIAL | Certificate is never checked: no review in Admin, no private file storage | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 04 Profile | Trainer · Profile · Member preview | 339:43826 | `/trainer/profile` | `src/app/(trainer)/trainer/_components/Profile.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 04 Profile | Trainer · Profile · My activity | 339:43902 | `/trainer/profile` | `src/app/(trainer)/trainer/_components/Profile.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients | 320:39296 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · Search results | 320:39733 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · No search results | 320:39931 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · Filter Expiring | 320:40011 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · Empty | 320:40140 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · Loading | 320:40208 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Clients · Error | 320:40267 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Sheet · Sort clients | 320:40330 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Sara Shah (active) | 321:40109 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Neha Kapoor (buddy) | 321:40399 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Vikram Rao (expiring) | 321:40571 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Dev Kumar (no sessions left) | 321:40717 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Meera Joshi (completed) | 321:40858 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Aditya Nair (no active package) | 321:41010 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Trainer · Client · Booking history | 322:40357 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Sheet · Add trainer note | 322:40510 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Sheet · Request booking change | 322:40551 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 05 Clients | Sheet · Contact client | 322:40595 | `/trainer/clients` | `src/app/(trainer)/trainer/_components/Clients.tsx`, `src/app/(trainer)/trainer/_components/ClientProfile.tsx`, `src/app/(trainer)/trainer/_components/sheets.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Overview | 323:40420 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Single | 323:40543 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Buddy | 323:40815 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Single · 3 months | 323:41023 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Package details | 323:41188 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Package · Session breakdown | 323:41316 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Empty | 323:41827 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Active | 324:41254 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Expiring | 324:41445 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Trainer · Packages · Completed | 324:41537 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 06 Packages (read-only) | Sheet · Filter packages | 364:51133 | `/trainer/packages` | `src/app/(trainer)/trainer/_components/Packages.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Schedule · Day | 328:41592 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | “Open slot · members can request” reads “Free until…” (TI-07, to confirm) | Side by side, this audit. Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Schedule · Week | 328:41812 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Schedule · Day off | 328:42014 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Schedule · Loading | 328:42139 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Schedule · Error | 328:42203 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Availability · Weekly hours | 329:41829 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Sheet · Edit Wednesday hours | 329:41991 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Sheet · Edit hours · Conflicts | 329:42041 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Availability · Open slots preview | 329:42100 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 07 Schedule & availability | Trainer · Availability · Time off | 329:42257 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | PARTIAL | Time off waits forever: Admin cannot approve or decline | Measured QA 23 Dec (119 of 128 frames). Designed in 348:941 |
| Trainer Portal | 07 Schedule & availability | Sheet · Request time off | 329:42355 | `/trainer/schedule` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/Availability.tsx` | PARTIAL | Time off waits forever: Admin cannot approve or decline | Measured QA 23 Dec (119 of 128 frames). Designed in 348:941 |
| Trainer Portal | 08 Bookings | Trainer · Bookings · Requests | 330:42070 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking request · Sara (all checks pass) | 330:42251 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking request · Buddy (Neha + Isha) | 330:42377 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking request · Can’t confirm (package ends) | 330:42505 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking request · Clash | 330:42614 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking · Confirmed | 330:42724 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Sheet · Decline request | 330:42772 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Sheet · Suggest another time | 330:42801 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Bookings · No requests | 330:42849 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Bookings · Upcoming | 331:42465 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Booking · Upcoming (Kabir) | 331:42682 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Booking · Ready to close (Sara) | 331:42785 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Booking · No check-in (Arjun) | 331:42891 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Sheet · Mark session complete | 331:42995 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Completing a session does not reduce the package balance in Admin | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Sheet · Mark no-show | 331:43025 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Sheet · Cancel booking (trainer) | 331:43051 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 08 Bookings | Trainer · Booking · Marked complete | 331:43077 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | BACKEND BLOCKED | Completing a session does not reduce the package balance in Admin | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Bookings · Past | 331:43122 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Booking · Past no-show (Dev) | 331:43279 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 08 Bookings | Trainer · Booking · Past late cancellation (Sara) | 331:43382 | `/trainer/bookings` | `src/app/(trainer)/trainer/_components/Schedule.tsx`, `src/app/(trainer)/trainer/_components/BookingDetail.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts | 334:42924 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Side by side, this audit. Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Template library | 334:43156 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Template detail | 334:43302 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Edit template | 334:43424 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Sheet · Add exercise | 334:43581 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · No templates | 334:43620 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Sheet · Recommend to a client | 336:43220 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | BACKEND BLOCKED | The recommendation never reaches the member | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Recommend (Sara) | 336:43269 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | BACKEND BLOCKED | The recommendation never reaches the member | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Recommendations | 336:43368 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | BACKEND BLOCKED | The recommendation never reaches the member | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Recommendation (waiting) | 336:43502 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | BACKEND BLOCKED | The recommendation never reaches the member | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Client log (Sara) | 336:43592 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | BACKEND BLOCKED | Shows sample logs; the member’s real logs are not shared | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Workouts · Logs not shared (Kabir) | 336:43704 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 09 Workouts | Trainer · Session · Live (Sara) | 336:43766 | `/trainer/workouts` | `src/app/(trainer)/trainer/_components/Workouts.tsx`, `src/app/(trainer)/trainer/_components/LiveSession.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 10 Notifications & settings | Trainer · Notifications | 340:43721 | `/trainer/notifications`, `/settings`, `/help` | `src/app/(trainer)/trainer/_components/Settings.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 10 Notifications & settings | Trainer · Notifications · Empty | 340:43861 | `/trainer/notifications`, `/settings`, `/help` | `src/app/(trainer)/trainer/_components/Settings.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 10 Notifications & settings | Trainer · Settings | 340:43989 | `/trainer/notifications`, `/settings`, `/help` | `src/app/(trainer)/trainer/_components/Settings.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 10 Notifications & settings | Dialog · Sign out | 340:44129 | `/trainer/notifications`, `/settings`, `/help` | `src/app/(trainer)/trainer/_components/Settings.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 10 Notifications & settings | Trainer · Help & legal | 340:44142 | `/trainer/notifications`, `/settings`, `/help` | `src/app/(trainer)/trainer/_components/Settings.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Clients + client profile (1194×834) | 325:41239 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Training packages (834×1194) | 325:41562 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Schedule + requests (1194×834) | 332:42878 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Workouts (1194×834) | 340:44263 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Home (1194×834) | 365:139 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Desktop · Trainer · Schedule + requests (1440×900) | 365:540 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Side by side, this audit. Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · QR attendance + today (1194×834) | 539:63970 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | PARTIAL | “Missed check-out · correction approved” row missing | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Attendance history + correction (1194×834) | 539:64319 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | PARTIAL | “Missed check-out · correction approved” row missing | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Bookings + booking detail (1194×834) | 539:64704 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Schedule week + requests (1194×834) | 539:65136 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | BACKEND BLOCKED | Works alone; a real member’s booking never arrives and the member never hears back | Measured QA 23 Dec (119 of 128 frames). Member booking test, this audit |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Availability + member preview (1194×834) | 539:65698 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |
| Trainer Portal | 11 Tablet & desktop | Tablet · Trainer · Live session (Sara) (1194×834) | 539:66082 | the matching /trainer routes | `src/app/(trainer)/trainer/_components/TrainerShell.tsx` | COMPLETE | — | Measured QA 23 Dec (119 of 128 frames). |

### Shared

| Application | Figma section | Screen/frame | Frame ID | Route | Component/file | Status | Missing work | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Shared | Shared · 01 Error pages | Error · 404 · Desktop | 192:7289 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 404 for website and Trainer Portal | Side by side, this audit. Unknown URL shows the plain Next.js 404. Member and Admin have their own |
| Shared | Shared · 01 Error pages | Error · 404 · Mobile | 192:7323 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 404 for website and Trainer Portal | Unknown URL shows the plain Next.js 404. Member and Admin have their own |
| Shared | Shared · 01 Error pages | Error · 500 · Desktop | 192:7357 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 500 for website and Trainer Portal | No error boundary outside Member and Admin |
| Shared | Shared · 01 Error pages | Error · 500 · Mobile | 192:7394 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 500 for website and Trainer Portal | No error boundary outside Member and Admin |
| Shared | Shared · 01 Error pages | Error · 503 · Desktop | 192:7431 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 503 / maintenance page | No route or host page |
| Shared | Shared · 01 Error pages | Error · 503 · Mobile | 192:7466 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 503 / maintenance page | No route or host page |
| Shared | Shared · 01 Error pages | Error · 401 · Desktop | 192:7147 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 401 in this style | Apps redirect to sign-in; no shared page |
| Shared | Shared · 01 Error pages | Error · 401 · Mobile | 192:7184 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 401 in this style | Apps redirect to sign-in; no shared page |
| Shared | Shared · 01 Error pages | Error · 403 · Desktop | 192:7221 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 403 in this style | Trainer is redirected to their own home; no shared page |
| Shared | Shared · 01 Error pages | Error · 403 · Mobile | 192:7255 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled 403 in this style | Trainer is redirected to their own home; no shared page |
| Shared | Shared · 01 Error pages | Error · Offline · Desktop | 192:7501 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled offline page | No service worker or offline page |
| Shared | Shared · 01 Error pages | Error · Offline · Mobile | 192:7538 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled offline page | No service worker or offline page |
| Shared | Shared · 01 Error pages | Error · Session expired · Desktop | 192:7575 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled session-expired page | Member, Admin and Trainer have their own versions; this one is absent |
| Shared | Shared · 01 Error pages | Error · Session expired · Mobile | 192:7612 | any website or trainer URL | none (no not-found.tsx, error.tsx or global-error.tsx at the root or in (site)) | NOT IMPLEMENTED | Styled session-expired page | Member, Admin and Trainer have their own versions; this one is absent |

## 3. Public Website gap report

### Pages

| Page | Figma frame | Live now | What is missing |
|---|---|---|---|
| Home `/` | **None** | Works, 18 placeholder notes | Real claims, prices, hours and photos. "Enquire" (4 buttons) and the trial buttons lead to a 404 |
| Facilities `/facilities` | **None** | Works | Real photos and equipment. Page is 21 px too wide at 768 px |
| Programs `/programs` and 4 detail pages | **None** | Works | Owner confirmation of the programs |
| Trainers `/trainers` | **None** | Three "coming soon" cards | Real trainers |
| Blog `/blog`, 3 articles, categories | **None** | All articles are labelled Draft | Reviewed, published articles |
| About `/about` | 203:8668, 203:9076 | **Different page** from Figma | See section 5 |
| Plans and pricing `/plans` | **None** | **404** | Design, page and real prices |
| Free trial `/free-trial` | **None** | **404** | Design, page, form and confirmation |
| Contact `/contact` | 203:8790, 203:9188 | **404** | Page and form |
| Help Center | 205:9204, 205:9793 | **404** | Page, topic search, 8 topics |
| FAQs | 205:9340, 205:9919 | **404** | Page |
| Report a Problem | 205:9472, 205:10041 | **404** | Page, form, attachment |
| Feedback | 205:9631, 205:10180 | **404** | Page, form |
| Safety Guidelines | 203:8960, 203:9338 | **404** | Page |
| Privacy Policy `/privacy` | 201:7756, 201:7912 | **Placeholder** | The policy itself |
| Terms `/terms` | 201:8048, 201:8190 | **Placeholder** | The terms themselves |
| Cookie Policy | 201:8312, 201:8443 | **404** | Page and text |
| Membership Policy | 202:8212, 202:8347 | **404** | Page and text |
| Cancellation & Refund | 202:8464, 202:8594 | **404** | Page and text |
| Acceptable Use | 202:8707, 202:8847 | **404** | Page and text |
| 404 page | 192:7289, 192:7323 | Plain Next.js text | Styled page |
| 500, 503, offline | 192:7357, 192:7431, 192:7501 and mobile | None | Styled pages |

Figma does not give addresses for the unbuilt pages. The addresses tested, such as `/help` and `/faqs`, are the obvious ones, and none exists.

### Header (Figma 191:7165)

| Figma | Code (`src/content/site/home.ts`) | Status |
|---|---|---|
| Facilities, Programs, Trainers, Blog | Present, work | COMPLETE |
| About | Missing from the header (only in the footer) | NOT IMPLEMENTED |
| Contact | Missing from the header | NOT IMPLEMENTED |
| Help center (phone menu) | Missing | NOT IMPLEMENTED |
| Member login | Reads "Log in", works | VISUAL MISMATCH |
| Free trial day | Reads "Try for free", **404** | PARTIAL |
| Not in Figma | "Plans", **404** | Needs a decision |

### Footer (Figma 191:7318)

| Figma column | Figma link | In code (`src/content/site/story.ts`) |
|---|---|---|
| Gym | Facilities, Programs, Trainers, Blog, About MuscleHub | Present under "Explore", work |
| Gym | Contact Us | Present, **404** |
| Membership | Plans | Present, **404** |
| Membership | Free trial day | Present, **404** |
| Membership | Member login | Present, works |
| Membership | Membership Policy | **Missing** |
| Support | Help Center, FAQs, Report a Problem, Feedback, Safety Guidelines | **Whole column missing** |
| Legal | Privacy Policy, Terms & Conditions | Present in the bottom line, open placeholders |
| Legal | Cancellation & Refund, Cookie Policy, Acceptable Use | **Missing** |
| Visit and contact | Address, Phone and WhatsApp, Email, Hours | All show "To be confirmed". Figma has the same gap: the gym must supply them |
| Bottom | "Train better. Grow stronger." and the credit line | **Missing** |
| Not in Figma | Programs column; Instagram, YouTube and Facebook marked "Soon" without links | Needs a decision |

### Buttons and links that fail

| Label | Goes to | Where | Result |
|---|---|---|---|
| Try for free, Get a free trial day, See it for yourself, Book a free trial, Free trial day | `/free-trial` | All 15 pages | **404** |
| Plans | `/plans` | All 15 pages, header and footer | **404** |
| Enquire (monthly, quarterly, half-yearly, annual) | `/plans?plan=…` | Home | **404** |
| Contact, Ask a question, Visit us | `/contact` | All 15 pages | **404** |
| Instagram, YouTube, Facebook | Nothing | Footer | No link |

### Forms

| Form | Figma | Code |
|---|---|---|
| Contact, with "Message sent" | Yes | None |
| Report a Problem, with "Sent" | Yes | None |
| Feedback, with "Sent" | Yes | None |
| Free trial or plan enquiry | No design | None |

**No website page has a form.** `submitWebsiteEnquiry()` exists in `src/features/leads/data.ts`, but nothing calls it. A visitor has no way to reach the gym: no form, phone number, email or address.

### Checklist before the website can launch

- [ ] Contact page, form, validation, sent state and real delivery
- [ ] Free trial page and form (needs a design)
- [ ] Plans page with real prices (needs a design and Q-02)
- [ ] Help Center, FAQs, Report a Problem, Feedback, Safety Guidelines
- [ ] Six legal pages with text approved by a lawyer (Q-04)
- [ ] Header and footer rebuilt to Figma
- [ ] About page: choose the Figma content or the current content
- [ ] Styled 404, 500, 503 and offline pages
- [ ] Address, phone, WhatsApp, email, hours and social links (Q-01)
- [ ] Real or licensed photos. About 27 stock photos and 3 images without a recorded licence are listed in `src/content/placeholders.json`
- [ ] Published articles instead of drafts
- [ ] Search setup: every page is currently `noindex`, there is no `robots.txt`, and `src/app/sitemap.ts` covers only blog posts and is effectively empty
- [ ] 768 px width fault on `/facilities`. The page scrolls 21 px sideways; the cause was not traced
- [ ] The placeholder check, `scripts/check-placeholders.ts`, which is described in the documents but was never written

## 4. Functional workflow gaps

| Workflow | What works | What does not | Evidence |
|---|---|---|---|
| Visitor to lead | Admin can add and follow up leads | A visitor cannot send anything | No form on any page |
| Member asks to pause | **Works in one browser**: Sara sent it, the owner approved it, Sara's membership changed to Paused | Different devices | Browser test, this audit |
| Member asks to transfer | Request and decision work | Admin cannot send a note to the member | Code read |
| Member books a session | The member sees "Pending" | **The trainer never receives it.** The trainer's list stayed at 3 requests before and after | Browser test, this audit |
| Trainer confirms or declines | Works on the trainer's own samples | The member never hears back; Admin shows no bookings | `training.ts` and `trainer.ts` keep separate bookings |
| Trainer recommends a workout | The trainer sees it as waiting | **The member always sees a fixed sample** from "Kavya" | `Training.tsx` |
| Session completed | Trainer's own count changes | The package balance in Admin does not | Project documents, code |
| Member's trainer directory | Browse, packages, slots | Two fixed trainers, not the gym's real ones. Admin has only Bharat | Browser test, this audit |
| Time off and shift corrections | The trainer can ask; the owner can see them | The owner cannot answer | Project documents |
| Trainer changes PT hours | Saves at once | Figma 348:941 says the owner must approve (TI-08) | Undecided |
| QR check-in | Full flow with a simulated scan | No camera. The code is a fixed picture | `/app/qr`, `/admin/scanner` |
| Custom workout | Choose, order, set targets, start | Cannot be named and kept | Code read |
| Report, feedback, account deletion | Form and confirmation | Nobody receives them | Screens say "Nothing is sent" |
| Password reset, trainer invitation | Full flow | Email goes only to a demo outbox | Code read |

**Permissions, checked in the browser:** the receptionist was refused on all 10 owner-only modules tried, including staff, expenses, audit, settings and PT packages. A trainer opening `/admin` or `/app` was sent back to `/trainer`. A client or package that is not theirs shows "This client isn’t yours" or "This package isn’t one of your clients’". **All of this runs in the browser, so anyone can bypass it with developer tools.**

**Smaller faults**

- Unknown addresses under `/admin` and `/app` show the right page but answer "200 OK" instead of 404.
- `/admin/announcements` does not exist. No approved design exists either (FQ-13).
- The demo tools at `/admin/_dev` and `/admin/_design` are included in demo builds.
- `/app` loads 181.2 KB against its 180 KB limit, according to the project's own measurement.

## 5. Visual mismatch report

**How this was compared.** This audit placed 18 app screens beside their Figma frames by eye, from a production demo build. The rest relies on earlier QA: Member (54 captures on 21 December), Admin (44 frames by eye, all 283 by wording) and Trainer (119 frames measured for size, colour and text). Nothing here is a pixel-difference test.

| Area | Frame | Difference | Cause |
|---|---|---|---|
| **Most Member App screens** | 24:903, 61:3487, 51:2955, 63:4088, 359:49655 and others | **Figma has a full-screen photo behind the glass cards. The production build shows plain navy** | `MemberPhoto` in `AccountUI.tsx:7` shows photos only in development, because the photo rights are unresolved (FQ-02). Home, sign-in, edit profile, help and error screens do have photos |
| Member workouts | 24:903 | "View Plan" instead of "Change Plan"; no custom-workout section | Not built |
| Member card | 60:3602, 61:3487 | Always says "PRO" | Hardcoded; plans have no tiers |
| Member benefits | 63:4088 | One pause card instead of three rings and a usage list | No benefit data |
| Member QR | 51:2955 | No "This phone" chip or live clock; extra "Simulate" buttons push content down | Demo tools |
| Member personal training | 359:49655 | No trainer photos, no "Next free" time | Photos and shared data |
| Member, various | See section 2 | Row density, sheet height, headers, charts | Recorded on 21 December, not corrected |
| Website About | 203:8668 | Different headline, layout and content. Figma: "Gym software that stays out of the way." Code: "A gym built around the people who show up." | The code follows the written specification |
| Website Privacy | 201:7756 | Short list instead of the full page | Placeholder |
| Website 404 | 192:7289 | Unstyled Next.js text | Not built |
| Website header, footer | 191:7165, 191:7318 | See section 3 | Older structure |
| Admin scanner | 55:3287 | Figma: full screen, black camera view, desk and online labels, torch and sound. App: normal page with sidebar and a pass picker | No camera in this phase |
| Admin trainers | 346:845 | No specialisation or "Done this week" columns; adds "Floor shift" | No data |
| Trainer Home | 313:38527 | Initials instead of a photo until one is uploaded | FQ-02 |
| Trainer schedule | 328:41592 | "Free until 7:00 am" instead of "Open slot · members can request" | Deliberate, to confirm (TI-07) |

**Close matches in this audit, apart from sample data:** Member Home, Admin Overview in light and dark, Admin Members, Trainer Home, Trainer Schedule on phone and desktop, and Trainer Workouts.

**Admin dark theme:** one frame was compared (226:11639). The others were only scanned for contrast.

## 6. Backend and production blockers

There is no server code, API or database in the repository. `src/services` holds a browser-only mock.

| Area | State | Severity |
|---|---|---|
| Authentication | Runs in the browser, with demo accounts. Their passwords are published in `src/services/fixtures/README.md` | **Critical** |
| Permissions | Checked only in the browser. Anyone can edit the saved data and become the owner | **Critical** |
| Database | None. Data is in `localStorage`, separate for each browser, and lost when it is cleared | **Critical** |
| Trainer isolation | Works on screen, not enforced by a server | **Critical** |
| Safety guard and headers | Fixed on `production-readiness`, **not on GitHub** | **Critical** until merged |
| Owner two-step sign-in | No design, no code | High |
| Email | None. Resets and invitations go to a demo outbox | High |
| Rate limiting | Sign-in attempts are counted only in the browser | High |
| `main` branch protection | Not switched on, according to the project's security notes. Not rechecked | High |
| QR codes | No signed code, no scanner, no trusted phone | High |
| Input validation | In the browser only | High, with the backend |
| File uploads | Photos stay in the browser. Type and size checks only; no private storage for certificates | Medium |
| Content policy | Present, but allows inline scripts | Medium |
| Monitoring, alerts, backups, restore test | None | High before launch |
| Privacy law, consent, under-18s, health data | Undecided while the app is designed to hold health data (Q-04, Q-05, Q-10) | High before launch |
| Image rights | Member photos and 3 website images not cleared; exercise media missing | Medium |
| Environment variables | Only `NEXT_PUBLIC_SITE_URL` today. Backend variables are not defined yet. | Open |
| Hosting | No Vercel project and no deployment settings. The domain is undecided (Q-03). `musclehub.com` shows another site's "Coming Soon" page | Open |
| CI/CD | Checks run on pull requests and on `main` and `trainer`. There is no deployment step | Open |

**What must be moved to a server:** sign-in and sessions, every permission check, every trainer and member boundary, all writes, totals and balances, QR codes, uploads, email and the audit log. The plan is in `.design-system/09-development/PRODUCTION-READINESS.md`, section 5. That document does not list the Public Website gaps in this report.

## 7. Missing Figma designs and product decisions

### No approved design found

| Screen | Needed for |
|---|---|
| Home, Facilities, Programs, Trainers and Blog | They exist in code, built from the written specification, so they cannot be checked against Figma |
| **Plans and pricing page** | Launch: linked from every page |
| **Free trial page and form** | Launch: the main button of the site |
| Website on tablet | Only 1440 px and phone frames exist |
| Owner two-step sign-in | Launch |
| Answering a trainer's shift correction | Trainer attendance |
| Approving one change to PT hours | Depends on TI-08 |
| Trainer change-password form | Currently a reset link (TI-06) |
| Announcements | FQ-13 |
| Goals, Personal Records and Body Metrics as separate member screens | Later |
| Trainer Messages | Marked future |

Member tablet and desktop are deferred by the owner and are not a gap.

### Decisions needed from you

| Decision | Reference | Holds up |
|---|---|---|
| Start the backend phase | C-31 | Everything critical |
| Which About page is right: Figma's (about the software) or the current one (about the gym) | New | About page |
| Keep "Plans" in the header, or follow Figma | New | Header |
| Gym name, address, phone, WhatsApp, email, hours | Q-01 | Website, receipts |
| Plans, prices, joining fee | Q-02 | Plans page, sales |
| Domain | Q-03 | Email, launch |
| Legal text, data retention | Q-04 | Six legal pages |
| Under-18 members | Q-05 | Registration |
| Health form or waiver | Q-10 | Registration |
| Which website claims are true | Q-17 | Home |
| Photo rights, or new photos | FQ-02 | Member App look, website |
| Plus, Pro and Elite: do tiers and benefits exist? | D7 | Card, benefits, 4 Admin frames |
| Must the owner approve PT hours? | TI-08 | Trainer schedule |
| Buddy credits, validity, refunds, trainers who leave | Q-20, Q-22, Q-23, Q-28 | Packages |
| What counts as a suspicious scan | New rule | 2 Admin frames |

## 8. Prioritized remaining work

Complexity: S is small, M is medium, L is large, XL is a project of its own.

| Priority | Application | Task | Reason | Dependencies | Estimated complexity |
|---|---|---|---|---|---|
| P0 | All | Get the safety guard and headers onto GitHub `main` | The current `main` can go live with published passwords | Your approval to merge | S |
| P0 | All | Build the database, server sign-in and server permissions | Nothing is shared or protected today | Your go-ahead, accounts | XL |
| P0 | All | Replace the browser mock behind each feature | Screens must read real data | Database | XL |
| P0 | All | Email for resets and invitations | Nobody can recover an account | Domain, provider | M |
| P0 | All | Rate limits and server validation | Open to guessing and bad data | Server | M |
| P0 | Admin | Two-step sign-in for the owner | One password protects everything | Design, server | M |
| P0 | Website | Contact page, form and delivery | Visitors cannot reach the gym | Q-01, server | M |
| P0 | Website | Free trial page and form | The main button is broken | Design, server | M |
| P0 | Website | Plans page | Linked everywhere, broken | Design, Q-02 | M |
| P0 | Website | Privacy, Terms and four other policies | Legal need | Lawyer, Q-04 | M |
| P1 | Website | Header and footer to Figma | 3 header links and 9 footer links missing, including the whole Support column | Pages above | S |
| P1 | Website | Help, FAQs, Report, Feedback, Safety | 14 approved frames not built | Content, server for forms | L |
| P1 | Website | About page to the chosen content | Does not match Figma | Your decision | S |
| P1 | Website, Trainer | Styled 404, 500, 503 and offline | Plain error text today | None | S |
| P1 | Website | Real details, photos and articles; search setup | Placeholders and `noindex` | Q-01, Q-17, FQ-02 | M |
| P1 | All | One booking record for Member, Trainer and Admin | Bookings never arrive | Database | L |
| P1 | Member, Trainer | Deliver real recommendations and shared logs | The member sees a fixed sample | Database | M |
| P1 | Member, Admin | Signed QR code and camera scanning | Check-in is simulated | Server | L |
| P1 | Member | Production photos | Most screens lose their look | FQ-02 | S |
| P1 | Member | Real trainer list, prices and photos | Two hardcoded trainers | Database | M |
| P1 | Member | Remove hardcoded "PRO"; benefits and tiers | Wrong for most plans | D7 | M |
| P1 | Admin | Approve or decline time off and corrections | Requests wait forever | Time off has a design; corrections do not | M |
| P1 | Admin | Certificate and identity review | Trainers are not checked | Private storage | M |
| P1 | All | Monitoring, backups, restore test, hosting, deployment step | Needed to run safely | Accounts | M |
| P1 | All | Test on real iPhones, Safari and Firefox | Only Chromium was tested | None | M |
| P2 | Member | More plans and workouts; exercise photos or video | 18 workout frames have no content | Content, rights | L |
| P2 | Member | Named custom workouts and a plan catalogue | Designed, not built | None | M |
| P2 | Member | Correct the recorded visual differences | Rows, sheets, charts, headers | None | L |
| P2 | Admin | Pause and transfer drawers to Figma | Notes, allowance and reason list missing | None | S |
| P2 | Admin | Remaining partial frames | Staff status, session log, plan versions and others | Some need decisions | L |
| P2 | Website | 768 px width fault | 21 px sideways scroll | None | S |
| P3 | Admin | Compare every dark frame by picture | Only one was compared | None | M |
| P3 | All | Correct 404 answers under `/admin` and `/app` | They answer 200 | None | S |
| P3 | Tests | Fix two timing-sensitive tests; make the link test fail on broken pages | False alarms and hidden faults | None | S |
| P3 | Member | Bring `/app` under 180 KB | 1.2 KB over | None | S |

## 9. Release readiness

| Area | Verdict | Why |
|---|---|---|
| Figma coverage | **NOT READY** | 344 of 626 counted frames are complete on demo data. 40 are not built, 26 of them on the website. The Plans and Free trial pages have no design |
| Frontend implementation | **NOT READY** | Admin and Trainer are close. The Member App loses most photos in production. The website is far behind |
| Functional completeness | **NOT READY** | Most flows work inside one browser. Bookings, recommendations, enquiries, email and scanning do not work for real |
| Public website completeness | **NOT READY** | No approved website frame is complete. The main buttons fail and there is no form |
| Backend readiness | **NOT READY** | Nothing exists. A plan is written |
| Security readiness | **NOT READY** | Sign-in and permissions run in the browser. The fixes made so far are not on GitHub |
| Deployment readiness | **NOT READY** | The safe build refuses to deploy on purpose. No host, domain, email or monitoring |
| Overall production readiness | **NOT READY** | All of the above |

As a **supervised demo on your own computer**, with `pnpm demo build` and `pnpm demo start`, the Member App, Admin Dashboard and Trainer Portal are **READY WITH LIMITATIONS**. Do not put that demo on a public address.

## What this audit did not check

- Real phones, Safari and Firefox.
- Every frame by picture. 18 were viewed side by side here; section 2 says what supports each other row.
- Which 44 Admin frames were compared by eye earlier. The inventory does not name them.
- Figma's Present mode and its prototype links.
- GitHub settings, such as branch protection, and any Vercel or domain account.
- Legal accuracy of any text.
