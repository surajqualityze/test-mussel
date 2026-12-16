# Owner Dashboard: member registration and account management (Milestone 2): design

Status: **revised with the owner's decisions** (2026-12-17; approach A, Q-1…Q-8 answered, logged as C-91…C-97). **Awaiting owner approval of this revision.** No Figma frame or application code changes until it is approved.
Scope: **Owner Dashboard Members and Memberships modules only.** Member App (Milestone 1, completed), Trainer Portal and every other dashboard module are out of scope. Builds on C-86…C-90 and the [Milestone 1 design](2026-12-16-member-first-login-design.md).

## 1. Intent

Milestone 1 designed the member's side: a staff-made account, a temporary password, first sign-in, a locked name and email, a read-only membership. Milestone 2 designs the staff side that makes it true: the owner or receptionist creates the account with a temporary password and hands it over once; staff manage the account later (edit, reset the password, and for the owner deactivate); the membership is assigned and changed separately, by the owner or, within the approved limits, the receptionist.

**Goals**
- Create a member account at the desk in under a minute with only name, email and a temporary password, without assigning a membership.
- A temporary password is visible exactly once, on the credentials screen, and expires after 7 days if unused.
- Every membership change is one clear action that previews its effect on dates (and, for a plan change, on price) before confirming, and leaves an auditable record.
- Receptionist and owner use the same screens; owner-only actions are absent (not disabled) for the receptionist.

**Non-goals**
- Trainer registration changes (C-96: existing invite flow stays; separate future milestone).
- The actual membership transfer (C-95: done in person; later workflow).
- Online payments (C-30). Money adjustments use the existing Payments module.
- Dark-theme admin frames (C-91: after the light frames are approved).
- Member App changes (Milestone 1 stays as completed; the membership screen stays read-only, C-89).

**Anti-goals** (failure even if it works)
- A plaintext or masked-but-recoverable temporary password anywhere after the credentials screen: lists, member detail, Security tab, audit history, exports, emails, notifications, toasts.
- A receptionist reaching an owner-only action by any path.
- Account deactivation and membership cancellation looking like the same thing.
- A redesigned sidebar, shell or unrelated module.

## 2. Constraints (confirmed)

- Brand **MuscleHub** (C-79).
- Admin visual language "Minimal Navy & Frosted White" (ADMIN-DASHBOARD §6), **Geist / Geist Mono**, admin tokens and components (`admin/*`, component sets 239:10258 light, 271:33277 dark).
- The approved sidebar (Figma 241:10955) and the 15 module sections of GYM ADMIN DASHBOARD (16:63) are unchanged.
- Membership rules MS-1…MS-13 (MEMBERSHIPS §5) are unchanged; this design adds one adjustment type (`plan_change`).
- Password rules (AUTHENTICATION §8): 10–72 characters, not in known breaches.
- **Account and membership are independent** (C-93): an account can exist with no membership; a membership never creates, deactivates or reactivates an account.

## 3. Approach (approved: A)

Extend the existing Members (section 30:3085) and Memberships (30:3088) frames: update Add member, Edit member, the creation confirmation and the member detail; add a **Security** tab, the missing membership overlays and a **Requests** view. No new sidebar item. Rejected: B, a separate Registration module (breaks the sidebar rule, duplicates Members); C, one account + membership + payment wizard (makes the account depend on a membership).

## 4. Permission matrix (C-92)

✓ allowed · — not shown to that role · "limits" = within the plan's approved limits.

### Accounts

| Action | Owner | Receptionist | Trainer | Member |
| --- | --- | --- | --- | --- |
| Create member account (name, email, temporary password) | ✓ | ✓ | — | — (no self-registration) |
| View member list and detail | ✓ | ✓ | Assigned clients only (unchanged) | Own profile |
| Edit full name and email | ✓ | ✓ | — | — (locked, C-88) |
| Edit other details (phone, DOB, gender, address, emergency contact, photo) | ✓ | ✓ | — | Own, per C-88 |
| Reset password (new temporary password) | ✓ | ✓ **(new)** | — | Self-service email reset (unchanged) |
| Deactivate / reactivate account | ✓ | — | — | — |
| Anonymise, export | ✓ | — | — | — |
| Create trainer accounts | ✓ (existing invite, unchanged) | — | — | — |

### Memberships

| Action | Owner | Receptionist | Trainer | Member |
| --- | --- | --- | --- | --- |
| Assign (sell) a membership, renew | ✓ | ✓ | — | — |
| Start date up to 7 days back or 90 days ahead | ✓ | ✓ | — | — |
| Backdate start more than 7 days | ✓ | — | — | — |
| Preset discount | ✓ | ✓ | — | — |
| Custom discount | ✓ | — | — | — |
| Pause (freeze) and resume | ✓ | ✓ limits | — | Request only (C-89) |
| Pause beyond plan limits | ✓ | — | — | — |
| Extend | ✓ | — | — | — |
| Change plan | ✓ | — | — | — |
| Cancel membership | ✓ | — | — | — |
| Approve / decline pause request | ✓ | ✓ limits | — | — |
| Approve / decline transfer request | ✓ | ✓ | — | Request only |
| View membership history | ✓ | ✓ | Status only | Own, read-only |

Receptionist rights are exactly the approved ones (AUTHORIZATION §2); the only addition is **reset password** (Q-4). In every screen the receptionist variant omits Extend, Change plan, Cancel, Deactivate, custom discount and over-limit options.

## 5. Temporary password lifecycle (C-94)

| State | How it starts | Member sign-in | Staff see (Security tab, list pill) |
| --- | --- | --- | --- |
| **Issued** | Account created (J-A) or password reset (J-B) | Temporary password opens only the Set new password screen (Milestone 1, 22:485) | "Awaiting first sign-in · expires in N days" |
| **Expired** | 7 days after issue with no permanent password set | Refused with the same generic error as any wrong password ("Email or password is incorrect", AUTHENTICATION §5; no account hint) | "Temporary password expired" + **Issue new credentials** |
| **Replaced** | Member saves a permanent password | Normal sign-in with the member's own password | "Active · password set by member on 9 Dec 2026" |
| **Revoked** | Staff reset issues a new one | Old temporary password refused; other sessions signed out | Same as Issued, new 7-day clock |

Rules:
- Staff press **Generate** (12 characters, letters and digits without look-alikes such as 0/O, 1/l/I) or type one (10–72 characters, breach check, strength meter).
- The temporary password is only a key to the Set new password screen. It stays valid within its 7 days until the member saves a permanent one, so a member who drops out half-way can try again. *(Builder's call; the owner's rule "after first use the member must set a permanent password" holds because nothing else is reachable with it.)*
- Shown in full **only** on the credentials screen: name, member code, sign-in email, password in Geist Mono, expiry date ("Expires Tue 15 Dec 2026 if unused"), **Copy credentials**, **Copy password**, the warning "You won't see this password again. Give it to the member now.", and the checkbox "I've given these details to the member" that enables **Done**. Clicking outside does not close it.
- Never shown again: not in the member list, detail, Security tab, audit history (entry reads "Temporary password issued by Priya (Receptionist)"), exports, emails, notifications or toasts. Credentials are handed over in person; no email carries them.
- The 7-day expiry applies to the member app's expired-password case through the existing generic sign-in error, so **no new Member App screen** is needed.

## 6. Journeys

**J-A Create account (owner, receptionist).** Members → **Add member** → Full name*, Email*, Temporary password* (Generate or type), optional details collapsed → **Create account** → credentials screen → **Done** (to the new member, membership "None") or **Assign membership** (opens Sell). The account is complete without a membership.

**J-B Reset password / issue new credentials (owner, receptionist).** Member → **Security** → **Reset password** (or **Issue new credentials** when expired) → confirm: Generate or type, note "Sara's current password stops working and she is signed out everywhere" → credentials screen → audit entry without the password.

**J-C Edit account (owner, receptionist).** **Edit** drawer → name and email editable; email unique (`DUPLICATE_EMAIL`), note "Changing the email changes how Sara signs in" → Save → toast → audit entry with previous and new value.

**J-D Deactivate / reactivate account (owner).** Security → **Deactivate account** (reason required) → member sees "Account inactive" (22:596) at sign-in and is refused at the scanner. **Membership dates are untouched.** Reactivate → confirm → access returns.

**J-E Assign membership (owner, receptionist).** Member → **Assign membership** (Sell 253:17261) → plan → start date → expiry shown, calculated → price, preset discount (custom: owner) → optional first payment → Confirm.

**J-F Pause and resume (owner; receptionist within limits).** **Pause** (Freeze 255:16913) → dates, allowance, reason → new expiry. **Resume** on a paused membership → last paused day (default yesterday) → days returned → new expiry, reason.

**J-G Extend (owner).** Days 1–365 + reason → previous and new expiry → Confirm.

**J-H Change plan (owner).** See §8.

**J-I Cancel membership (owner).** Reason + type the member code → membership ends now; account stays active; refunds only through Payments.

**J-J Requests (owner, receptionist).** Memberships → **Requests** → request drawer. Pause: **Approve** opens Pause pre-filled with the requested dates (within the approver's limits) or **Decline** with a reason. Transfer: **Approve** or **Decline** with a note; approval only records the decision and tells the member to come to reception; no membership changes (C-95).

## 7. Membership operations

Expiry is always calculated (C-97): `end = MS-1(start, plan duration)`, inclusive (MS-2); the effective end moves only through adjustments (MS-3). Exceptions use owner-only **Extend** or the **Custom** plan.

| Operation | Who | Inputs | Effect on dates | Blocked when |
| --- | --- | --- | --- | --- |
| Assign | Owner, Receptionist | Plan, start date, discount, optional payment | New membership `start → MS-1 end`; Upcoming if start > today | Overlap with a non-cancelled membership (`MEMBERSHIP_OVERLAP` → "Renew instead"); price not set |
| Renew | Owner, Receptionist | Plan | Starts the day after the latest effective end (MS-5) | — |
| Pause | Owner; Receptionist within limits | From, to (or days), reason | Effective end + paused days; queued renewals shift (MS-8) | Outside term, overlap, over limit (owner may override with reason) |
| Resume | Owner; Receptionist | Last paused day, reason | Unused days returned; effective end moves back; successors shift back | Not paused |
| Extend | Owner | Days 1–365, reason | Effective end + days; successors shift | — |
| Change plan | Owner | Change date, new plan, discount, reason | Current ends on the change date; new plan starts the next day (§8) | See §8 |
| Cancel | Owner | Reason, member code | Status cancelled from now; history kept; outstanding treated as 0 (MS-13) | — |

## 8. Change plan: calculation and confirmation (C-97)

**Inputs:** current membership (plan, price paid, start, effective end, status), **end current plan on** (date D, default today), **new plan**, discount (preset or custom), reason (required, 5–200 characters).

**Calculation**
- D must be within the current term: `start ≤ D ≤ effective end`. D before today counts as a backdate (owner has the permission).
- **Remaining validity given up** = `effective end − D` days (shown, e.g. "68 days of Pro · Quarterly").
- **New start** = D + 1. **New expiry** = MS-1(new start, new plan duration).
- **Price difference (for reference)** = new plan price after discount − current plan price paid. Shown as "+₹3,200" or "−₹1,000" with the line "No automatic proration. Record any payment or refund in Payments."
- The current membership's outstanding balance is shown unchanged.

**Blocked (with the message shown):**
- A queued renewal exists → "Sara has a renewal starting 15 Feb 2027. Cancel it first, then change the plan." *(Builder's call: avoids shifting a renewal of the old plan onto the new one.)*
- A pause overlaps a day after D → "End the pause first."
- Current membership is cancelled or expired → use Assign instead.

**Confirmation modal** (owner only) shows, top to bottom:
1. **Current plan:** Pro · Quarterly · 14 Nov 2026 – 14 Feb 2027 · ₹3,800 paid.
2. **Remaining validity:** 68 days, ending on the change date.
3. **New plan:** Elite · Quarterly · ₹5,400 (discount, if any).
4. **New dates:** starts Wed 9 Dec 2026, expires Mon 8 Mar 2027.
5. **Price difference:** +₹1,600 (reference only).
6. Reason, then **Change plan** (navy primary) and Cancel.

**Result:** the current membership gets a `plan_change` adjustment (previous effective end → D) and the new membership is created through the sell function with `changed_from_id` linking the two; payment status of the new membership is independent (MS-9). The member app shows the new plan (Active or Upcoming).

## 9. Audit history (C-93, C-97)

Every membership adjustment and account action is written to the membership history (member page → Membership tab) and to the existing audit log, append-only.

| Field | Content |
| --- | --- |
| Action | Assign, Renew, Pause, Resume, Extend, Change plan, Cancel, Request approved/declined; account: Created, Temporary password issued, Name changed, Email changed, Details changed, Deactivated, Reactivated |
| Previous value | e.g. effective end 14 Feb 2027; plan Pro · Quarterly; email sara@old.example |
| New value | e.g. effective end 21 Feb 2027; plan Elite · Quarterly; email sara@example.com |
| Actor | Name and role (Priya · Receptionist) |
| Timestamp | Date and time, gym time zone |
| Reason | Required for every membership adjustment (pause, resume, extend, change plan, cancel, over-limit override, custom discount, backdate) and for account deactivation; optional for account edits |

Password events record only that a temporary password was issued, by whom and when; never the value. Schema note for Phase 1B (no code now): `membership_adjustments` gains `previous_value`, `new_value` and the `plan_change` kind; account events go to `audit_logs` with the same fields.

**Membership history UI** (246:13467): table rows per membership with nested adjustment rows showing action, previous → new, actor, time and reason; filter by action.

## 10. Account deactivation vs membership cancellation

| | Deactivate account | Cancel membership |
| --- | --- | --- |
| Who | Owner | Owner |
| Where | Security tab | Membership tab |
| What stops | Sign-in and gym check-in | This membership's validity |
| Membership dates | Unchanged | Ends now |
| Reversible | Yes, **Reactivate** | No; assign a new membership |
| Member sees | "Account inactive" at sign-in (22:596) | Membership "Expired" / "No membership" state (Milestone 1) |
| Confirmation | Reason required | Reason + type the member code; red destructive button |
| Wording | Always "account" | Always "membership" |

## 11. Screens (Figma section 16:63)

| # | Screen | Figma | Change |
| --- | --- | --- | --- |
| 1 | Members directory (owner, receptionist) | 245:11990, 267:25764 | Account pills and filter chips: Awaiting first sign-in, Temporary password expired, Deactivated |
| 2 | Add member | 247:14980 | Full name*, Email* ("Used to sign in. Must be unique."), Phone (optional); **App access** block: Temporary password* with Generate, show/hide, rules, "Expires 7 days after issue"; other details collapsed under "More details (optional)"; button **Create account**; "When you create" box updated |
| 3 | Add member · errors | 247:15319 | Required fields, `DUPLICATE_EMAIL` (blocking, link to the existing member), weak or breached password; duplicate phone stays a warning |
| 4 | Credentials (one-time) | replaces 247:15729 | Per §5; Done and Assign membership |
| 5 | Member detail header | 246:13053 (header only) | Account pill beside the membership pill |
| 6 | **Security tab** (new) | new | Account status, member since, last sign-in, password state (§5), Reset password / Issue new credentials; owner: Deactivate / Reactivate account |
| 7 | Reset password confirm (new) | new modal | Generate or type; sign-out warning → #4 |
| 8 | Edit member drawer | 247:15651 | Name and email editable for staff, email-change note, uniqueness error |
| 9 | Deactivate account | 247:15699 | Wording "account"; plus new **Reactivate account** modal |
| 10 | Deactivated member | 247:14717 | Unchanged |
| 11 | Assign membership (Sell) | 253:17261 | Title "Assign membership"; start-date hint "Up to 7 days back or 90 days ahead" (frame says 30, contradicts MS-12) |
| 12 | Membership tab + history | 246:13467 | Audit columns per §9; receptionist variant without Extend, Change plan, Cancel |
| 13 | Pause | 255:16913 | Unchanged |
| 14 | **Resume** | new modal | Last paused day, days returned, new expiry, reason |
| 15 | **Extend** (owner) | new modal | Days, reason, previous → new expiry |
| 16 | **Change plan** (owner) | new modal | §8, plus its blocked state |
| 17 | **Cancel membership** (owner) | new modal | Reason, type member code, destructive |
| 18 | **Requests** view + drawer | new frame + drawer | Pause and transfer requests, Approve / Decline |

## 12. Responsive requirements (C-83, light theme only)

Admin breakpoints from board §8: **1440** floating 264 px sidebar + 12-column content; **768** 72 px icon rail, drawers 440 px inside the viewport; **390** top bar with off-canvas menu, lists instead of tables, full-width primary action, drawers and modals become bottom sheets (max height viewport − 48).

| Screens | 1440 | 768 | 390 | Why |
| --- | --- | --- | --- | --- |
| #1 directory, #2 add member, #3 errors, #4 credentials | ✓ | ✓ | ✓ | Front-desk flow; reception tablet is first-class |
| #6 Security tab, #7 reset, #8 edit drawer | ✓ | ✓ | ✓ | Done at the desk by either role |
| #11 assign, #12 membership tab, #13 pause, #14 resume, #18 requests | ✓ | ✓ | ✓ | Shared by owner and receptionist |
| #9 deactivate/reactivate, #15 extend, #16 change plan, #17 cancel | ✓ | — | ✓ | Owner-only; owner works on desktop or phone |

Checks per frame (C-83): no horizontal scroll; the credentials password stays on one line or wraps without breaking the copy action; type-to-confirm and reason fields fit above the on-screen keyboard at 390; touch targets ≥ 44 px at 768 and 390; sticky summary in Assign and Change plan becomes a bottom bar at 390. The wider C-83 sizes (360–1920) are checked in the coded build, not in Figma. Dark variants follow after the light frames are approved (C-91).

Prototype: Add member → credentials → member detail; Security → reset → credentials; Membership tab actions open their overlays; Requests → drawer → Pause overlay. A role variable switches owner and receptionist views.

## 13. Reusable components

Admin sets 239:10258 / 271:33277: Text field, Form field, Select, Date field, Button (primary navy, secondary, ghost, destructive), Badge / status pill, Table and Person cell, Filter chip, Tab, Drawer (440 px), Modal, Confirmation dialog (type-to-confirm), Toast. New, built once: **Credentials card** (create and reset), **Password field with Generate** (admin, Geist), **Account status pill** (Badge variant), **Change summary** (previous → new rows used by Extend, Resume, Change plan and history).

## 14. Decision changes (logged as C-91…C-97 on 2026-12-17)

| ID | Decision |
| --- | --- |
| C-91 | Milestone 2 scope and approach A; light theme first, dark later |
| C-92 | Permission matrix §4: receptionist rights unchanged except new `members.reset_password`; staff edit name and email |
| C-93 | Account and membership independent; account deactivation ≠ membership cancellation; adjustments audited with previous value, new value, actor, timestamp, reason |
| C-94 | Temporary password lifecycle §5, 7-day expiry |
| C-95 | Pause requests approved through Pause within limits; transfer requests approve/decline only, transfer in person later |
| C-96 | Trainer registration unchanged (invite); separate future milestone |
| C-97 | Expiry calculated (MS-1) with Extend / Custom plan for exceptions; Change plan per §8, `plan_change` adjustment, no proration |

Spec documents (AUTHORIZATION-AND-PERMISSIONS, MEMBER-MANAGEMENT, MEMBERSHIPS, AUTHENTICATION, DATABASE-SCHEMA) are updated to match when Milestone 2 is built, in the same change as the frames.

## 15. Left to the builder (Figma)

Exact copy within the existing type scale; field order inside "More details"; table column widths; icon choices from the admin icon set; the two calls marked *Builder's call* above (temporary password reusable within its 7 days until replaced; change plan blocked by a queued renewal).

## 16. Out of scope

Application code, Supabase, Trainer Portal, Member App screens, other admin modules (Overview, Scanner, Attendance, Leads, Payments, Expenses, Reports, Content, System), sidebar and shell, dark-theme frames, the transfer workflow.
