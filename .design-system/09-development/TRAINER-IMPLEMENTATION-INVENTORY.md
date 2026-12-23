# Trainer Portal implementation inventory

On `main` since `d2363ea`. Built on branch `trainer` from `f9eb20d`, with the Admin branch merged in on 2026-12-23 (see [After the Admin merge](#after-the-admin-merge)). Frontend only, on demo data (C-31, C-35). Figma source: the 12 "TRAINER PORTAL" sections of the MuscleHub file.

## Routes

| Figma section | Routes under `/trainer` | Code (`src/app/(trainer)/trainer/_components`) |
|---|---|---|
| 01 Account access, first visit, account states | `/login`, `/invite`, `/forgot-password`, `/reset`; set-up and account states show in the shell | `invite/AcceptInvite`, `Setup`, `PasswordForm`, `ProfileFields`, `AccountState` |
| 02 Home | `/` | `Home` |
| 03 Shift pass, 04 Attendance | `/qr`, `/attendance` | `Shift` |
| 05 Clients | `/clients`, `/clients/[id]`, `/clients/[id]/bookings` | `Clients`, `ClientProfile`, `sheets` |
| 06 Packages | `/packages`, `/packages/single`, `/packages/buddy`, `/packages/offers/[id]`, `/packages/clients`, `/packages/clients/[id]` | `Packages` |
| 07 Schedule and availability | `/schedule`, `/schedule/availability`, `/schedule/time-off`, `/schedule/slots` | `Schedule`, `Availability` |
| 08 Bookings | `/bookings`, `/bookings/[id]` | `Schedule`, `BookingDetail` |
| 09 Workouts | `/workouts`, `/workouts/library`, `/workouts/templates/new`, `/workouts/templates/[id]`, `/workouts/templates/[id]/edit`, `/workouts/recommend`, `/workouts/recommendations`, `/workouts/recommendations/[id]`, `/workouts/logs/[id]`, `/workouts/live/[id]` | `Workouts`, `LiveSession` |
| 10 Profile, settings, help | `/profile`, `/profile/edit`, `/profile/preview`, `/profile/activity`, `/notifications`, `/messages`, `/settings`, `/help`, `/help/[topic]` | `Profile`, `Settings` |
| 11 Tablet and desktop | all of the above: tab bar below 1024 px, side rail from 1024 px | `TrainerShell`, `ui/layout` |
| 12 States | loading, empty, error, blocked and not-found states inside each screen | `portal`, `ui/base` |

Data: `src/features/trainer/data.ts` → `src/services/contracts/trainer.ts` → `src/services/mock/services/trainer.ts`. Rules shared by screens and service: `src/lib/trainer/rules.ts`. Who may open the portal, and what is theirs: `src/services/mock/services/trainer-access.ts`. Tests: `tests/unit/services/trainer.test.ts`, `trainer-access.test.ts`, `tests/e2e/trainer-portal.spec.ts`, `admin-trainer-invite.spec.ts`.

## Decisions and conflicts to confirm

These have no C-numbers yet: `main` is changing at the same time, so number them in DECISIONS-LOG when the branch is integrated. "Approve" means the code differs from an approved rule and the owner has to choose.

| Id | Now on this branch | Spec or Figma | Affects Admin | Safest approach | Owner |
|---|---|---|---|---|---|
| TI-01 | 24-hour invitation link, then the owner approves | **Decided 2026-12-23: 24-hour invitation link** and mandatory approval. Built | Yes, most of all | Follow [TRAINER-INVITATION-PLAN](TRAINER-INVITATION-PLAN.md) | Decided |
| TI-02 | The invitation sets the password; set-up has 2 steps: username, profile | **Decided 2026-12-23:** 2 steps, as in Figma; the owner suggests the username, the trainer confirms or changes it once | Yes | Follow the plan | Decided |
| TI-03 | The demo trainer stays Bharat, with Figma's client list and the members Admin assigns; the Kavya Rao account is gone | C-84 fixes Bharat; Figma shows Kavya | No | Keep | Confirm |
| TI-04 | Neutral wording instead of "his" or "her" | Figma uses gendered words in a few places | No | Keep | Confirm |
| TI-05 | Reset links last 1 hour | C-54 | No | Keep | None |
| TI-06 | "Change password" sends a reset link | Figma has the row, no form | No | Keep: one password flow | Confirm |
| TI-07 | Free time in the agenda reads "Free until 7:00 am" | Figma: "Open slot · members can request" | No | Keep: a gap can be shorter than a session | Confirm |
| TI-08 | Availability changes save at once | TR-9 (Proposed): the trainer proposes, the owner approves. Figma’s Admin frame 348:941 says “Changes to PT hours: Need your approval” (found 2026-12-23), but the portal frames show no waiting state | Yes: approval needs an Admin queue | Keep for the demo; decide before the backend | **Approve** |
| TI-09 | Shift pass is also in the Profile menu; the template editor adds "Move up" and a note | Not in Figma | No | Keep | Confirm |
| TI-10 | Time off, corrections, photos and member answers stay "waiting" | The owner approves them | Yes. Since 2026-12-23 the owner sees time off and corrections, but can’t answer them. Time off has a design (348:941); corrections have none | Build the time-off decision next | None |

## After the Admin merge

- The owner's record (`coaching.coaches`) decides access. Invited, incomplete, pending, suspended, inactive or unknown trainers get no client data and can't act.
- A new trainer starts with no clients. Members appear when the owner assigns them or the desk sells them a package, and disappear when the assignment ends.
- Username, shift hours, packages on offer and shifts now come from Admin's records.
- The three demo account states also appear in Admin's trainer list, once someone has signed in to them.
- How it works, evidence and limits: [integration plan](ADMIN-TRAINER-INTEGRATION-PLAN.md) §11.

## Final audit, 2026-12-23

Written before the merge. "Joining the Admin work" is resolved in the integration plan §11.


### Figma comparison

Text, size, weight, colour, position, box, radius and fill were exported from the 119 trainer frames and compared with the running app: 40 routes at 393 px, 834 px, 1194 px and 1440 px, plus 50 states opened by script (sign-in errors, set-up, account states, scan results, booking variants, live session). Seven tablet frames were also compared as pictures. This is not a pixel-perfect certificate: Figma has one 834 px frame and one 1440 px frame, and different sample people and wrapped text shift positions.

Corrected: tab and rail label colours, and Notifications under Profile; 60 % and 82 % text levels; tile, field, avatar, icon and chevron sizes; label-above fields; "Done" and "Completed" labels; "Verified by the gym"; preview banner and buttons; status labels centred in rows; week labels ("1 clash", "1 needs you"); template library beside its template from 1024 px; Home agenda, booking heading and "Request a correction" on wide screens.

Left as they are, on purpose:
- Inputs use 16 px text on touch screens, or iOS zooms the page.
- The error line on sign-in and username is 13 px (Figma 12 px): the field is shared with the Member App.
- Library and Availability keep the phone header (back key, title) on tablet instead of Figma's large title.
- Clients keeps the count and "Sort" on tablet.
- The tab bar is translucent, as in Figma, so its labels fade while a white button passes under it.

### Joining the Admin work

Checked by merging copies of both trees as they were on 2026-12-23 (Admin uncommitted on `main` and still changing, same base `f9eb20d`).

| File | Trainer adds | Old saved data and Member App | Git result |
|---|---|---|---|
| `mock/index.ts` | One import, one `trainer` service | Unchanged | Merges |
| `store/records.ts`, `store/record-schemas.ts` | One optional `trainer` field on a user | Old data stays valid | Merges |
| `services/auth.ts` | Username sign-in, demo trainer accounts, trainer reset link | Member and Admin sign-in unchanged | 2 conflicts |
| `tests/unit/contracts/boundary.test.ts` | `trainer.ts` in the list of contracts | Test only | 1 conflict |

Git conflicts:
1. `auth.ts` imports: keep both sides.
2. `auth.ts` sign-in check: keep Admin's condition, and in its `valid` line use `(user.trainer ? firstTrainerVisit : firstVisit).temporary` for the first visit. Taking Admin's side alone locks the demo's new trainer out.
3. `boundary.test.ts`: keep both file names.

Git does not flag these:
1. **Wrong identity.** `services/trainer.ts` gives any trainer without a `trainer` record the demo trainer's username, clients and bookings (`seededTrainer`, in `get` and `act`). Only the demo trainer lacks one on this branch, but every trainer who accepts an Admin invite would. Create `newTrainer(now)` when the invite is accepted, and seed the demo trainer only.
2. **Two records of one trainer.** Admin keeps username, status, shift, capacity, clients and packages in `data.coaching`; the portal keeps its own in `user.trainer`. Approvals, assignments and sales in Admin would not reach the portal, and an Admin username would not sign in. Make `data.coaching` the source for what the owner controls.
3. **Waiting and suspended trainers.** Admin makes the `staff` row inactive, so sign-in answers "wrong details" and the portal's waiting and suspended screens never show.
4. **Staff-issued passwords.** Admin's `rt.actor()` refuses an account whose password still expires. This matters only if trainers get temporary passwords after all (TI-01).
5. **Password reset.** The reset does not replace a saved `credential`, so it would not change an invited trainer's password. The gap is in the shared reset and also covers Admin's own accounts.

Order of work, and how points 1 to 5 are resolved: see [TRAINER-INVITATION-PLAN](TRAINER-INVITATION-PLAN.md). The owner numbered the decisions of 2026-12-23 TI-01 to TI-05; that plan lists them as INV-1 to INV-5, because TI-02 to TI-10 here mean other points.

### Checks on the final code

| Check | Result |
|---|---|
| TypeScript, ESLint, production build | Pass |
| Unit tests | 1,031 of 1,031 |
| Trainer browser tests | Desktop 23 of 23; mobile 15 passed, 8 skipped |
| Sign-in, onboarding, shells, demo tools, shared states | Desktop 64 passed, 1 skipped; mobile 62 passed, 3 skipped |
| Member App | Desktop 30 of 30; mobile 29 of 30 |
| Website | Desktop 72 of 72; mobile 69 passed, 3 skipped |

Browser tests ran one at a time. The one failure is the Member Home size sweep on mobile (`member-home.spec.ts:114`): it ran out of its 90 s limit with no check failing. The untouched base `f9eb20d` needs 87 to 97 s for it on the same machine and this branch 103 to 107 s; with a 180 s limit both pass at all 12 sizes. Member Home itself loads no slower (median 0.4 s, base 0.5 s). Raise the limit or split the test on `main`.

Complete suite before the commit, 2026-12-23 (both projects together, 5 workers), same code: an earlier run gave 364 passed, 15 skipped, 1 failed (this test, on time); the last run gave 365 passed, 15 skipped, 0 failed. In that last run the mobile sweep took 58.9s; alone it took 46 s, and 51 s with no limit. So it is intermittent and depends on machine load, not fixed: it can time out again on a slow or busy machine. This branch does not change Member Home or the test. The split into one test per size is already on the `admin` branch (`1751695`) and arrives with the merge.

## Known limits

- Demo bookings are not shared between the Member App and the Trainer Portal: each has its own demo data. The backend joins them.
- Admin has no screens yet to approve time off, corrections and photos.
- The trainer photo from Figma shows only in development (FQ-02). Other builds show initials until a photo is uploaded.
- Messages says "Coming later", as in Figma.
