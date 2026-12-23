# Admin and Trainer Portal: integration plan

**Status, 2026-12-23: `admin` (`1751695`) is merged into local branch `trainer` (`ceaca3c`), with the changes in section 11. Not on `main`, not pushed.** Sections 1 to 10 are the plan as written before the merge.

This plan says how the two bodies of work become one app. It builds on [TRAINER-INVITATION-PLAN](TRAINER-INVITATION-PLAN.md), whose decisions INV-1 to INV-7 stand.

## 1. Where the work is

| | Admin | Trainer Portal |
|---|---|---|
| Folder | `mussel-hub` | `mussel-hub-trainer` |
| Branch and base | `main` at `f9eb20d`, same as `origin/main` | `trainer` at `f9eb20d`, local only, no commits of its own |
| Work | Uncommitted | Uncommitted |

Copies: `mussel-hub-codex-backup-20261223` (Codex's work before the takeover, untouched) and `mussel-hub-integration-snapshot-20261223` (both worktrees at the start of this task; the edits listed in the Admin inventory's verification section came after it).

## 2. Is the invitation flow ready?

| # | Required step | Admin worktree | Trainer worktree | At integration |
|---|---|---|---|---|
| 1 | Admin creates a trainer | Done | — | Keep Admin |
| 2 | Unique, single-use link | Done | — | Keep Admin |
| 3 | Expires after 24 hours | Done, tested at the exact limit | — | Keep Admin |
| 4 | Trainer opens the link | Done at `/admin/trainer-invite` (interim) | No invitation page | Move to `/trainer/invite` |
| 5 | Sets a password | Done | Uses a shared temporary password | Remove the temporary password |
| 6 | Confirms or changes the username once | Done | Done, against its own record | One schema, one record |
| 7 | **Completes the profile** | **Missing: approval is requested straight after the username** | Done | Portal's profile step sets `pending_approval` |
| 8 | Pending approval | Done | Done | Portal screen, Admin state |
| 9 | No dashboard while pending | Done in the service | Done from `user.trainer.status` | Read `Coach.status` |
| 10 | Owner approves | Done | — | Keep Admin |
| 11 | Full dashboard | Interim page only | Done | Portal |

| Also required | State |
|---|---|
| Resend, revoke, email correction, and expired, used, revoked, replaced and invalid links | Done and tested in Admin |
| Suspended and inactive | Done in Admin's service; the portal has the screens but reads its own status |
| Username uniqueness | Among trainers, invited ones included. Members have no usernames yet |
| Password reset | Fixed in Admin on 2026-12-23: a reset now replaces the password an invited trainer or receptionist chose, and signs out other sessions. Seeded demo accounts keep the shared password (C-53). A temporary member password is still replaced at first sign-in, not by a reset |
| Reset link address | Trainers go to `/trainer/reset` only on the trainer branch |
| Assigned clients and PT packages | **Not shared.** Admin writes `data.coaching`; the portal reads its own copies in `user.trainer` |

So each side works alone, and the complete journey exists only after integration.

## 3. Route ownership

| Route | Owner |
|---|---|
| `/admin/**` | Admin. `/admin/trainer-invite` becomes a redirect |
| `/trainer/**`, including the new `/trainer/invite` | Trainer Portal |
| `/app/**`, `/login`, `/auth/**`, website | Unchanged |

No route exists on both sides with different content except `/trainer` itself, where the portal replaces the small interim page.

## 4. Shared files

A trial merge of copies of both trees (outside both worktrees) gave these results. "Clean" means Git merges it without a conflict.

| File | Git | Source of truth and merged result |
|---|---|---|
| `src/services/mock/services/auth.ts` | 2 conflicts | **Merge.** Imports: both. Sign-in: Admin's credential check, with the portal's first-visit password inside `valid` until section 6 removes it |
| `src/features/auth/components/SessionGate.tsx` | 3 conflicts | **Merge.** Keep both props (`status`, `holdExpired`). The redirect waits on both: `redirectTo && !signingOut && !idledOut && !expired` |
| `tests/unit/contracts/boundary.test.ts` | 1 conflict | **Merge.** List `staff.ts` and `trainer.ts` |
| `src/app/(trainer)/trainer/_components/TrainerHome.tsx` | Changed on Admin, deleted on trainer | **Trainer.** `Home`, `Setup` and `AccountState` replace it. Admin's account-state message has its equivalent there |
| `src/services/contracts/auth.ts` | Clean | Both: invitation preview (Admin), username or email sign-in (trainer) |
| `src/services/mock/index.ts` | Clean | Both sets of services |
| `src/services/mock/store/records.ts`, `record-schemas.ts` | Clean | Admin's records, plus `user.trainer` reduced to section 5 |
| `tests/e2e/demo-auth.spec.ts` | Clean | Both |

**Trial result.** With the conflicts above resolved this way, the scratch copy type-checks, builds (with webpack; Turbopack refuses the scratch copy's linked packages) and passes all 1,063 unit tests. Of the browser tests that touch sign-in, trainers, coaching and Member Home, 153 passed, 12 were skipped and 5 failed:

| Failure | Meaning |
|---|---|
| `admin-trainer-invite.spec.ts`, desktop and mobile | **A trainer who has only set a password gets the full dashboard, as "@bharat.trains", with the demo trainer's clients.** Section 5, rows 1 to 3. Approval is bypassed |
| `trainer-portal.spec.ts` accessibility, 3 of 4 runs | The wider accessibility scan from the Admin side finds the same naming fault in the portal: controls whose accessible name omits their visible text |

**So a merge that only resolves Git's conflicts must never reach `main`.** Section 5, rows 1 to 4 belong in the same change.

## 5. Conflicts Git won't show

| # | Conflict | Resolution |
|---|---|---|
| 1 | Two trainer records: Admin's `coaching.coaches`; the portal's `user.trainer` status, username, shift hours, clients, packages and shifts | `data.coaching` is the only source. Delete the portal's copies; don't synchronise them |
| 2 | **Any trainer without portal data gets the demo trainer's clients.** `services/trainer.ts` falls back to `seededTrainer` | Create empty portal data when an invitation is accepted. Seed the demo trainer only. Demonstrated in the trial merge. Must be fixed before any invited trainer can open the portal |
| 3 | Different states: Admin has six; the portal has four plus `session.onboarding` | Admin's six. Set-up means `setup_incomplete` |
| 4 | `finishSetup` sends the username straight to approval | Split it: saving the username keeps `setup_incomplete`; submitting the profile sets `pending_approval` |
| 5 | Two username schemas and two reserved-word lists | One schema in `contracts/coaching.ts` with both lists joined |
| 6 | Username sign-in looks in `user.trainer.profile` | Look in `coaching.coaches` |
| 7 | Package catalogue: Admin has free-text categories and 15–180 minutes; the portal has 8 fixed categories and 60 minutes | Admin's record. The portal uses its icon where the name matches and the package's own minutes |
| 8 | Completed sessions don't reduce Admin's balance | The portal writes one −1 credit per booking to `coaching.credits`, using the `booking` field Admin already has |
| 9 | Two shift lists: the desk scanner's and the portal's | `coaching.shifts` |
| 10 | The portal's demo accounts for pending, suspended and inactive have no Admin record | Create them in `coaching` |
| 11 | `templateInput` is exported by both `contracts/admin-library.ts` and `contracts/trainer.ts` | Separate modules, no clash. Rename only if one file ever needs both |

## 6. Required changes

**Trainer side**

1. `mock/services/trainer.ts`, `contracts/trainer.ts`, `fixtures/trainer.ts`: section 5, rows 1, 2, 3 and 6 to 10.
2. `_components/Setup.tsx`: remove the password step, prefill the owner's suggested username, two steps.
3. `TrainerShell.tsx`, `AccountState.tsx`: read `Coach.status`.
4. `mock/services/auth.ts`, `fixtures/demo-password.ts`: remove `firstTrainerVisit`; trainer resets link to `/trainer/reset`.
5. Booking-request links on `/trainer/schedule` and `/trainer/bookings` ("Request from …: details", `Schedule.tsx` line 155): the accessible name must contain the visible text. Remove the `aria-label` or start it with that text.
6. New `/trainer/invite` page, outside the signed-in shell, on the existing `inspectInvite` and `acceptInvite`.

**Admin side**

1. `mock/services/coaching.ts`: split `finishSetup` (section 5, row 4) and change the link in `send()`.
2. Trainer page: show the portal-written profile, PT hours, time off and bookings where it now says "Not connected yet". That is new Admin work against frames 346:1452, 348:941 and 348:1447, after the merge.

### Moving the invitation to `/trainer/invite`

1. Add the page. Reuse the portal's `PasswordForm` and `StateCard` (invitation plan §7). Keep no referrer, no indexing, and removal of the token from the address bar.
2. In `coaching.ts`, change `"/admin/trainer-invite?token="` to `"/trainer/invite?token="`.
3. Replace `admin/trainer-invite/page.tsx` with a server redirect that keeps `?token`. Links already sent keep working, because the token is checked against the outbox and not the address. Delete the redirect in a later release.
4. Delete `TrainerInvite.tsx` and move `tests/e2e/admin-trainer-invite.spec.ts` to the new address, with one test for the old address.
5. Authentication doesn't change: accepting already signs the trainer in and leads to `/trainer`.

## 7. Order of work

Each step needs the owner's word where marked.

1. **Owner approves** committing the Admin work on `main`. Run the Admin checks first.
2. **Owner approves** committing the Trainer work on `trainer`. From here Git holds both, which is safer than the uncommitted patch-and-reapply in the invitation plan §11, step 3. That step reverts tracked files and isn't needed.
3. **Owner approves** merging `main` into `trainer`, in the trainer worktree. `main` stays as it is. Resolve section 4 as listed.
4. Authentication and states (section 5, rows 3 to 6), then the shared records (rows 1, 2, 7 to 10).
5. Invitation page and route move.
6. Admin's trainer pages read the portal's data.
7. Complete checks (section 8).
8. **Owner approves** bringing the result to `main` and pushing.

Stop and report if a step needs a product decision, or if a resolution differs from section 4.

## 8. Tests

- Everything both sides have now, in one run: types, lint, build, all unit tests, all browser tests.
- New unit tests: an invited trainer starts with no clients; approval refused before the profile; username sign-in for an invited trainer; one credit per booking; portal clients, packages and shifts equal `coaching`; suspended and inactive get nothing from the trainer service.
- New browser test: owner adds → link → password → username → profile → pending, no dashboard → approve → dashboard; then assign a client and sell a package in Admin and see both in the portal; suspend and see it blocked.
- The old invitation address still works.

## 9. Going back

- Before step 3, nothing is lost by stopping: each side is a commit on its own branch.
- During step 3, `git merge --abort` returns `trainer` to its commit.
- After step 3, `main` is still untouched until step 8.
- If a worktree is damaged before the commits, the snapshot holds each one's patch, tracked files and new files, and the base is `f9eb20d`.
- Demo data saved in a browser by the current portal must be reset once.

## 10. Owner decisions still open

| Topic | Blocks the merge? |
|---|---|
| Must the owner approve availability changes (inventory TI-08, TR-9)? | No. It decides whether Admin needs an approval queue |
| Inventory TI-03, TI-04, TI-06, TI-07, TI-09 | No, confirmations only |
| Phone in "Add trainer": in Figma, excluded by the invitation plan §12 | No |
| How two buddies share a package's sessions (frame 351:1683) | No, but it decides how Buddy sessions are charged |
| Joining member bookings and the portal (invitation plan §12) | No, separate work |

## 11. What the merge did

### Git conflicts

| File | Resolution |
|---|---|
| `trainer/_components/TrainerHome.tsx` | Stays deleted. `Home`, `Setup` and `AccountState` replace it |
| `features/auth/components/SessionGate.tsx` (3 places) | Both sides kept: the portal's `holdExpired`, Admin's `status`, idle timer and sign-out. The redirect waits for all of them |
| `mock/services/auth.ts` (2 places) | Admin's saved-credential check. The portal's temporary trainer password is gone (INV-1) |
| `tests/unit/contracts/boundary.test.ts` | Both file names listed |

### Approval and isolation

The fault: the trainer service gave the demo trainer's record, already "active" and with 14 clients, to any trainer who had none. An invited trainer who had only set a password got the full dashboard.

Now `mock/services/trainer-access.ts` decides, on every read and every action:

| Rule | How |
|---|---|
| The owner's record is the only source of approval | `coaching.coaches[].status`. The trainer's own saved data has no status, username, shift hours or assignments any more |
| No record, or still invited: refused | `FORBIDDEN`. If the whole coaching record is missing, only the demo trainer counts as approved; anyone else is "pending" |
| Set-up incomplete | Username, then profile. Nothing else is returned or accepted |
| Pending approval | Own profile only |
| Suspended, inactive | The account's state and own profile. Every action refused, also in a session that was already open |
| Active | Only members the owner assigned (`coaching.links` without an end date), their paid packages, and notes, logs, bookings and recommendations about them. Another trainer's ids answer `NOT_FOUND` |
| Demo portfolio | Tied to the demo trainer's account id |

The shell repeats this: no portal page mounts before the service has answered "active" (a pending trainer can open only Edit profile and Preview). The shell is for people; the service is the boundary.

**This is a simulation.** The data is in the browser's `localStorage`, where anyone can edit it, so nothing here protects real data. In Phase 1B the server must enforce every row above: row-level security on assignment and account state, checked on each request, with status and role read from the database and never from the client.

### Section 5, row by row

| Rows | Result |
|---|---|
| 1, 2, 3, 4, 5, 6, 9, 10 | Done |
| 7 Package catalogue | The portal lists the owner's active packages for that trainer; category words map to the portal's icons, otherwise "Custom Package". Sessions stay 60 minutes in the portal, whatever the package says |
| 8 Completed sessions reduce Admin's balance | **Not done.** No screen can create a booking for a package sold at the desk, so there is nothing to charge yet. It comes with member bookings |

The invitation page is `/trainer/invite`. `/admin/trainer-invite` redirects there with its token (`next.config.ts`); the page then removes the token from the address bar.

### Found while testing

- The Clients page crashed for a trainer whose member had no package yet. Fixed: the card says "No package yet".
- Booking-request links had names that omitted their visible text (3 accessibility failures in the trial merge). Fixed.

### Checks

| Check on the merged code | Result |
|---|---|
| Types, lint, production build | Pass |
| Unit tests | 1,072 passed (62 files) |
| Browser tests, desktop and mobile | **415 passed, 15 skipped, 0 failed**. The skips are desktop-only or phone-only cases on the other device |
| New screens at 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px | Invitation, broken link, username, profile: no sideways scrolling |
| Member App and website code | Identical to branch `admin` |

Negative tests are in `tests/unit/services/trainer-access.test.ts` (10 tests, including 23 actions on other trainers' ids, all refused with nothing changed) and in `tests/e2e/admin-trainer-invite.spec.ts` and `trainer-portal.spec.ts`, which type protected addresses into the browser in every closed state.

Browser tests can time out when the machine is busy. With 5 workers two earlier complete runs failed 2 tests and 1 test; the failing pages were still loading or a click had stalled for 19 s, and none showed protected data. The first two checks now wait up to 60 s, like the size sweeps. The third passed 10 of 10 alone and was not changed. The clean run used 3 workers.

### Limits that remain

- The demo trainer sees Figma's 14 invented clients as well as the 5 members Admin assigns to them. Admin shows only the 5. The 14 are the one exception to "assigned clients only".
- Gym members have no usernames, goals or shared logs in the data, so the portal shows the member code and "Not shared".
- Time off, corrections, photos and availability still can’t be decided in Admin (TI-08, TI-10). Since 2026-12-23 the owner can read them, and the trainer’s profile before approving.
- A Buddy package whose two members have different trainers shows as a single package to each.
- Demo data saved by an earlier version of the portal is reset on the next visit.
- After one more release, the old invitation address can go.
