# Owner Dashboard: member registration and account management (Milestone 2): design

Status: **draft for owner review** (2026-12-16). Nothing in Figma or code changes until the owner approves this document.
Scope: **Owner Dashboard only** (Members and Memberships modules). Member App (Milestone 1, completed) and Trainer Portal are not touched. Builds on C-86…C-90 and the [Milestone 1 design](2026-12-16-member-first-login-design.md).

## 1. Intent

Milestone 1 showed the member's side: a staff-made account, a temporary password, first sign-in, a locked name and email, a read-only membership. Milestone 2 designs the staff side that makes it true: the owner or receptionist creates the account with a temporary password, hands it over once, manages the account later (edit, deactivate, reset the password), and the owner controls the membership (assign, dates, extend, change plan, pause, resume, cancel, history).

**Goals**
- Create a member account at the desk in under a minute with only name, email and a temporary password.
- The temporary password is visible exactly once, on the confirmation screen, then never again anywhere.
- Every membership change is one clear action with its effect on dates shown before confirming, and is recorded in the history.
- Receptionist and owner see the same screens, with owner-only actions absent (not disabled) for the receptionist.

**Non-goals**
- Trainer account creation with a temporary password (see §11, Q-6): trainers keep the existing invite flow.
- Online payments of any kind (C-30). Recording an offline payment stays in the existing Payments module.
- Member App changes. Its membership screen stays read-only (C-89).

**Anti-goals** (failure even if it works)
- A plaintext password in any list, detail page, audit entry, notification, export or email.
- A receptionist reaching an owner-only action through any path.
- A redesigned sidebar, shell or unrelated module.

## 2. Constraints (confirmed)

- Brand **MuscleHub** (C-79; the brief's "Mussel Hub" refers to the same product, and the owner kept MuscleHub twice in Milestone 1).
- Admin visual language "Minimal Navy & Frosted White" (ADMIN-DASHBOARD §6), **Geist / Geist Mono**, admin tokens and components (`admin/*`, component sets 239:10258 light and 271:33277 dark).
- The approved sidebar (Figma 241:10955: Front desk, People, Business, Content, System) and the 15 module sections of GYM ADMIN DASHBOARD (16:63) stay as they are.
- Permissions follow AUTHORIZATION-AND-PERMISSIONS §2 unless this document proposes a change (§9), which the owner approves or rejects.
- Membership rules MS-1…MS-13 (MEMBERSHIPS §5) are unchanged.
- Password rules (AUTHENTICATION §8): 10–72 characters, not in known breaches.

## 3. Roles and permissions

| Role | Accounts | Membership |
| --- | --- | --- |
| Owner | Create, edit (incl. name and email), deactivate, reactivate, reset password, anonymise, export | Everything: assign (sell), renew, freeze/pause and resume (incl. beyond limits), extend, change plan, cancel, backdate, custom discount |
| Receptionist | Create, edit (incl. name and email, **proposed** §9 P-2), reset password (**proposed** §9 P-1). Cannot deactivate, anonymise or export | Existing rights only: assign (sell), renew, preset discounts, freeze/pause and resume within plan limits. **Not**: extend, change plan, cancel, backdate > 7 days, custom discount, override freeze limits |
| Trainer | Cannot create accounts (unchanged) | Status of assigned clients only |
| Member | Cannot self-register; edits own profile per C-88 | Read-only; may send Pause and Transfer requests (C-89) |

Note on the brief: "Owner/Admin exclusively controls membership assignment and validity" conflicts with the approved receptionist rights to sell, renew and freeze within limits (`memberships.sell`, `memberships.renew`, `memberships.freeze`). Following the brief's own rule ("follow the existing approved authorization rules"), this design keeps those receptionist rights; every action that changes validity beyond the plan (extend, change plan, cancel, backdate, freeze beyond limits) stays owner-only. If the owner wants sell/renew to become owner-only too, that is Q-1.

## 4. Approaches

| | A. Extend the existing Members and Memberships frames (**recommended**) | B. A separate "Registration" module | C. One combined wizard (account + membership + payment) |
| --- | --- | --- | --- |
| What | Update Add member, Edit member, confirmation and member detail; add a **Security** tab and the missing membership overlays in the existing sections 02 and 03 | New sidebar item with its own list and forms | One long flow from account to payment |
| For | No new navigation; reuses every approved table, drawer, modal and tab; matches the sidebar rule | Clear separation | Fastest for a walk-in who pays at once |
| Against | Touches approved frames (edits are scoped and listed in §7) | Breaks the "don't change the sidebar" rule; duplicates Members | Makes the account depend on the membership, against "create without a complete profile"; the existing Save member → Sell membership hand-off already covers the walk-in |

Recommendation **A**. The confirmation screen keeps the existing **Sell membership** next step, so a walk-in still flows account → membership → payment without a combined wizard.

## 5. Journeys

**J-A Create member (owner or receptionist).** Members → **Add member** → Full name*, Email*, Temporary password* (Generate or type), optional sections collapsed → **Create account** → one-time **Credentials** screen (copy, confirm handed over) → Done (back to the new member) or **Sell membership**.

**J-B Reset password (owner; receptionist if P-1).** Member → **Security** tab → **Reset password** → confirm (new temporary password: Generate or type) → one-time Credentials screen → member's other sessions are signed out; next sign-in requires a new password (Milestone 1 screens 22:485 → 431:51686 skipped if the profile is complete).

**J-C Edit member (staff).** Member → **Edit** drawer → name and email editable for staff (email unique; changing it changes the sign-in email) → Save → toast; the change is in the audit trail.

**J-D Deactivate / reactivate (owner).** Member → Security tab → **Deactivate** (reason required) → member sees "Account inactive" (Figma 22:596) at sign-in and is refused at the scanner. **Reactivate** → confirm → access returns; membership dates are not changed by deactivation.

**J-E Assign membership.** Member (no membership) → **Sell membership** (existing 253:17261) → plan → start date → end date shown (calculated, MS-1) → price/discount → optional first payment → Confirm. The member app then shows Active or Upcoming.

**J-F Change validity (owner).** Membership tab → **Extend** (days + reason) / **Change plan** (see §8) / **Cancel membership** (reason + type member code). Receptionist sees only **Freeze** and **Renew**.

**J-G Pause and resume.** Freeze (existing 255:16913) = Pause. **Resume** = "End pause early" on a paused membership: last paused day = yesterday, unused days return to the allowance, end date moves back.

**J-H Member requests.** Memberships → **Requests** view lists Pause and Transfer requests from the member app → open request drawer → Pause: **Approve** opens the Freeze overlay pre-filled with the requested dates (receptionist within limits, owner beyond) or **Decline** with a reason. Transfer: **Mark approved** / **Decline** with a note; the transfer itself is done in person (Q-5).

## 6. Temporary password rules

- Staff either press **Generate** (12 characters, letters and digits without look-alikes such as 0/O, 1/l/I) or type one (10–72 characters, breach check). Strength meter as in the member app.
- Hidden by default with show/hide on the form; shown in full only on the Credentials screen.
- **Credentials screen** (modal, cannot be dismissed by clicking outside): member name and code, sign-in email, temporary password in Geist Mono, **Copy credentials** (copies "MuscleHub · email · temporary password · sign in at <member sign-in URL>"), **Copy password**, the warning "You won't see this password again. Give it to the member now.", checkbox "I've given these details to the member" that enables **Done**.
- After the modal closes, nothing shows the password again: not the member page, Security tab, audit log ("Temporary password set by Priya"), toasts, notifications, exports or emails. Recovery is a new reset (J-B).
- The account shows **Awaiting first sign-in** until the member sets their own password; the temporary password works once for that purpose (Milestone 1).
- No expiry of the temporary password is proposed (Q-7).

## 7. Screens (Figma section 16:63)

Existing frames edited in place (only the listed parts) and new frames. Desktop 1440 light is the base for every screen.

| # | Screen | Figma | Change |
| --- | --- | --- | --- |
| 1 | Members directory (owner, receptionist) | 245:11990, 267:25764 | Add status filter chip and pill **Awaiting first sign-in**; nothing else |
| 2 | Add member | 247:14980 | Identity: Full name*, **Email*** ("Used to sign in. Must be unique."), Phone (optional). New **App access** block: Temporary password* with Generate, show/hide, rules. DOB, gender, emergency contact, address, notes and photo move into a collapsed "More details (optional)". Button **Create account**. "When you save" box updated (member ID, QR, temporary password shown once) |
| 3 | Add member · errors | 247:15319 | Required name/email/password, `DUPLICATE_EMAIL` blocking with link to the existing member, weak or breached password; duplicate phone stays a warning |
| 4 | Credentials (one-time) | replaces 247:15729 | As §6; buttons Done and Sell membership |
| 5 | Member detail header | 246:13053 (header only) | Account pill next to membership pill: Awaiting first sign-in / Deactivated |
| 6 | **Security tab** (new) | new, next to 246:13053 | Account status, member since, last sign-in, password status ("Temporary, not yet changed" or "Set by member on 9 Dec 2026"), never the password; actions Reset password; owner: Deactivate / Reactivate |
| 7 | Reset password confirm (new) | new modal | Generate or type, warning that other sessions are signed out → Credentials screen (#4 component) |
| 8 | Edit member drawer | 247:15651 | Name and email editable for staff with note "Changing the email changes how Sara signs in"; email uniqueness error state |
| 9 | Deactivate member | 247:15699 | Unchanged (owner only); add Reactivate confirm modal (new) |
| 10 | Deactivated member | 247:14717 | Unchanged |
| 11 | Sell membership (assign) | 253:17261 | Unchanged; start date "Can be up to 90 days ahead" matches MS-12 (frame says 30 days; fix the copy) |
| 12 | Membership tab and history | 246:13467 | History rows gain adjustment events (pause, resume, extend, plan change, cancel) with actor and reason; receptionist variant hides Extend, Change plan, Cancel |
| 13 | Pause (freeze) | 255:16913 | Unchanged |
| 14 | **Resume (end pause early)** | new modal | Last paused day, days returned, new end date |
| 15 | **Extend** (owner) | new modal | Days 1–365, reason, new end date preview |
| 16 | **Change plan** (owner) | new modal | Per §8 / Q-3 |
| 17 | **Cancel membership** (owner) | new modal | Reason, type member code, red destructive button; refunds stay in Payments |
| 18 | **Requests** (new view in Memberships) | new frame + drawer | List of pause and transfer requests with status; request drawer with Approve / Decline |

Responsive (C-83): front-desk flows (#2, #3, #4, #6, #7, #18) also at **768** (reception tablet, first-class) and **390**, following the board-§8 rules (icon rail at 768; bottom sheets at 390). Owner-only overlays (#9, #14–#17) at 1440 and 390. Dark frames: see Q-8.

Prototype: Add member → Credentials → member detail; Security → Reset → Credentials; Membership tab actions open their overlays; Requests → drawer → Freeze overlay. A role variable switches owner / receptionist views to show the hidden actions.

## 8. Membership operations mapping

| Brief | Existing rule | Design |
| --- | --- | --- |
| Assign membership | Sell (MEMBERSHIPS §3) | Sell flow 253:17261 |
| Select plan | Plan cards | Unchanged |
| Set start date | MS-5, MS-12 | Start date picker; backdate > 7 days owner only |
| Set expiry date | MS-1 calculates end from the plan | End date shown, calculated. Owner sets a different end with **Extend** after the sale, or sells the **Custom** plan with a chosen length. See Q-2 |
| Extend | Extend (owner) | #15 |
| Change plan | Not specified | Proposed (Q-3): owner ends the current term on a chosen date (new adjustment `plan_change`, reason required) and the new plan starts the next day through the Sell flow; any price difference is handled by the owner in Payments (no automatic proration) |
| Pause / Resume | Freeze / End freeze early | #13, #14; limits MS-7 |
| Deactivate membership | Cancel (owner) | #17. Not the same as deactivating the account (J-D) |
| Membership history | Append-only timeline | #12 |

## 9. Decision changes (proposed, logged only on approval)

| ID | Proposal | Changes |
| --- | --- | --- |
| P-1 | New permission `members.reset_password`: owner ✓, receptionist ✓. Staff reset sets a new temporary password (shown once); the self-service email reset (AUTHENTICATION §1) stays | AUTHORIZATION §2 adds the row |
| P-2 | `members.edit` for staff includes full name and email (email unique; audited). Member self-edit row follows C-88 | AUTHORIZATION §2 updates `members.edit`; MEMBER-MANAGEMENT flow |
| P-3 | `members.invite` becomes "set or reset a temporary password" for members (C-86); staff and trainer invites unchanged | AUTHORIZATION §2 wording |
| P-4 | Account status **Awaiting first sign-in** shown to staff until the member replaces the temporary password | MEMBER-MANAGEMENT §3–4 |
| P-5 | Add member requires name, email and temporary password; all else optional and collapsed | Implements C-87 in the admin form (247:14980) |
| P-6 | Membership `plan_change` adjustment (owner), per §8 | MEMBERSHIPS §3, §5 (new rule), DATABASE-SCHEMA adjustment types |
| P-7 | Member requests view: pause approval opens a freeze within the approver's limits; transfer approval only records the outcome | MEMBERSHIPS (new section), C-89 follow-up |

## 10. Reusable components

Admin component sets 239:10258 / 271:33277: Text field, Form field, Select, Button (primary navy, secondary, ghost, destructive), Badge / status pill, Table and Person cell, Filter chip, Tab, Drawer (440 px), Modal, Confirmation dialog (type-to-confirm), Toast, KPI card. New: **Credentials card** (one component reused by create and reset), **Password field with Generate** (admin version of Member/Field · Password 430:51371 pattern, Geist), **Account status pill** (variant of Badge).

## 11. Open questions for the owner

| # | Question | Recommendation |
| --- | --- | --- |
| Q-1 | Should receptionists keep their approved rights to sell, renew and freeze within limits? | Yes (existing rules; the brief asks to follow them) |
| Q-2 | "Set expiry date": keep the calculated end date (MS-1) with Extend and the Custom plan for exceptions, or allow typing any end date? | Keep calculated; typed end dates break renewals and freeze maths |
| Q-3 | Change plan as in §8 (end now, sell new, manual price difference)? | Yes |
| Q-4 | Can receptionists reset member passwords (P-1)? | Yes: they create accounts with one, and members forget passwords at the desk |
| Q-5 | Transfer requests: only approve/decline here and do the transfer in person, or design the full transfer (recipient, days, fee)? | Approve/decline only in Milestone 2; full transfer rules later |
| Q-6 | Trainer accounts: keep the existing invite flow now, and move trainers to temporary passwords in a later milestone (it needs Trainer Portal first-login screens, which are out of scope)? | Yes, later milestone |
| Q-7 | Should a temporary password expire if unused (for example after 7 days)? | No expiry in Milestone 2; staff can reset any time |
| Q-8 | Dark-theme frames for the new screens now, or after the light ones are approved? | After light approval |

## 12. Left to the builder (Figma)

Exact copy within the existing type scale; field order inside "More details"; table column widths; icon choices from the existing admin icon set.

## 13. Out of scope

Application code, Supabase, Trainer Portal, Member App screens, other admin modules (Overview, Scanner, Attendance, Leads, Payments, Expenses, Reports, Content, System), sidebar and shell.
