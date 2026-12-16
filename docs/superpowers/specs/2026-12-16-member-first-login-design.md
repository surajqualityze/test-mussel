# Member first login, profile and membership (Milestone 1, Member App): design

Status: **Milestone 1 completed in Figma** (2026-12-16; final QA passed, Figma version "Member Milestone 1 complete"). Design **approved by the owner** (2026-12-16) with corrections: brand stays MuscleHub (C-79); all seven membership states documented; no temporary-password re-entry; profile completion skippable; every frame ID verified before Figma changes.
Scope: **Member App only.** Owner Dashboard and Trainer Portal are not touched in this milestone.

## 1. Intent

Every member account is created by gym staff (owner or receptionist). The member gets an email address and a temporary password from the gym in person, signs in, replaces the password, completes the rest of the profile and starts using the app. The gym owns the member's identity (name, email) and their membership; the member owns everything else about their profile.

**Goals**
- A first sign-in that feels like a welcome, not a registration form.
- Name and email visibly locked everywhere in the member app.
- Membership is read-only, with a clear message for every state, including "no membership yet".

**Non-goals (this milestone)**
- The staff "Add member" form and the one-time temporary-password reveal (later milestone, Admin).
- Trainer first login (later milestone; trainer onboarding architecture unchanged).
- Application code. This milestone is the Figma design and clickable prototype only.

**Anti-goals (a failure even if it works)**
- Any button that buys, subscribes, upgrades or pays for a membership.
- Any way for a member to change their name or email.
- A light theme, a new sidebar or a redesign of existing member screens.

## 2. Constraints

- Figma is the visual source of truth (C-81). Member App stays **dark glass, dark only** (C-59), Geist Sans, existing tokens and components; the dock and menu stay as approved (C-85).
- Reuse approved frames; modify rather than redraw. Business rules win over visuals.
- Privacy and health-data consent (Q-04) is still collected before the member uses the app.
- Receptionist permissions are preserved: owner and receptionist both create members (`members.create`, `members.invite`); staff override of name and email is unchanged.
- No self sign-up anywhere (AU-1).

## 3. Approaches considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| **A. Adapt existing frames, add only what's missing** | Keeps the approved look; smallest set of new frames; some existing frames gain a variant | **Chosen** (owner, 2026-12-16) |
| B. New dedicated onboarding section drawn from scratch | Most freedom; duplicates approved screens and risks visual drift | Rejected: violates "reuse, don't redraw" |
| C. Keep the email-invite link, add only profile completion | No password sharing; contradicts the owner's temporary-password model | Rejected: owner chose temporary passwords |

## 4. Onboarding journey

```
Staff creates account (name, email, temporary password)  [later milestone]
  → gym hands credentials to the member
Sign in (22:408) ──wrong details──► Sign in error (22:444)
  → First-login welcome (NEW)
  → Set new password + consent (MODIFIED 22:485)
  → Complete your profile (NEW)  ── "I'll do this later" ──┐
  → Profile saved (NEW)                                     │
  → Home, first visit (MODIFIED 23:519) ◄───────────────────┘
```

Rules (my calls unless marked owner):
- **First login is detected** by a `must_change_password` flag on the account, set when staff create it and when staff reset a password. The member cannot reach any app page until the password is changed and consent given.
- **Resume:** if the member leaves mid-way, the next sign-in resumes at the first unfinished step (welcome is shown only until the password is set).
- **Profile completion is skippable** after the password step ("I'll do this later"). Home then shows a one-line "Complete your profile · 40%" prompt until the profile reaches 100% or is dismissed.
- Signing out on the welcome or password screen is always available.

## 5. Screens (12) and frame mapping

| # | Screen | Figma | Change |
| --- | --- | --- | --- |
| 1 | Member Login | 22:408, error 22:444 | **Reuse** unchanged (no sign-up link exists) |
| 2 | First Login Welcome | NEW | Dark glass over the athlete photo like 22:485; eyebrow "WELCOME", heading "Welcome to MuscleHub!", the owner's supporting text, member first name, gym name, primary **Continue**, quiet **Sign out** |
| 3 | Set New Password | 22:485 | **Modify:** eyebrow "STEP 1 OF 2", fields New password (existing strength meter) and Confirm new password, show/hide on both; keep both consent checkboxes; button "Save password". Remove the editable Email field (shown as locked text instead). No "current temporary password" field: the member has just proved it at sign-in, and the hosted auth sets a new password on a fresh session without asking for the old one (owner, 2026-12-16) |
| 4 | Complete Your Profile | NEW | "STEP 2 OF 2"; completion ring; photo picker; sections Personal (Full name 🔒, Email 🔒, Gender, Date of birth), Contact (Phone, Address), Emergency contact (Name, Phone, Relationship); **Save & continue**, **I'll do this later** |
| 5 | Profile Completion Success | NEW | Centred glass confirmation in the style of 63:4055: "You're all set", one line, **Go to Home** |
| 6 | Member Dashboard Entry | 23:519 | **Modify (variant):** first-visit Home with a dismissible "Welcome, Sara" card and the "Complete your profile" prompt when incomplete |
| 7 | Member Profile View | 27:1865 | **Modify:** photo shows an edit badge; Email row loses **Edit** and gains a lock + "Managed by gym administration"; add Personal and Emergency contact rows; completion indicator under the name |
| 8 | Edit Member Profile | 197:7626 | **Modify:** becomes "Edit profile" with Photo, Gender, Date of birth, Phone, Address, Emergency contact; Name and Email locked at the top with the owner's explanation text; keep the Change password row (197:7657) |
| 9 | Membership Details | 61:3487 | **Modify:** action row becomes **Pause** and **Transfer** only (Upgrade removed); both open the existing request sheets |
| 10 | No Membership Assigned | NEW (variant of 61:3487) | Empty card outline, status "No membership", message "Your membership has not been activated yet. Please contact gym administration."; no action buttons |
| 11 | Expired Membership | NEW (variant of 61:3487) + Home 28:2664 reused | Red "Expired" pill, "Expired on 14 Feb 2027 · 3 days ago", "Renew at reception" as text, not a button |
| 12 | Expiring Soon | NEW (variant of 61:3487) | Amber "Expiring soon" pill, "6 days left", "Renew at reception" as text |
| 12a | Upcoming (state) | NEW (variant of 61:3487) | See §7; added so all seven states are designed |

**Reused as-is in the prototype:** 22:596 inactive account, 61:3891 pause request, 62:3848 paused, 62:4010 / 62:4054 transfer request, 197:7657 change password, 63:4088 benefits usage.
**Retired:** 63:3985 and 63:4055 (Upgrade); kept in Figma, labelled "Superseded, do not build", like 23:1056.

## 6. States to design

| Screen | States |
| --- | --- |
| Set new password | empty; typing with strength meter; new password too short (< 10) or found in breaches; new = temporary; confirm mismatch; consent unchecked (button disabled); saving (button spinner); server error toast |
| Complete profile | empty (0%); partially filled; invalid phone (`+91` 10 digits); invalid date of birth (future or before 1920); photo too large (> 10 MB) / upload failed (retry, rest saved); saving; saved |
| Edit profile | unchanged (Save disabled); edited; validation errors as above; saving; "Profile updated" toast; remove photo confirmation |
| Membership | loading skeleton; error with retry; plus the five states in §7 |

## 7. Membership behaviour

Read-only. The member never sees buy, subscribe, upgrade or payment actions. The existing read-only **Payments** list of receipts stays (it records desk payments; nothing is paid in the app).

| Member-facing state | Derived from (MEMBERSHIPS MS-6) | Shown |
| --- | --- | --- |
| Active | `active`, more than `expiring_soon_days` (7) left | Green pill, days left, Pause and Transfer |
| Expiring soon | `active` or `grace`, ≤ 7 days left | Amber pill, "Renew at reception" text, Pause and Transfer |
| Expired | `expired` (or `cancelled` with no later membership) | Red pill, expiry date, "Renew at reception" text, no actions |
| Inactive | member account `inactive` | Existing 22:596 screen; no app data (AU-3) |
| No membership assigned | no membership row | Owner's message, no actions |
| Upcoming | `upcoming` (sold, start date in the future) | Blue-grey "Starts soon" pill, "Starts on 1 Mar 2027 · in 5 days", no actions |
| Frozen / Paused | `frozen` (approved pause in effect) | Existing paused frame 62:3848: "Paused until 20 Mar", expiry pushed out by the pause; no actions |

All seven states are a variant of the Membership screen (61:3487) except Inactive, which is its own account screen. `grace` is shown as Expiring soon; `cancelled` with no later membership is shown as Expired.

**Pause / Transfer** submit a request only; status "Requested" until reception approves (existing 61:3949 requested state). Nothing changes on the membership until staff act.

## 8. Profile fields

| Field | Member | Staff | Note |
| --- | --- | --- | --- |
| Full name | 🔒 read-only | edit | "Managed by gym administration" |
| Email | 🔒 read-only | edit | sign-in identifier; member-side email change removed |
| Profile photo | upload, change, remove | edit | **changed** in Figma (was gym-managed) |
| Gender | edit | edit | optional; Female, Male, Non-binary, Prefer not to say |
| Date of birth | edit | edit | **changed** (was reception-only) |
| Phone | edit | edit | optional at creation |
| Address | edit | edit | single multi-line field |
| Emergency contact (name, phone, relationship) | edit | edit | |
| Member code, status, member since | read-only | system | |
| Staff notes | never shown | edit | unchanged |

Completion indicator counts the six member-editable items (photo, gender, date of birth, phone, address, emergency contact).
Locked fields show a lock icon, no Edit control, and on the Edit profile screen: "Your name and email address are managed by gym administration. Contact reception if you need to update them."

## 9. Prototype navigation (Figma)

1. Sign in → **Sign in** button → Welcome (first login).
2. Welcome → **Continue** → Set new password → **Save password** → Complete profile.
3. Complete profile → **Save & continue** → Profile saved → **Go to Home** → Home (first visit).
4. Complete profile → **I'll do this later** → Home (first visit, with the completion prompt) → prompt → Complete profile.
5. Home → avatar → Profile view (email locked) → **Edit** → Edit profile → **Save changes** → Profile view + "Profile updated" toast.
6. Dock menu → Membership tile → Membership details. A prototype variable `membershipState` (active / expiring / expired / upcoming / paused / none) swaps the variant, so "owner assigns membership → member sees it" is demonstrated by switching from **none** to **active**.
7. Membership → Pause / Transfer → existing request sheets → Requested. No path leads to a purchase or upgrade.
8. Final QA additions (2026-12-16, no decision change): Gender and Relationship open option sheets with a selected tick; Date of birth opens a calendar sheet (month back/forward, year grid, a "Today" view with future days disabled, range 1 Jan 1920 to today). First-visit Home shows new-member empty states ("Your fitness journey starts here.", "Your first gym visit will appear here.", 0-day streak, a Getting started checklist); the regular Home 23:519 is unchanged. Tapping Confirm on Set password and Phone on Complete profile shows the validation states. The prototype control covers all 7 states, Inactive included.
9. Final corrections (2026-12-16, no decision change):
   - **Date of birth:** tapping a day stores it in `profile/dob_pending`, shown as "Selected date" in the sheet; Done copies it into the field, and Profile shows it after saving. Prototype limitation: the calendar holds Feb–Apr 1996, a 1990–2001 year grid and a December 2026 "today" view only, and the white highlight circle does not follow the tapped day (Figma would need one variable per day); the "Selected date" line is the selected state.
   - **One example timeline, today = Tue 8 Dec 2026:** Active 14 Nov 2026 – 14 Feb 2027 (68 days left); Expiring soon ends Mon 14 Dec 2026 (6 days, within `EXPIRING_SOON_DAYS` = 7); Expired 5 Dec 2026 (3 days ago); Upcoming starts Sun 13 Dec 2026 (in 5 days); Paused 7–13 Dec, back Mon 14 Dec, new end date 21 Feb 2027; pause request for Tue 15 – Mon 21 Dec. Business rules unchanged.
   - **Profile:** emergency contact name and relationship are separate; relationship, gender and date of birth are bound to the Edit profile values.
   - **Transfer requested:** "Reception will confirm any applicable transfer fee and remaining membership validity." plus "This is a request only. No payment happens in the app."

Frames go in a new section **"Member · First login & profile"** on the Product Screens page, next to the existing member auth frames, at 393 × 852 like the existing member frames.

## 10. Decision log changes (to add on approval)

| ID | Decision | Changes |
| --- | --- | --- |
| C-86 | Member accounts are created by staff with a **temporary password** handed over by the gym; the member must replace it (and give Q-04 consent) on first sign-in. Staff see the temporary password only on the creation screen; it is hashed and never shown again. | **Supersedes** the email-invite part of C-12 and AUTHENTICATION §1 for members (invite link, 7-day expiry A-18, Resend invite, AC-AUTH-02/03). Email + password sign-in and AU-1 unchanged. Trainer invite flow unchanged. |
| C-87 | At member creation **full name, email and temporary password are required**; phone and everything else optional. Email unique per gym (existing `DUPLICATE_EMAIL`). | **Changes MM-3** (was: phone required, email optional). |
| C-88 | Members edit photo, gender, date of birth, phone, address and emergency contact; **name and email are read-only** for members. Staff edit all. | **Changes MM-5** (was phone, emergency contact and photo; DOB via reception). **Changes Figma 197:7626**, which said the photo is gym-managed and let members change their email. |
| C-89 | Member Membership screen is read-only; **Upgrade removed**; Pause and Transfer stay as requests staff approve. No buy, subscribe or pay action in the member app. | Retires Figma 63:3985, 63:4055. |
| C-90 | Owner-controlled registration is delivered in milestones; **Milestone 1 = Member App** first-login, profile and membership (this design). Admin creation form and trainer changes follow, each on approval. | Process only. |

Unchanged and confirmed: receptionist may create and invite members; 15-module Owner sidebar; separate member and trainer sign-in (C-84); member dark-only (C-59); dock and menu (C-85).

## 11. Left to the builder (Figma)

- Exact copy length and line breaks within the existing type scale.
- Placement of the completion ring vs. the photo on screens 4 and 7.
- Icon choice for the lock (from the existing icon set; no new icon style).

## 12. Open for the owner

None. Profile completion is skippable with a subtle Home prompt (owner, 2026-12-16).

## 12. Milestone 1 close-out (2026-12-16)

Checks run in Figma Present mode at 393 × 852:
- Journeys A–F, all seven membership states, and the date picker on both Complete profile and Edit profile (month back/forward, year grid, today view with future days disabled, Selected date, Done, the date kept after saving and shown on Profile).
- Link audit of 33 frames and 195 prototype links: none broken, none to the retired Upgrade frames, no buy, subscribe, checkout or payment action (the only "payment" text is the Transfer note saying none happens in the app). Name and email use the locked field on all three forms. Regular Home 23:519 unchanged.

Fixes in the close-out: tapping a non-interactive part of a sheet (such as a disabled day) no longer closes it; Save & continue copies the date of birth, gender and relationship that were filled in to the Profile values.

Remaining prototype limitations (Figma, not product behaviour):
- Calendar data: Feb–Apr 1996, a 1990–2001 year grid and December 2026 only; the white highlight circle does not follow the tapped day (the "Selected date" line is the selected state).
- Validation states show fixed example values (password errors, date of birth 14/03/2031, invalid phone, 33 % complete) and do not reflect what was entered.
- Text fields other than the dropdowns and date of birth are static; typed values are not carried to Profile.
- The membership state switcher is a prototype-only control frame (433:52413), not part of the app.
- Variables persist only within one Present-mode session.

