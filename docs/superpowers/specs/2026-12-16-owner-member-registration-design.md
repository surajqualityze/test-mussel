# Owner Dashboard: member registration and account management (Milestone 2): design

Status: **final** (2026-12-17). Approach A; decisions C-91…C-105 logged; conflicts K-1…K-3 resolved (C-100…C-102). Figma implementation (light theme, 1440/768/390) done 2026-12-17, **awaiting the owner's review**; see §18. No application code.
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

## 5. Temporary password lifecycle (C-94, C-99)

Four states, unchanged:

| State | Starts when | Member sign-in | Staff see (Security tab, list pill) |
| --- | --- | --- | --- |
| **Issued** | Account created (J-A) or new credentials issued (J-B), at the moment the server commits them | The temporary password opens only the Set new password flow (Milestone 1, 22:485, then consent and the skippable profile) | "Awaiting first sign-in · expires Tue 15 Dec 2026" |
| **Expired** | Server time passes `expires_at` with no permanent password set | Refused with the generic "Email or password is incorrect" (AUTHENTICATION §5); no hint that the account exists | "Temporary password expired" + **Issue new credentials** |
| **Replaced** | Member saves a permanent password | Member's own password | "Active · password set by member on 9 Dec 2026" |
| **Revoked** | Staff issue new credentials | Old temporary password refused immediately; all the member's sessions end | The new credentials show as Issued |

Guarantees:
1. **Server time only.** `issued_at` is the server's commit time and `expires_at = issued_at + 7 days`; both are stored server-side and checked by the server at every sign-in. The browser clock is never used. *(Phase 1A has no server: the demo emulates this on the demo clock, as AUTHENTICATION already does for reset links.)*
2. **Atomic reissue.** Issuing new credentials is one transaction: store the new hash, revoke the previous temporary password, end the member's sessions, set the new `issued_at`. The new 7-day period starts only when that transaction succeeds. If it fails, nothing changes (the previous password keeps its state and expiry), no credentials screen opens, and staff see "Couldn't issue new credentials. Nothing changed. Try again."
3. **Expired cannot authenticate.** The server rejects an expired temporary password before any session is created; it never reaches the Set new password flow.
4. **Retry within validity, password setup only.** Until it expires or is replaced, the temporary password may be used again (a member who drops out half-way can retry). Each sign-in with it gets a session limited to the Set new password flow; every other page and API refuses that session. Saving a permanent password moves the account to Replaced and the temporary password stops working.
5. **Never stored or shown in plaintext.** Only a password hash (same algorithm as permanent passwords) is stored. The plaintext exists only in the issuing request's response and the credentials screen; it is never written to logs, request traces, analytics, browser storage, audit entries, exports, emails, notifications or toasts. Closing the credentials screen discards it; there is no "show again". *(Phase 1A demo: store only a hash in localStorage.)*
6. **Reset of a member-set password.** Issuing new credentials for a Replaced account also stops the member's own password; the account becomes Issued.
7. Existing sign-in rate limits apply to temporary passwords (AUTHENTICATION §5).

Credentials screen (only place the password appears): name, member code, sign-in email, password in Geist Mono, "Expires Tue 15 Dec 2026 if unused", **Copy credentials**, **Copy password**, the warning "You won't see this password again. Give it to the member now.", and the checkbox "I've given these details to the member" that enables **Done**. Clicking outside does not close it. Generate makes 12 characters (letters and digits without look-alikes such as 0/O, 1/l/I); typed passwords follow AUTHENTICATION §8 (10–72 characters, breach check, strength meter).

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

## 7a. Membership adjustment types (C-98)

Existing types are unchanged; one is added. A plan change is **one** `plan_change` event, never `shift` + another adjustment, and never `cancel` + a sale.

| Type | Changes | Plan changes? | Written by |
| --- | --- | --- | --- |
| `freeze` | Effective end + paused days | No | Pause |
| `freeze_end_early` | Returns unused paused days; effective end moves back | No | Resume |
| `extension` | Effective end + days | No | Extend |
| `shift` | Moves a **later** membership's start and effective end together, caused by another adjustment (MS-8) | No | System, linked to its cause |
| `cancel` | Ends validity now; outstanding treated as 0 (MS-13) | No | Cancel |
| `plan_change` **(new)** | Ends the current membership on date D and links the new membership that starts on D + 1; records previous and new plan, dates, days surrendered and the reference price difference (§9) | **Yes** | Change plan |

**MS-3 exception (C-100).** Only `plan_change` may move a membership's effective end **earlier**: the old plan ends on D and the new plan starts on D + 1. `freeze`, `freeze_end_early`, `extension` and `shift` keep the existing MS-3 rules and can never use this exception (`freeze_end_early` only returns days a pause added).

`shift` changes dates without changing the plan; `plan_change` changes the plan. Because a change of plan is blocked while a later membership exists (§8, rule 5), a `plan_change` never causes a `shift`.

## 8. Change plan: calculation, validation and confirmation (C-97, C-98)

**Inputs:** current membership (plan, final price, outstanding, start, effective end, status), **end current plan on** (date D, default today), **new plan**, discount (preset; custom is owner-only and needs a reason), reason (required, 5–200 characters).

**Calculation**
- **Days surrendered** = `effective end − D` (e.g. 8 Dec 2026 against 14 Feb 2027 = 68 days, matching "68 days left").
- **New start** = D + 1. **New expiry** = MS-1(new start, new plan duration), inclusive (MS-2).
- **Price difference (informational only, C-105)** = new plan final price (after discount) − current membership final price, shown as "+₹1,600" or "−₹1,000" with "No automatic proration. Record any payment or refund in Payments." The current membership's outstanding balance, when not zero, is shown separately and is not changed. No payment, refund, charge or proration is created.
- The new membership gets the new plan's own freeze allowance (snapshot, A-20); unused freeze days on the old plan are not carried over.

**Validation.** The server checks every rule again when the owner confirms. When a rule fails, the explanation appears where shown and **Change plan stays disabled**; nothing can be confirmed.

| # | Condition | Where | Message (example data) | Way forward |
| --- | --- | --- | --- | --- |
| 1 | D before the current start | Under the date field | "Pick a date on or after Sat 14 Nov 2026, when this membership started." | Change the date |
| 2 | D after the current effective end | Under the date field | "Pick a date on or before Sun 14 Feb 2027, when this membership ends. To start a new plan after that, renew instead." | Change the date, or **Renew** |
| 3 | Membership already ended (expired, in grace, or cancelled) | Modal body replaces the form | "This membership ended on Sat 5 Dec 2026. Assign a new membership instead." | **Assign membership** |
| 4 | A pause is active today, or any pause falls on or after D | Modal body replaces the form | "Sara's membership is paused until Sun 13 Dec 2026. Resume it before changing the plan." / "A pause is booked from Mon 14 Dec 2026. Change the plan after it, or end the pause first." | **Go to Membership tab** |
| 5 | A queued renewal (any later non-cancelled membership) exists | Modal body replaces the form | "Sara has a renewal starting Mon 15 Feb 2027. Cancel it first, then change the plan." | **Go to renewal** |
| 6 | New plan identical to the current plan (C-103) | Under the plan field | "Sara is already on Pro · Quarterly. Choose a different plan. To add time on the same plan, renew it or extend it." | Change the plan, **Renew**, or **Extend** (owner) |
| 7 | New plan inactive or without a price (MS-11) | Plan card disabled | "No price set for this plan yet." | Owner sets the price in Plans |
| 8 | Membership hasn't started yet (Upcoming) (C-104) | Modal body replaces the form | "This membership starts on Sun 13 Dec 2026, so its plan can't be changed. Cancel it, then assign the new plan." | **Go to Membership tab** (Cancel, then Assign; recorded as two separate events, `cancel` and Assign) |
| 9 | Reason missing or too short | Under the reason field | "Add a reason (at least 5 characters)." | Type a reason |
| 10 | Data changed since the modal opened (server re-check) | Error banner | "This membership changed while you were working. Review the details and try again." | Modal reloads with fresh data |

D before today is a backdate; the owner holds `memberships.backdate_start`, and the summary shows "Backdated: the new plan started on Wed 2 Dec 2026."

**Confirmation modal** (owner only), top to bottom:
1. **Current plan:** Pro · Quarterly · 14 Nov 2026 – 14 Feb 2027 · ₹3,800 · outstanding ₹0.
2. **Remaining validity:** 68 days surrendered, ending Tue 8 Dec 2026.
3. **New plan:** Elite · Quarterly · ₹5,400 (discount, if any).
4. **New dates:** starts Wed 9 Dec 2026, expires Mon 8 Mar 2027.
5. **Price difference:** +₹1,600 (reference only).
6. Reason, then **Change plan** (navy primary) and Cancel.

**Result (one transaction):** the current membership's effective end becomes D through one `plan_change` adjustment; the new membership is created with `changed_from_id` pointing to it and no payment; one `membership.plan_change` audit entry is written. History shows one "Plan changed" event, linked to both memberships, with no separate Assign, `shift` or `cancel` event. Payment status of the new membership is independent (MS-9); any money is recorded in Payments. The member app shows the new plan as Active or Upcoming (Milestone 1 states, unchanged).

## 9. Audit history (C-93, C-98)

Every membership adjustment and account action is append-only, shown in the member's Membership tab history and written to the existing audit log.

**Every event records:** action, previous value, new value, actor (name and role), timestamp (server time, shown in the gym time zone) and reason. Reason is required for every membership adjustment (pause, resume, extend, change plan, cancel, over-limit override, custom discount, backdate) and for account deactivation; optional for account edits.

**`plan_change` event fields:**

| Field | Example |
| --- | --- |
| Previous plan → new plan | Pro · Quarterly → Elite · Quarterly |
| Previous start and end | 14 Nov 2026 – 14 Feb 2027 (effective end before the change) |
| New start and end | 9 Dec 2026 – 8 Mar 2027 |
| Days surrendered | 68 |
| Price difference (reference) | +₹1,600 |
| Actor | Suraj · Owner |
| Timestamp | Tue 8 Dec 2026, 11:42 am |
| Reason (required) | Moving to Elite for coaching |

Actual payments and refunds are **separate records** in the existing Payments module, never part of the `plan_change` event; the event stores the price difference only for reference.

**Password events** record only "Temporary password issued by Priya (Receptionist)" (or expired, replaced by member, revoked), with time; never the value.

Schema note for Phase 1B (no code now): `adjustment_kind` gains `plan_change`; `membership_adjustments` gains `previous_value` and `new_value` (JSON); `memberships` gains `changed_from_id`; account events use `audit_logs` with the same fields.

**History UI** (246:13467): one row per membership with nested event rows (action, previous → new, actor, time, reason); filter by action.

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
| 1 | Members directory (owner, receptionist) | 245:11990, 267:25764 | Add pills and filter chips Awaiting first sign-in and Temporary password expired; deactivated accounts keep the existing "Inactive" chip and pill |
| 2 | Add member | 247:14980 | Full name*, Email* ("Used to sign in. Must be unique."), Phone (optional); **App access** block: Temporary password* with Generate, show/hide, rules, "Expires 7 days after issue"; other details collapsed under "More details (optional)"; button **Create account**; "When you create" box updated |
| 3 | Add member · errors | 247:15319 | Required fields, `DUPLICATE_EMAIL` (blocking, link to the existing member), weak or breached password; duplicate phone stays a warning |
| 4 | Credentials (one-time) | replaces 247:15729 | Per §5; Done and Assign membership |
| 5 | Member detail header | 246:13053 (header only) | Account pill beside the membership pill |
| 6 | **Security tab** (new) | new | Account status, member since, last sign-in, password state (§5), Reset password / Issue new credentials; owner: Deactivate / Reactivate account |
| 7 | Reset password confirm (new) | new modal | Generate or type; sign-out warning → #4 |
| 8 | Edit member drawer | 247:15651 | Name and email editable for staff, email-change note, uniqueness error |
| 9 | Deactivate account | 247:15699 | Wording "account"; plus new **Reactivate account** modal |
| 10 | Deactivated member | 247:14717 | Approved copy change only (C-101): header line becomes "Membership valid until 14 Feb 2027 · dates unchanged"; the "While deactivated" list reads "Sara can't sign in to the member app.", "Check-in with her pass is blocked.", "Her membership dates don't change while the account is inactive.", "Reactivating restores access if her membership is still valid." Everything else in the frame stays |
| 11 | Assign membership (Sell) | 253:17261 | Title "Assign membership"; start-date hint "Today. Can be up to 90 days ahead." (C-102, follows MS-12; owner backdating unchanged) |
| 12 | Membership tab + history | 246:13467 | Audit columns per §9; receptionist variant without Extend, Change plan, Cancel |
| 13 | Pause | 255:16913 | Unchanged |
| 14 | **Resume** | new modal | Last paused day, days returned, new expiry, reason |
| 15 | **Extend** (owner) | new modal | Days, reason, previous → new expiry |
| 16 | **Change plan** (owner) | new modal | §8: confirmation, field errors (rules 1, 2, 6, 9) and blocked states (rules 3, 4, 5, 8) |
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

## 14. Decision changes

| ID | Decision |
| --- | --- |
| C-91 | Milestone 2 scope and approach A; light theme first, dark later |
| C-92 | Permission matrix §4: receptionist rights unchanged except new `members.reset_password`; staff edit name and email |
| C-93 | Account and membership independent; account deactivation ≠ membership cancellation; adjustments audited with previous value, new value, actor, timestamp, reason |
| C-94 | Temporary password lifecycle §5, 7-day expiry |
| C-95 | Pause requests approved through Pause within limits; transfer requests approve/decline only, transfer in person later |
| C-96 | Trainer registration unchanged (invite); separate future milestone |
| C-97 | Expiry calculated (MS-1) with Extend / Custom plan for exceptions; Change plan per §8, `plan_change` adjustment, no proration |
| C-98 | Adjustment types §7a (`shift` = dates only, `plan_change` = one atomic plan event); plan-change validation §8; `plan_change` audit record §9 |
| C-99 | Temporary password guarantees §5: server time, atomic reissue, expired never authenticates, retry within validity limited to password setup, never plaintext |
| C-100 | MS-3 exception: only `plan_change` may move the effective end earlier (K-1) |
| C-101 | Deactivated member frame copy: access and check-in blocked, dates unchanged, reactivation restores access subject to membership status (K-2) |
| C-102 | Sell frame start-date hint 90 days ahead, per MS-12 (K-3) |
| C-103 | Same-plan change blocked, pointing to Renew or Extend |
| C-104 | Upcoming membership cannot change plan: cancel and assign, two separate audit events |
| C-105 | Price difference compares final prices, informational only; outstanding shown separately; no automatic payment, refund, charge or proration |

MS-3 in MEMBERSHIPS §5 is amended now (C-100). The other spec documents (AUTHORIZATION-AND-PERMISSIONS, MEMBER-MANAGEMENT, MEMBERSHIPS §3, AUTHENTICATION, DATABASE-SCHEMA) are updated to match when Milestone 2 is built, in the same change as the frames.

## 15. Left to the builder (Figma)

Exact copy within the existing type scale; field order inside "More details"; table column widths; icon choices from the admin icon set; nothing beyond the items above (rules 6 and 8 and the price difference are now owner decisions C-103…C-105).

## 16. Out of scope

Application code, Supabase, Trainer Portal, Member App screens, other admin modules (Overview, Scanner, Attendance, Leads, Payments, Expenses, Reports, Content, System), sidebar and shell, dark-theme frames, the transfer workflow.

## 17. Consistency check (2026-12-17)

Checked against the existing adjustment types, the Milestone 1 member experience, C-79…C-97, the receptionist rules (AUTHORIZATION §2), MS-1…MS-13 and the dashboard navigation and design system (ADMIN-DASHBOARD, Figma 241:10955 and sections 30:3085, 30:3088).

**Consistent, no change**
- Adjustment types: the five existing types are unchanged; `plan_change` is the only addition (§7a).
- MS-1, MS-2: expiry calculated and inclusive. MS-4: the old membership ends on D and the new starts on D + 1, so no overlap. MS-5: renew still starts after the latest effective end. MS-7: plan change is blocked while a pause is active or booked. MS-8: no successor can exist during a plan change, so no `shift` is needed. MS-9: payment independent. MS-10, MS-11: discount and price rules apply to the new plan. MS-12: owner may backdate. MS-13: the old membership is not cancelled, so its outstanding balance stays.
- Receptionist: only `members.reset_password` is added (C-92). Resume is treated as part of `memberships.freeze` within limits, since it only shortens a pause (MEMBERSHIPS §3).
- Milestone 1: no Member App screen changes. An expired temporary password uses the existing generic sign-in error; the first-login flow (22:485, consent, skippable profile) is unchanged; "Account inactive" (22:596) is the deactivated state; a plan change shows as the new plan in the existing Active or Upcoming states; the member never sees the temporary password again (C-86).
- C-79 brand MuscleHub; C-81/C-83 Figma and responsive rules (§12); C-86…C-90 refined, not replaced, by C-94 and C-97…C-99.
- Navigation: no new sidebar item; Requests is a view inside Memberships; Security is a tab already present in the member profile tab bar (246:13053 shows "Security").

**Conflicts resolved by the owner (2026-12-17)**

| # | Conflict | Decision |
| --- | --- | --- |
| K-1 | MS-3 had no term for an adjustment that shortens the effective end | C-100: narrow `plan_change` exception added to MS-3; other types unchanged |
| K-2 | Deactivated frame 247:14717 said "(paused by deactivation)" | C-101: copy change only, applied during Figma implementation |
| K-3 | Sell frame 253:17261 said "up to 30 days ahead"; MS-12 allows 90 | C-102: frame follows MS-12 (90 days), applied during Figma implementation; MS-12 unchanged |

**Rule check after the amendment:** MEMBERSHIPS §5 differs from before only in the MS-3 row; MS-1, MS-2 and MS-4…MS-13 are byte-for-byte unchanged.

Observed, out of scope: the Freeze overlay 255:16913 shows "Minimum 3 days" while A-04 says the minimum is 1 day; likely a plan setting, left unchanged.

## 18. Figma implementation record (2026-12-17)

File zTX6ZmzmEANsNFMHAuZK7o, page Product Screens; Members section 30:3085, Memberships section 30:3088. Figma version "Milestone 2 · member registration & account management (light)".

| # | Desktop 1440 | 768 | 390 |
| --- | --- | --- | --- |
| 1 Directory | 245:11990 owner, 267:25764 receptionist (rows Aarav Nair awaiting first sign-in, Rohan Das temp. password expired) | 270:25677 | 270:26029 |
| 2 Add member | 247:14980 | 481:56024 | 481:56390 |
| 3 Errors | 247:15319 | 482:55440 | 482:55817 |
| 4 Credentials (one-time) | 247:15729, confirmed 473:53008 | 482:56046 | 482:56093 |
| 5 Header account pill | on the Security frames (#6) | | |
| 6 Security tab | 474:52781 owner, 474:53295 awaiting, 474:53811 expired, 474:54331 receptionist | 482:56141 | 482:56501 |
| 7 Reset / issue new / failed | 475:53809 Sara, 493:59256 Aarav, 475:53869, 475:53929; reset credentials 493:58963 Sara, 493:59060 Aarav, 493:59158 Rohan (each with a confirmed frame beside it) | 482:56713 | 482:56758 |
| 8 Edit drawer | 247:15651, email taken 475:53995 | 482:56804 | 482:56848 |
| 9 Deactivate / Reactivate | 247:15699, 475:53764 | — | 482:57603, 482:57637 |
| 10 Deactivated | 247:14717 (C-101 copy) | | |
| 11 Assign membership | 253:17261 (C-102 hint) | 483:56709 | 483:57082 |
| 12 Membership tab | 246:13467, receptionist 475:54127, after plan change 479:55121 | 482:56893 | 482:57322 |
| 13 Pause | 255:16913 (unchanged); pre-filled from a request 493:59306 | 483:58032 | 483:58088 |
| 14 Resume | 477:54116 | 483:58145 | 483:58210 |
| 15 Extend | 477:54183 | — | 483:58276 |
| 16 Change plan | 477:54253; field errors 478:54234; date before start 478:54346; data changed 478:54426; blocked: ended 478:54471, paused 478:54538, pause booked 478:54605, queued renewal 478:54672, not started 478:54739 | — | 483:58337 |
| 17 Cancel membership | 478:54806 | — | 483:58425 |
| 18 Requests | 479:54464 owner, 483:58608 receptionist; drawers 479:54957 pause, 479:55039 transfer; "Requests · 2" view added to 253:15167 | 483:57307 (+ drawer 483:57939) | 483:57697 (+ sheet 483:57985) |

New components in 239:10258: Admin/Credentials card 473:52942, Admin/Change summary row 477:54111. The Password field and Account status pill reuse Admin/Form field and Admin/Badge.

Builder calls: at 390, tall sheets are drawn at full height (the frame shows the scrolled sheet) rather than clipped; change-summary rows stack (previous over → new). At 768, history and request tables drop the least important column (Sold by, Details).

Present mode tested 2026-12-17: Add member → credentials → tick → Done → Security; Security → reset → member-specific credentials; Membership tab → Change plan → after-change history, Freeze, back; Memberships → Requests → drawer → pre-filled Pause. Wiring covers the 1440 frames only; dark variants deferred (C-91). Role switching and the remaining journeys: see §19.

## 19. Final acceptance QA (2026-12-17)

Figma version "Milestone 2 · final acceptance QA (light)" (id 2433899215794254691). Every interaction below was clicked in Figma Present mode; screenshots in `docs/superpowers/qa/2026-12-17-milestone-2/`. No business rule was added or changed.

**New frames (1440).** Extend: opened 498:58695, reason missing 498:58740, 14 days 498:58816, days out of range 498:58876, results 498:58084 (7 days) and 498:58285 (14 days). Cancel: opened 498:58975, missing fields 498:59017, reason chosen 498:59082, wrong code 498:59133 (478:54806 is the matching-code state), result 498:58486. Transfer: decline without reason 498:59520, reason chosen 498:59568, approved 498:59207, declined 498:59360.

| Journey | Step | Result |
| --- | --- | --- |
| Extend | Membership tab → Extend opens with reason empty | Pass |
| | Extend without a reason → "Choose a reason…", button disabled | Pass |
| | Days 7 → 14 → 400: end date Sun 21 Feb → Sun 28 Feb 2027; 400 shows "Enter between 1 and 365 days.", button disabled | Pass |
| | Confirm 14 days → tab shows valid until 28 Feb 2027, history row "Extended 14 days, End 14 Feb → 28 Feb 2027, reason, Ravi · Owner", toast | Pass |
| Cancel | Confirm with nothing filled → reason and code errors, button disabled | Pass |
| | Reason chosen, code empty → button disabled | Pass |
| | Wrong code MH-00024 → "Doesn't match. Type MH-00042 exactly.", disabled | Pass |
| | Correct code MH-00042 → red Cancel membership enabled | Pass |
| | Confirm → membership "Cancelled", ends 8 Dec 2026, history "Cancelled" row with reason and actor, header "account active", Assign membership offered | Pass |
| | Account stays active: Security tab still shows Account status Active | Pass (see limitation 3) |
| Transfer | Requests → Review on Arjun's transfer → drawer | Pass |
| | Approve → row Approved "transfer handled at reception", toast "No membership was changed" (C-95) | Pass |
| | Decline without a reason → "Choose a reason to decline." | Pass |
| | Reason chosen → Decline → row Declined with reason, toast | Pass |
| Roles | T toggles owner ↔ receptionist on Directory, Membership tab, Security, Assign, Requests, Deactivated | Pass |
| | Receptionist: Extend, Change plan, Cancel membership, Deactivate (whole Account access card), Reactivate, custom discount field, Plans catalogue, Export CSV are absent (layout reflows, not disabled); sidebar switches to the Desk set; top bar reads Receptionist | Pass |
| | Role carries across navigation (Membership tab → Security) | Pass |

**Role switching (prototype).** Collection "Admin · Prototype role": `Role is owner` (boolean) and `Role label` (string). Owner-only elements bind their visibility to `Role is owner`; the Sidebar `Role` variant and the Top bar `Role` text bind to `Role label`. Each owner frame listed above has an On key down T interaction that flips both variables (R is taken by Figma's own Restart). To test: open any of those frames in Present mode as owner, press T for receptionist, press T again for owner. The separate receptionist frames (267:25764, 474:54331, 475:54127, 483:58608) stay as static references.

**Backdate and pause limits.** Superseded by §20: the owner now has drawn paths for backdating more than 7 days and for freezing past the plan limit, and the receptionist sees the blocked state.

**Responsive QA (768, 390).** Checked: sidebar rail and phone top bar, bottom sheets, credentials, Add member and errors, Security, Membership tab, Assign, Requests list and drawer/sheet, Pause, Resume, Extend, Change plan, Cancel. Fixed in this pass: interactive controls (buttons, filter options, tabs, icon buttons, input boxes) raised to 44 px on all 768 and 390 Milestone 2 frames; profile tabs on phone scroll sideways instead of being cut; request details wrap instead of being truncated; frames and sheets grown where content got taller. A script found no content past the frame edge after the fixes.

**Visual QA.** Text uses Geist and Geist Mono only; the Change summary panel fill was off-token and is now `admin/bg`; new frames reuse existing components (Modal header and footer, Form field, Badge, Table cell, Admin/Toast, Drawer header). No new visual direction.

**Limitations.**
1. Role switching works on the 1440 owner frames listed (extended to 768/390 and result frames in §20); overlays are drawn as owner.
2. Form inputs are simulated: each click moves to the next drawn state (7 → 14 → 400 days; empty → wrong → correct code).
3. Fixed in §20: Overview and Security after Cancel now have their own frames.
4. Prototype variables reset when Present mode restarts.
5. Transfer review 768/390 added in §20; dark variants deferred (C-91).

## 20. Owner review corrections (2026-12-17)

Figma version "Milestone 2 · owner review corrections (light)" (id 2433912525891216384). Each interaction below was clicked in Figma Present mode; screenshots 16–37 in `docs/superpowers/qa/2026-12-17-milestone-2/`. No business rule or decision ID changed; the paths follow §4, MEMBERSHIPS MS-7, MS-10 and MS-12.

**1. Owner-only operations: a usable path for each (1440).**

| Operation (permission) | Owner path | Receptionist |
| --- | --- | --- |
| Backdate more than 7 days (`memberships.backdate_start`, MS-12) | Assign → Starts on → 513:59889: Mon 23 Nov 2026, "15 days back. Owner only; add a reason below.", Backdate reason field, summary term 23 Nov 2026 – 23 Feb 2027 | Starts on → 513:60038: error "More than 7 days back needs the owner. Pick Tue 1 Dec 2026 or later.", Confirm disabled |
| Custom discount (`membership.discount.custom`, MS-10) | Assign → Discount → 513:60199: ₹500, Discount reason field, summary "Custom discount −₹500", total ₹3,800 | Discount field absent |
| Pause beyond plan limits (`memberships.freeze_override_limits`, MS-7) | Freeze → To → 513:60352: 14 days ("7 over this plan's limit"), checked "Override the plan limit (owner only)", Freeze 14 days | To → 513:60418: "Only 7 freeze days left on this plan.", Freeze disabled |
| Extend, Change plan, Cancel | Membership tab buttons (§19) | Absent |

The Starts on field and the Freeze To field branch on `Role is owner`, so the same click shows the owner path or the blocked state. The Freeze overlay's Cancel, Close and confirm now return to the Membership tab (they used Close overlay, which did nothing when the frame was reached by navigation). Correction to §19: the "Custom" pill in Assign → Plan is a plan tier (Plus/Pro/Elite/Custom), not a custom discount; it is visible to both roles again.

**2. Responsive role coverage (768, 390).** Role bindings and the T key were added to Add member, Security, Membership tab, Assign and Requests on tablet and phone (and the directory frames 270:25677, 270:26029), plus the Extend, Cancel, plan-change and Transfer result frames. Tested: tablet Membership tab (Extend, Change plan, Cancel gone as receptionist; Freeze and Renew stay), phone Security (Account access card gone), tablet and phone Requests (Plans catalogue gone), phone Add member (no owner-only control to hide; same as owner). Sidebar rail and top bar switch to Receptionist.

**3. Transfer review at 768 and 390.** Tablet drawer 513:61134 and phone sheet 513:61211 reuse the pause drawer and sheet patterns with the desktop transfer body. Requests (483:57307, 483:57697) → Review on Arjun's transfer opens them; close and scrim go back. The workflow and copy are unchanged; Approve/Decline results stay on the desktop frames.

**4. Cancellation consistency.** New Overview 513:62054 and Security 513:62253 after cancel: header badge "No membership", plan badge removed, "Membership cancelled 8 Dec 2026 · account active", Assign membership instead of Renew. Overview Membership card shows "Pro · Quarterly · cancelled", term 14 Nov – 8 Dec 2026, "Ended 8 Dec 2026 (cancelled)", no progress bar. Security keeps Account status Active. The cancel result 498:58486 links to both, and they link to each other and back. Tested as owner and receptionist (receptionist loses the Account access card only).

**5. Visual QA.** Toast (white, bottom-right over `admin/bg`): title 17.7:1, detail 6.0:1, both above 4.5:1. Tablet and phone directory frames after the 44 px change: no overlap or clipping. New helpers wrap inside their field; the phone transfer request text uses the Textarea field so it is not clipped; tablet drawer header has the desktop padding.

**Limitations.** Form inputs are still simulated by clicking (one drawn state per click). Variables reset when Present mode restarts. Overlays (Freeze, Extend, Cancel) are drawn once; the receptionist variant is shown by the branch on the field click, not by hiding controls inside them. Transfer Approve/Decline results on 768/390 reuse the desktop result frames' content but are not drawn at those widths. Dark variants deferred (C-91).
