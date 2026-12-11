# Trainer Management

Rules: C-66…C-74, C-76, C-77 (confirmed 10–11 Dec 2026) · Q-13, Q-18, Q-24 · Experience: [TRAINER-APPLICATION](../04-experiences/TRAINER-APPLICATION.md) · Related: [TRAINER-PACKAGES](TRAINER-PACKAGES.md), [BOOKINGS](BOOKINGS.md), [QR-ATTENDANCE §13](QR-ATTENDANCE.md)

> **Rewritten 2026-12-11.** The earlier version assumed trainers live inside the Admin shell and that a trainer's plan replaces the member's plan (old TR-4). Both are superseded (C-66, C-67). Design only; nothing is built or enforced yet [C-31].

## 1. Purpose
Run trainers as first-class people at the gym: accounts, approval, profiles, client relationships, availability and shifts, shift attendance by QR, PT packages and bookings, and workout recommendations. The owner manages trainers from the Admin Dashboard; trainers work in the separate Trainer Portal.

## 2. Roles
| Role | Scope |
|---|---|
| Owner (Admin if Q-18) | Add, approve, edit, suspend, deactivate trainers; approve trainer username changes; assign and reassign clients; set floor shifts; approve PT hours and time off; see trainer attendance and performance, including earnings |
| Receptionist | Scan trainer shift QR at the desk; see today's trainer schedule and who is on shift; no edits to trainers |
| Trainer | Own profile, availability proposals, time off requests, clients' packages and usage (read-only), bookings, sessions, templates and recommendations, own attendance and correction requests; **no earnings or financial analytics, no prices** [C-72] |
| Member | Sees their trainer's public profile, their package, bookings and recommendations |

## 3. Trainer lifecycle
`invited` (owner adds trainer, email invite) → **`pending_approval`** (account created, username chosen; Figma "Account pending approval") → **`active`** → `suspended` (temporary; sign-in shows "Account suspended"; bookings frozen) → `active` | **`inactive`** (deactivated; access ends, history kept). Suspension or deactivation requires a reason and is audited. Deactivation requires the owner to reassign or close active clients and resolve future confirmed bookings (trainer-side cancellation, no credit used).

## 4. Trainer–client relationship
- A relationship (`trainer_clients`) starts when the owner assigns a member, or automatically when a package naming that trainer is activated [Proposed].
- It ends when the owner ends or reassigns it, or the trainer is deactivated. Ending removes the trainer's access immediately (TR-1).
- One primary trainer per member [Proposed]; a member may have other active relationships (for example a Buddy package with another trainer).

## 5. Business rules
| # | Rule | Status |
|---|---|---|
| TR-1 | Trainers see only their active clients (RLS `is_trainer_of`). Ending a relationship removes access at once. | Confirmed (existing) |
| TR-2 | Trainers never see payments, earnings, gym revenue, financial analytics or staff notes; they read catalogue prices but never change them. | Confirmed (C-72) |
| TR-3 | Progress photos visible to a trainer only if the member shared that photo. Workout logs only if the member shares logs. | Confirmed (existing) / Proposed for logs |
| TR-4 | ~~Plans assigned by a trainer replace the member's active plan.~~ **Superseded by C-67:** a trainer **recommends**; the member accepts or declines; the member's own plan stays theirs. | Confirmed (C-67) |
| TR-5 | Trainer notes have explicit visibility (private / member); default private. | Confirmed (existing) |
| TR-6 | Public trainer profiles on the website only when `is_public` and not `is_placeholder` [C-03]. | Confirmed (existing) |
| TR-7 | Compensation or commission **tracking** is out of scope (Q-13). Earnings **visibility** is owner/admin only (C-72). | Confirmed |
| TR-8 | Trainer usernames change only with owner/admin approval; history kept (C-69). | Confirmed |
| TR-9 | PT hours: the trainer proposes weekly hours within limits the owner sets; the owner approves. Floor shifts are set by the owner. | Proposed (Figma) |
| TR-10 | Shift attendance by rotating staff QR at the desk scanner; one open shift session per trainer per gym; corrections by request, owner review, audited. | Confirmed (C-76) / Proposed mechanism |
| TR-11 | A trainer who is also a member sees their own member data only in the Member App, never via trainer access. | Confirmed (existing) |

## 6. Data
[DATABASE-SCHEMA §15.4](../06-architecture/DATABASE-SCHEMA.md): `trainers`, `trainer_clients`, `trainer_availability`, `trainer_shifts`, `trainer_time_off`, `trainer_attendance_sessions`, `attendance_correction_requests`; plus packages (§15.5), bookings (§15.6), recommendations (§15.7).

## 7. Errors
`TRAINER_NOT_ACTIVE`, `TRAINER_SUSPENDED`, `NOT_YOUR_CLIENT`, `USERNAME_TAKEN`, `USERNAME_INVALID`, `USERNAME_CHANGE_NEEDS_APPROVAL`, `HAS_FUTURE_BOOKINGS`, `AVAILABILITY_CONFLICT`, `WRONG_QR_KIND`, `QR_EXPIRED`, `QR_REPLAYED`.

## 8. Edge cases
| Case | Behaviour |
|---|---|
| Trainer works at two gyms | Q-24. Safe default: one `trainers` row per gym, one user, one username; portal shows a gym switcher |
| Trainer suspended with confirmed bookings | Bookings stay but the trainer cannot act; owner cancels as gym (no credit) or reassigns |
| Owner edits availability under existing bookings | Conflicts listed (Figma "Edit hours · Conflicts"); existing confirmed bookings stay |
| Member ends relationship | Not member-initiated in v1; member asks the desk [Proposed] |

## 9. Acceptance criteria (Phase 1B)
- [ ] AC-TR-01: A trainer reads active clients' packages, bookings and shared logs and gets zero rows for others.
- [ ] AC-TR-02: A trainer cannot read any payment row or revenue/earnings function.
- [ ] AC-TR-03: Ending a relationship revokes access in the next request.
- [ ] AC-TR-04: A trainer cannot change any price or their own username without approval.
- [ ] AC-TR-05: A trainer QR is rejected at member check-in and the reverse.
