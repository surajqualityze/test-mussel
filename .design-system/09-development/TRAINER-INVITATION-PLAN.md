# Trainer invitation and shared records: integration plan

Status: **decisions approved by the owner, 2026-12-23. Not implemented: waiting for Codex to commit the Admin work on `main`.** Branch `trainer`, base `f9eb20d`. The Admin side below was read from uncommitted work that day; section 11 re-checks it first.

## 1. Approved decisions

These are the owner's TI-01 to TI-05 of 2026-12-23. The [inventory](TRAINER-IMPLEMENTATION-INVENTORY.md) used TI-02 to TI-10 for other points, so this plan calls them INV. C-numbers come at integration.

| Id | Owner's id | Decision |
|---|---|---|
| INV-1 | TI-01 | First access is an Admin-generated link: unique, single-use, valid for **24 hours**. No temporary password. Replaces A-18's 7 days for trainers only |
| INV-2 | TI-02 | **Owner approval is mandatory** before the dashboard |
| INV-3 | TI-03 | The owner suggests the username. The trainer confirms it or changes it **once** during set-up. Usernames are unique |
| INV-4 | TI-04 | The owner can correct the email **until the invitation is accepted**. That stops the old link and sends a new one. Afterwards only a separate, verified email change may do it |
| INV-5 | TI-05 | Reuse approved components and patterns for the invitation page, its errors, resend and revoke |
| INV-6 | Mandatory | One set of account states everywhere (section 3) |
| INV-7 | Mandatory | **One trainer identity and one set of records.** Clients, packages and other data assigned in Admin appear in the portal; no competing records (section 4) |

Members keep the temporary password (C-86, C-94, C-99). Receptionist invitations keep 7 days.

## 2. The journey

| # | Step | Where | State afterwards |
|---|---|---|---|
| 1 | Owner adds the trainer; the link is sent | `/admin/trainers` | `invited` |
| 2 | Trainer opens the link; it is checked, not used | `/trainer/invite?token=…` | `invited` |
| 3 | Trainer sets a password; the link is used and the trainer is signed in | Same page | `setup_incomplete` |
| 4 | Trainer confirms or changes the suggested username | `/trainer`, "Step 1 of 2" | `setup_incomplete` |
| 5 | Trainer completes the profile | `/trainer`, "Step 2 of 2" | `pending_approval` |
| 6 | Trainer sees "Pending approval" and may edit or preview the profile | `/trainer` | `pending_approval` |
| 7 | Owner approves | `/admin/trainers` | `active` |
| 8 | Full dashboard, without signing in again | `/trainer` | `active` |

A trainer who leaves during set-up signs in with email and password and returns to the same step.

## 3. Account states

One field, `Coach.status`, is the only source. Admin, sign-in, portal, scanner and package sales all read it.

| State | Set by | Trainer sees | Can do |
|---|---|---|---|
| `invited` | Owner adds the trainer | Invitation page only; no account exists | Accept the link |
| `setup_incomplete` (**new**) | Accepting the link | Set-up | Username, then profile |
| `pending_approval` | Finishing the profile | "Pending approval" (311:38696) | Edit and preview the profile |
| `active` | Owner approves, or lifts a suspension | Dashboard | Everything |
| `suspended` | Owner, with a reason | "Account suspended" (311:38748) | Sign out, contact the gym |
| `inactive` | Owner, with a reason, once clients are reassigned | "Account inactive" (311:38800) | Sign out |

Allowed changes: `invited` → `setup_incomplete` → `pending_approval` → `active` ⇄ `suspended`; any state from `setup_incomplete` on → `inactive`; `inactive` → `active` by the owner, as Figma's inactive screen promises (Admin blocks this today). Nothing else, so an unfinished set-up can't be approved.

- The service enforces the state, not only the screens: until `active` it returns no clients, packages or bookings and refuses their actions.
- The trainer's `staff` row stays active from acceptance on, so blocked trainers can sign in and see why. The trainer role has no Admin permissions.
- `Session.onboarding` stays for members only; set-up is `setup_incomplete`.

## 4. One trainer, one set of records

`Coach.id` is the user id: one identity from invitation to history. What the gym controls lives in `data.coaching`; `user.trainer` keeps only what the trainer writes and Admin has no record of. The portal's copies are removed, not synchronised.

| Data | Single source | Removed from `user.trainer` | Portal shows |
|---|---|---|---|
| Name, email | `users`; `coaches` only until acceptance | None | Unchanged |
| Username, status, capacity, shift hours, offers PT | `coaching.coaches` | `status`, `profile.username`, `shiftHours` | Read from the source |
| Clients | `coaching.links` with no end date | `clients` | Name, code, phone, plan and last visit from the member's own records |
| Package catalogue | `coaching.offers` | Fixture `packOffers` | Active offers naming this trainer |
| Sold packages | `coaching.requests`, **paid only** | `packs` | Both people for Buddy; start, expiry, original terms |
| Session balance | `coaching.credits` | Counting from bookings | The sum of the package's credits |
| Shift attendance | `coaching.shifts` | `shifts` | The scanner's records, and the same list for the portal's demo scan |
| Photo, bio, languages, certifications, weekly hours, time off, corrections, templates, recommendations, notes, bookings, logs, settings | `user.trainer` | None | Unchanged; Admin reads it when it needs it |

Rules that follow:
- Ending an assignment removes the client at once (TR-1). History stays.
- A completed session, a late cancellation and a no-show each write **one** credit of −1 in the same write as the booking. `credits` gains an optional booking id, so a session can never be charged twice (C-71).
- Trainers see no payment, method or reference (C-72).

Differences to settle in the code:

| Difference | Resolution |
|---|---|
| Admin's package category is free text; the portal has 8 fixed ones | Show Admin's text; use the portal's colour and icon when the name matches, else "custom" |
| Admin's packages last 15–180 minutes; the portal assumes 60 | Bookings, free slots and clash checks use the package's own minutes |
| The portal shows a client's `@username`; members have none stored | Show the member code until they do |
| Goal, shared logs and current plan | Read the member's own setting or record; where none exists, say "Not shared" or leave it out. Never invent it |
| The demo trainer's clients exist only in the portal | Rebuild that portfolio in `coaching` from the gym's existing demo members. **Some names will differ from Figma**; the layouts don't change. Adding Figma's people as gym members instead would change Admin's totals and tests |
| A trainer without a record gets the demo trainer's data | Seed the demo trainer only |

## 5. Invitation

`Coach` gains `invite: { id, sentAt, expiresAt } | null`: the one current invitation. The outbox entry with that id is the email.

| Action | Effect, in one write |
|---|---|
| Add trainer | New `Coach`, new `invite` |
| Resend, or correct the email | New `invite`; every earlier link stops |
| Revoke | `invite` becomes null; the trainer stays `invited` and can be sent a new one |
| Accept | Checks again, then creates the account and clears `invite` |

| Link | Condition | Message |
|---|---|---|
| Valid | Entry is the current invitation, state `invited`, before `expiresAt` | Password form |
| Used | Already accepted with this link | Already used; sign in |
| Replaced | A newer invitation exists | Use the link in the latest email |
| Revoked | Trainer still `invited`, no current invitation | No longer valid; contact the gym owner |
| Expired | 24 hours or more after sending | Ask the gym owner for a new link |
| Unknown | No such token | Link incomplete or wrong |

One function in a new `src/services/mock/rules/invites.ts` decides this for the page, accepting, Admin and the dev outbox.

**Security**
- 24 random bytes per token (144 bits). The link holds only the token.
- Opening a link never uses it, so an email scanner can't.
- Accepting re-checks inside the write: of two tabs, the second gets "Used".
- Name and email come back only for a valid link.
- The page sends no referrer, isn't indexed and removes the token from the address bar.
- Tokens and passwords never reach audit events, Admin screens, exports or errors. Only the demo outbox holds the link, because it stands in for the email.
- Passwords: 10–72 characters, not common, not the email or username; only a hash is saved.
- The demo is browser emulation and protects nothing (C-37).

**Username:** lowercase, 3–30 characters, starts with a letter, reserved words blocked, compared across all trainers (invited ones too) and members once they have usernames. One shared schema replaces the two in use now. After the trainer confirms, only the owner can change it (TR-8).

**Email after acceptance:** the field stays locked in Admin with an explanation. The verified email change (AU-6) doesn't exist yet and is a separate piece of work.

## 6. Shared authentication contract

`src/services/contracts/auth.ts`:

```ts
export type InvitePreview =
  | { status: "valid"; fullName: string; email: string; gym: string; expiresAt: IsoInstant }
  | { status: "expired" | "used" | "revoked" | "replaced" | "invalid" };

interface AuthService {
  /** Checks a trainer's link without using it. */
  inspectInvite(input: { token: string }): Promise<InvitePreview>;
  /** Same signature. Also accepts trainer links, then signs in. */
  acceptInvite(input: AcceptInviteInput): Promise<Session>;
}
```

- `CoachingService.accept` goes: one way in for every invitation.
- `INVITE_EXPIRED` keeps `alreadyAccepted` and `replacedByNewerInvite` and gains `revoked`.
- `resetPassword` replaces a saved password hash and ends other sessions. Today it doesn't, which also affects receptionists and members.

**Backend (Phase 1B).** Table `trainer_invitations`: gym, trainer, email, `token_hash`, `expires_at`, `used_at`, `revoked_at`, `replaced_by`, `created_by`. One conditional update claims a link, and is released if creating the account fails. Not Supabase's own invitation email: its expiry is [one setting shared with password resets](https://supabase.com/docs/guides/auth/auth-email-passwordless), which last 1 hour (C-54). Limit attempts per address.

## 7. Design reuse

| New | Reuses |
|---|---|
| Invitation page | "Reset password" (311:38448) and its `PasswordForm` |
| Link messages | The portal's `StateCard`, as on a reset link that doesn't work |
| Username, profile | 311:38508 to 311:38634, "Step 1 of 2"; the existing profile step |
| Admin invited row, Resend | Staff directory (263:22142) |
| Admin Revoke | The confirmation in "Suspend trainer" (349:1278) |
| Admin email correction | "Edit trainer" drawer (349:1073) |

## 8. Trainer-side changes (branch `trainer`, after the merge)

| File | Change |
|---|---|
| `trainer/invite/page.tsx`, `AcceptInvite.tsx` | **New** page, outside the signed-in shell |
| `_components/Setup.tsx` | Remove the password step; suggested username filled in; 2 steps |
| `_components/TrainerShell.tsx`, `AccountState.tsx` | Read the six states |
| `Clients`, `ClientProfile`, `Packages`, `Schedule`, `BookingDetail`, `Shift`, `Home` | Only where a field changes: category text, minutes, member code, missing goal |
| `src/lib/trainer/rules.ts`, `src/features/trainer/agenda.ts` | Session length; balance from credits |
| `contracts/trainer.ts` | Remove the `password` action and the copied fields; the view keeps its shape where it can |
| `contracts/auth.ts`, `features/auth/data.ts` | Section 6 |
| `mock/services/auth.ts` | Preview, accept, reset, username lookup in `coaching`; temporary password removed |
| `mock/services/trainer.ts` | Build the view from section 4; write credits, shifts, username and state to `coaching` |
| `mock/runtime/devtools.ts` | Correct state for trainer links |
| `fixtures/demo-password.ts`, `fixtures/trainer.ts` | Remove `firstTrainerVisit`; demo trainer and the account-state trainers created in `coaching` |

Saved demo data from the current portal must be reset once. Nothing was released, so there is no migration.

## 9. Admin-side changes (Codex, in Codex's own worktree, before its commit if possible)

| File | Change |
|---|---|
| `contracts/coaching.ts` | State `setup_incomplete`; `Coach.invite`; optional booking id on credits; `resendInvite(gym, id)` and `revokeInvite(gym, id, reason)`; remove `accept`; shared username schema |
| `mock/services/coaching.ts` | Sections 3 and 5; link to `/trainer/invite`; email change while `invited`; approve only from `pending_approval`; reactivate; leave `staff.isActive` on; `snapshot()` uses the demo trainer's real username |
| `admin/(shell)/trainers/page.tsx` | Six states; invitation state with **Resend** and **Revoke**; email editable while invited, locked with an explanation afterwards |
| `admin/trainer-invite/` | **Delete** |
| `mock/services/staff.ts` | Trainers show their own state; receptionists keep 7 days |
| Audit | Invited, resent, email corrected, revoked, accepted, submitted for approval, approved, suspended, deactivated, reactivated |

Anything Codex has not done by its commit is listed in the re-audit. Shared services can then be completed on `trainer`; changes to Admin **screens** there need the owner's word first.

## 10. Tests

| File | Covers |
|---|---|
| `runtime-auth.test.ts` | Preview uses nothing; valid just before 24 hours, expired at 24; used, replaced, revoked, unknown; two accepts at once; reset replaces the password |
| `trainer.test.ts` | Set-up; username changed once only, uniqueness; every state's access; no demo data for a new trainer; clients, packages, balance and shifts match `coaching`; one credit per session; ended assignment |
| `admin-coaching.test.ts` | Resend, revoke, email correction before and refused after acceptance; approval refused before the profile is done; owner only; no token returned |
| `admin-staff.test.ts`, `admin-scanner.test.ts` | Receptionists keep 7 days; only active trainers get a shift |
| `schemas`, `boundary`, `devtools`, store checks | New contract, fields and link states; links and purchases point at real people |
| `trainer-portal.spec.ts`, `app-shells.spec.ts` | Invitation page and each link state; accessibility; sizes; nothing left in the address bar |
| **New** `trainer-journey.spec.ts` | Owner adds → trainer accepts → username → profile → pending → owner approves → dashboard. Then: assign a client and sell a package in Admin, see both in the portal; suspend and see it blocked |

Then the full regression: types, lint, build, unit tests, and every Trainer, Admin, Member and website browser test, one at a time.

## 11. Order of work

1. **Wait** until Codex has finished and committed Admin on `main`.
2. **Re-audit** that commit against sections 3 to 9 and update this plan. Stop and report if a decision no longer fits.
3. **Integrate `main` without a commit.** `trainer` has no commits of its own, so: copy the whole worktree aside and save a patch, put the changed tracked files back to the base, fast-forward to `main`, then reapply the patch and resolve conflicts. No stash, because the stash list is shared with Codex's worktree.
4. Resolve authentication and contracts first: sign-in, accept, reset, states.
5. Move the portal to the shared records (section 4).
6. Build the invitation page and set-up.
7. Verify (section 10), compare the reused screens with Figma, and report.
8. Update DECISIONS-LOG (INV decisions, A-18), AUTHENTICATION, TRAINER-MANAGEMENT, SECURITY, DATABASE-SCHEMA, SCREEN-FIGMA-MAP and the inventories.

Nothing is committed, pushed, merged into `main` or deployed without the owner's explicit approval, and Codex's worktree is never changed.

## 12. Not included

- **Bookings between the Member App and the portal.** The Member App keeps its own demo bookings, for two fixed trainers. A newly approved trainer sees assigned clients and packages, but member booking requests won't arrive until those are joined.
- **Verified email change** after acceptance (AU-6).
- **Approval of weekly hours** (inventory TI-08), still open.
- **Phone in "Add trainer":** required in Figma, missing in Admin, not needed for the invitation.
