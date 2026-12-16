# Authorization and Permissions

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that MuscleHub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. In Phase 1A the role matrix in §2 is mirrored in `src/lib/permissions/matrix.ts` and used **for UI gating only**. There is no real enforcement until Phase 1B, so mock deployments must never hold real personal data.

Permissions are enforced **in Postgres** [C-28]. The UI hides what a user can't do, purely for clarity. Hiding is never the control.

## 1. Model

- **Roles** (`app_role`): `owner`, `receptionist`, `trainer` are staff roles held in `gym_staff` per gym. The trainer role is active for the Trainer Portal [C-66]; `admin` is added only if the owner approves it (Q-18, SA-12) and until then "owner or admin" means owner. **Super admin** is a platform role (`platform_admins`), not a gym role (Q-26).
- **Member** is not a staff role. A user is a member of gym G when a row in `members` has `user_id = auth.uid()` and `gym_id = G` and `status = 'active'`.
- **Permissions** are string keys (`payments.refund`) mapped to roles in `role_permissions`. A user's permissions at a gym are the union over their active roles there.
- **Owner** has every permission. The owner role cannot be removed from the last active owner of a gym (DB check in `staff_set_role`).

## 2. Helper functions (SQL, `stable security definer`, `search_path = ''`)

```sql
public.has_perm(p_gym uuid, p_perm text) returns boolean
  -- exists active gym_staff row for auth.uid() at p_gym whose role grants p_perm
public.is_staff(p_gym uuid) returns boolean
public.my_member_id(p_gym uuid) returns uuid   -- null if not a member there
public.is_trainer_of(p_member uuid) returns boolean   -- Phase 2
```
They are cheap (indexed lookups) and are called from RLS policies as `(select public.has_perm(gym_id, '…'))` so Postgres evaluates them once per statement, not per row.

## 3. Permission matrix

Legend: ✓ granted · ✗ denied · S = self only (enforced by RLS on member ownership) · A = the trainer's active clients only (`trainer_clients`, via `is_trainer_of`). Since 2026-12-11 the Trainer column is live, not Phase 2; §8 adds trainer, package, booking and username permissions [C-72].

### Members and QR
| Permission | Owner | Receptionist | Trainer (P2) | Member |
|---|---|---|---|---|
| `members.view` | ✓ | ✓ | A | S |
| `members.create` | ✓ | ✓ | ✗ | ✗ |
| `members.edit` (name, email, contact, photo, emergency; C-92) | ✓ | ✓ | ✗ | S (C-88: photo, gender, DOB, phone, address, emergency contact; never name or email) |
| `members.reset_password` (issue a new temporary password; C-92, C-94) | ✓ | ✓ | ✗ | ✗ |
| `members.view_staff_notes` | ✓ | ✓ | A | ✗ |
| `members.deactivate` | ✓ | ✗ | ✗ | ✗ |
| `members.anonymize` | ✓ | ✗ | ✗ | ✗ |
| `members.invite` (staff accounts only; members get a temporary password at creation, C-86) | ✓ | ✓ | ✗ | ✗ |
| `members.export` | ✓ | ✗ | ✗ | ✗ |
| `qr.print` (view another member's QR to print) | ✓ | ✓ | ✗ | S (own QR) |
| `qr.regenerate` | ✓ | ✓ (reason required) | ✗ | ✗ |

### Memberships and plans
| Permission | Owner | Receptionist | Trainer | Member |
|---|---|---|---|---|
| `memberships.view` | ✓ | ✓ | A (status only) | S |
| `memberships.sell` / `memberships.renew` | ✓ | ✓ | ✗ | ✗ |
| `memberships.discount_preset` | ✓ | ✓ | ✗ | ✗ |
| `membership.discount.custom` [A-22] | ✓ | ✗ | ✗ | ✗ |
| `memberships.freeze` (within plan limits) | ✓ | ✓ | ✗ | ✗ |
| `memberships.freeze_override_limits` | ✓ | ✗ | ✗ | ✗ |
| `memberships.extend` [Proposed] | ✓ | ✗ | ✗ | ✗ |
| `memberships.cancel` [A-27] | ✓ | ✗ | ✗ | ✗ |
| `memberships.backdate_start` (> 7 days) | ✓ | ✗ | ✗ | ✗ |
| `plans.manage` | ✓ | ✗ | ✗ | ✗ |

### Payments [C-14]
| Permission | Owner | Receptionist | Trainer | Member |
|---|---|---|---|---|
| `payments.create` | ✓ | ✓ | ✗ | ✗ |
| `payments.view_member` (one member's history and balance) | ✓ | ✓ | ✗ | S [A-14] (no staff notes) |
| `payments.view_all` (ledger across members, totals) | ✓ | ✗ | ✗ | ✗ |
| `payments.backdate` (> 7 days) | ✓ | ✗ | ✗ | ✗ |
| `payments.overpay` | ✓ | ✗ | ✗ | ✗ |
| `payments.refund` | ✓ | ✗ | ✗ | ✗ |
| `payments.reverse` (error correction) | ✓ | ✗ | ✗ | ✗ |
| `payments.waive` | ✓ | ✗ | ✗ | ✗ |
| `payments.print_receipt` | ✓ | ✓ | ✗ | S |
| **Edit or delete any payment** | ✗ (nobody) | ✗ | ✗ | ✗ |

### Attendance
| Permission | Owner | Receptionist | Trainer | Member |
|---|---|---|---|---|
| `attendance.scan` (QR + manual check-in, check-out) | ✓ | ✓ | ✗ | ✗ |
| `attendance.override` [C-07] | ✓ | ✓ (reason required) | ✗ | ✗ |
| `attendance.view` (live + history, all members) | ✓ | ✓ | A | S |
| `attendance.correct_today` [A-11] | ✓ | ✓ | ✗ | ✗ |
| `attendance.correct_past` | ✓ | ✗ | ✗ | ✗ |
| `attendance.export` | ✓ | ✗ | ✗ | ✗ |
| `attendance.analytics` | ✓ | ✓ (counts only) | ✗ | ✗ |

### Workouts and progress
| Permission | Owner | Receptionist | Trainer | Member |
|---|---|---|---|---|
| `exercises.manage` (library, categories, media) | ✓ | ✗ | ✓ (P2) | ✗ |
| `templates.manage` (library templates) | ✓ | ✗ | ✓ | S (personal templates) |
| `workout_plans.assign` | ✓ | ✗ | A | ✗ |
| `workouts.view` (logs) | ✓ | ✗ | A | S |
| `body_metrics.record` (for a member) | ✓ | ✓ | A | S |
| `body_metrics.view` | ✓ | ✓ | A | S |
| `progress_photos.view` (P2) | ✗ (private by default) | ✗ | A only if `share_with_trainer` | S |

Progress photos are private even from the owner. Staff can't list or open them; only the member (and a trainer the member explicitly shares with) can.

### Business, content, system
| Permission | Owner | Receptionist | Trainer | Member |
|---|---|---|---|---|
| `dashboard.operational` (members, attendance, expiring) | ✓ | ✓ | ✗ | ✗ |
| `dashboard.financial` (revenue, expenses, profit) | ✓ | ✗ | ✗ | ✗ |
| `reports.financial` | ✓ | ✗ | ✗ | ✗ |
| `reports.operational` | ✓ | ✓ | ✗ | ✗ |
| `expenses.manage` | ✓ | ✗ | ✗ | ✗ |
| `leads.view` / `leads.manage` | ✓ | ✓ | ✗ | ✗ |
| `leads.export` | ✓ | ✗ | ✗ | ✗ |
| `announcements.manage` | ✓ | ✗ | ✗ | ✗ |
| `settings.manage` (hours, grace, prefixes) | ✓ | ✗ | ✗ | ✗ |
| `staff.manage` | ✓ | ✗ | ✗ | ✗ |
| `audit.view` | ✓ | ✗ | ✗ | ✗ |

## 4. RLS policy patterns

Every tenant table: `alter table … enable row level security;` and `force row level security`. Default deny.

```sql
-- Staff read with a permission
create policy members_staff_select on public.members
  for select to authenticated
  using ((select public.has_perm(gym_id, 'members.view')));

-- Member reads self
create policy members_self_select on public.members
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Member-owned child rows (e.g., body_metrics)
create policy body_metrics_self on public.body_metrics
  for all to authenticated
  using (member_id = (select public.my_member_id(gym_id)))
  with check (member_id = (select public.my_member_id(gym_id)));

-- Append-only financial table: no insert/update/delete policies at all.
-- Inserts happen only inside SECURITY DEFINER functions (record_payment, …).
-- Direct SELECT on payments only for the full ledger permission (owner).
create policy payments_ledger_select on public.payments
  for select to authenticated
  using ((select public.has_perm(gym_id, 'payments.view_all')));
-- Receptionists never SELECT the table directly; they call
-- member_payments(p_gym, p_member), which checks payments.view_member
-- and returns one member's rows plus balance.
-- Members read the member_self_payments view (no staff notes).
```

**Column-level protection.** RLS is row-level, and Postgres column grants are per database role, not per app role. So columns that must be hidden from some app roles are excluded at the table grant and served only through functions or views:
- `revoke select (staff_notes) on public.members from authenticated;` staff read notes through `staff_member_detail(p_gym, p_member)` (checks `members.view_staff_notes`).
- `revoke select (notes) on public.payments from authenticated;` staff read notes through `member_payments()`.
- `member_qr_credentials`: no select policy at all (see [SECURITY](SECURITY.md)).
- Member app reads profile and payments through `member_self_profile` and `member_self_payments` views (`security_invoker = true`).

Aggregate endpoints (`report_*`, the financial block of `admin_overview`) check `dashboard.financial` and return `MH:FORBIDDEN` otherwise, so receptionists never see totals [C-14].

## 5. Function guard pattern

```sql
create function public.record_refund(p_gym uuid, p_membership uuid, ...)
returns public.payments
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_perm(p_gym, 'payments.refund') then
    raise exception 'MH:FORBIDDEN' using errcode = 'P0001';
  end if;
  -- … business logic …
end $$;
revoke all on function public.record_refund from public, anon;
grant execute on function public.record_refund to authenticated;
```

Every `SECURITY DEFINER` function: revokes `PUBLIC`/`anon` execute (unless intentionally public, like `submit_lead`), validates `p_gym` against the target row's `gym_id` (no cross-tenant IDs), and writes an audit row for state changes.

## 6. Frontend gating

- `src/proxy.ts` blocks `/admin/*` for users without any `gym_staff` row and `/app/*` for non-members (coarse; redirects to `/login`).
- Admin layout loads `my_permissions(gym_id)` once per request (cached per request) and passes a `can()` helper to navigation and buttons.
- A hidden button is a UX choice; the RPC check is the control. E2E tests call RPCs directly as each role to prove it ([TESTING](../08-engineering/TESTING.md)).

## 7. Staff lifecycle

- Owner invites staff by email (`staff_invite`), choosing roles. Supabase invite email → set password → `gym_staff` row active.
- Disabling a staff member sets `is_active = false`. Their permission checks fail immediately; their refresh token is revoked via the Auth admin API (server action).
- Audit rows record role grants and revocations.

## 8. Stage A permission matrix: trainers, packages, bookings, identity (2026-12-11)

Rules C-69…C-73 and C-77 are confirmed; the permission keys and the cells marked [P] are [Proposed]. **Owner** includes **Admin** only if Q-18 creates that role (Admin would get everything here except `staff.manage`, `settings.billing` and financial reports, as Figma proposes). **Super admin** acts only through audited platform tools (gym provisioning, support sign-in with the owner's consent); it is not a gym role and does not bypass RLS in app paths [P].

Legend as §3, plus **T** = own trainer record only, **C** = the trainer's active clients only, **R** = read only.

### Identity and accounts
| Permission | Member | Trainer | Receptionist | Owner | Super admin |
|---|---|---|---|---|---|
| `profile.edit_self` (display name, avatar) | S | T | S | ✓ | ✗ |
| `username.change_self` | S (request; Q-19) | ✗ (request only) | ✗ | S | ✗ |
| `username.approve_trainer` | ✗ | ✗ | ✗ | ✓ | ✗ |
| `trainers.manage` (add, approve, suspend, deactivate, edit) | ✗ | ✗ | ✗ | ✓ | ✗ |
| `trainers.view` (directory) | public profiles | colleagues' public profiles | ✓ R | ✓ | ✗ |
| `trainer_clients.assign` / `end` | ✗ | ✗ | ✗ [P] | ✓ | ✗ |
| `platform.gyms_provision` | ✗ | ✗ | ✗ | ✗ | ✓ |

### Trainer packages and pricing [C-68, C-72, C-73]
| Permission | Member | Trainer | Receptionist | Owner | Super admin |
|---|---|---|---|---|---|
| `packages.view_catalogue` (active, priced) | ✓ | ✓ R | ✓ R | ✓ | ✗ |
| `packages.manage` (templates, categories, activate/deactivate) | ✗ | ✗ | ✗ | ✓ | ✗ |
| `packages.price` (set or change prices) | ✗ | **✗** | ✗ | ✓ | ✗ |
| `package_requests.create` | S | ✗ [P: trainers suggest, members request] | ✓ (on a member's behalf) | ✓ | ✗ |
| `package_requests.cancel` | S (awaiting payment only) | ✗ | ✓ | ✓ | ✗ |
| `package_payments.record` (activates the package) | ✗ | ✗ | ✓ | ✓ | ✗ |
| `trainer_packages.view` (balance, history, expiry) | S | C | ✓ (operational fields) | ✓ | ✗ |
| `ledger.adjust` (reversal/adjustment, reason required) | ✗ | ✗ | ✗ | ✓ | ✗ |
| `pt_revenue.view` / `trainer_earnings.view` | ✗ | **✗** | ✗ | ✓ | ✗ |

### Bookings and sessions [C-70, C-71]
| Permission | Member | Trainer | Receptionist | Owner | Super admin |
|---|---|---|---|---|---|
| `bookings.request` | S (own packages) | ✗ | ✓ on a member's behalf [P] | ✓ | ✗ |
| `bookings.decide` (confirm, decline, suggest time) | ✗ | T | ✗ | ✓ (override, audited) [P] | ✗ |
| `bookings.cancel` | S (policy applies) | T (never uses a credit) | ✓ (gym cancellation, no credit) | ✓ | ✗ |
| `bookings.complete` / `bookings.no_show` | ✗ | T | ✗ | ✓ | ✗ |
| `bookings.view` | S | T | ✓ (schedule, no notes) | ✓ | ✗ |
| `availability.propose` | ✗ | T | ✗ | ✓ | ✗ |
| `availability.approve`, `shifts.manage`, `time_off.decide` | ✗ | ✗ | ✗ | ✓ | ✗ |

### Attendance (staff shifts) and workouts
| Permission | Member | Trainer | Receptionist | Owner | Super admin |
|---|---|---|---|---|---|
| `attendance.scan_trainer` (shift check-in/out at the desk) | ✗ | ✗ (shows own QR) | ✓ | ✓ | ✗ |
| `trainer_attendance.view` | ✗ | T | ✓ today | ✓ | ✗ |
| `attendance.request_correction` | S [P] | T | ✓ | ✓ | ✗ |
| `attendance.decide_correction` | ✗ | ✗ | today only (A-11) | ✓ | ✗ |
| `attendance.view` of clients | ✗ | C (dates and times only) | ✓ | ✓ | ✗ |
| `workout_plans.recommend` | ✗ | C | ✗ | ✓ | ✗ |
| `workout_plans.activate` (own plan) | S | ✗ | ✗ | ✗ | ✗ |
| `workouts.view` of clients | ✗ | C, only if the member shares logs | ✗ | ✓ | ✗ |
| `templates.manage` (own templates) | S (personal) | T | ✗ | ✓ | ✗ |

### Never, for any role
Edit or delete a payment, a ledger row, a booking status history row or an audit row. Read another gym's rows. Choose a gym by sending its ID from the browser. Trainers: see earnings, gym revenue, financial analytics, payment notes or prices they could edit [C-72].

### RLS additions
- `public.is_trainer_of(p_member uuid, p_gym uuid)`: an active `trainer_clients` row for the caller's trainer record at `p_gym`.
- `public.my_trainer_id(p_gym uuid)`: the caller's active trainer id at the gym (null otherwise; suspended or inactive trainers get null, so every trainer policy fails closed).
- Trainer policies on `bookings`, `booking_participants`, `trainer_packages`, `package_session_ledger` use `trainer_id = (select public.my_trainer_id(gym_id))`; member policies use `my_member_id(gym_id)` on the participant rows.
- Prices and earnings: trainers may **read** catalogue prices (the Figma package details show "Price set by" the owner) but cannot write `package_prices`, and they have **no** SELECT on `payments` and no EXECUTE on revenue, earnings or report functions (`report_*`, `pt_revenue_*`, `trainer_earnings_*`), which check `dashboard.financial` and return `MH:FORBIDDEN` [C-72].
