# Database Schema

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that MuscleHub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. Domain types in `src/types/domain/<area>.ts` are derived from this schema now; the migrations are written in Phase 1B.

PostgreSQL on Supabase. This is a **design**, not a migration: no migration files are created in Phase 0. Column types are normative; names may be refined but changes must be reflected here first.

## 0. Conventions

- Primary keys `id uuid default gen_random_uuid()` unless stated. `audit_logs` and `scan_events` use `bigint generated always as identity` (high volume, ordered).
- Every tenant table has `gym_id uuid not null references gyms(id)`, and **every index that serves a list starts with `gym_id`**.
- `created_at timestamptz not null default now()`; `updated_at` maintained by a trigger where rows are mutable.
- Money (see **§16.2**, which supersedes this line once SA-08 is approved): `numeric(12,2)`, INR, `check (amount > 0)` with sign carried by `kind`. **[Proposed, SA-08]:** store money as `bigint` **paise** (`amount_paise`, `price_paise`) to match the F2a contracts [C-50]; display converts. §15 uses paise; §3–§11 are converted when their migrations are written.
- Enums are Postgres enums (listed in §2), so invalid states are unrepresentable.
- Extensions: `pgcrypto`, `citext`, `btree_gist`, `btree_gin` (composite `gym_id` + tsvector GIN indexes), `pg_trgm`, `pg_cron`, `pg_net`.
- All business functions: `security definer`, `set search_path = ''`, fully qualified names, explicit permission check as the first statement.
- **Append-only tables** (no UPDATE/DELETE grants to `authenticated`): `payments`, `membership_adjustments`, `attendance_adjustments`, `scan_events`, `audit_logs`, `lead_activities`.

### Mapping from the brief's suggested names

| Brief | This schema | Note |
|---|---|---|
| users | `auth.users` + `profiles` | Supabase-owned identity |
| roles, permissions | `app_role` enum + `permissions` + `role_permissions` + `gym_staff` | |
| member_profiles | `members` | Per gym |
| offline_transactions | `payments` | kinds: payment, refund, reversal, waiver |
| member_qr_codes | `member_qr_credentials` | |
| attendance_sessions, daily_attendance, scanner_devices, attendance_adjustments | same names | plus `scan_events` |
| workout_categories, exercises, workout_templates, member_workout_plans, workout_sessions, exercise_logs | same names | plus `set_logs`, `workout_template_exercises`, `member_workout_plan_days` |
| body_metrics | `body_metric_types` + `body_metrics` | configurable measurement types |
| progress_photos, trainers, trainer_assignments, nutrition_plans | same (Phase 2) | |
| notifications, expenses, leads, audit_logs, gym_settings | same | plus `announcements`, `email_outbox`, `expense_categories`, `lead_activities` |

## 1. Entity relationship overview

```
gyms 1─1 gym_settings
gyms 1─* gym_opening_hours, gym_hours_overrides, gym_counters
gyms 1─* gym_staff *─1 auth.users 1─1 profiles
gyms 1─* members ─0..1 auth.users
members 1─* member_qr_credentials        (≤1 active)
members 1─* memberships *─1 membership_plans 1─* membership_plan_discounts
memberships 1─* membership_adjustments
memberships 1─* payments  (payments.member_id also, for direct queries)
members 1─* attendance_sessions 1─* attendance_adjustments
members 1─* daily_attendance              (≤1 per gym_date)
scan_events *─0..1 attendance_sessions
workout_categories 1─* exercises 1─* exercise_variations, exercise_favorites
workout_templates 1─* workout_template_exercises *─1 exercises
members 1─* member_workout_plans 1─* member_workout_plan_days *─1 workout_templates
members 1─* workout_sessions 1─* exercise_logs 1─* set_logs
members 1─* personal_records, body_metrics, member_achievements; 1─1 member_goals
gyms 1─* leads 1─* lead_activities; leads 0..1─1 members (converted)
gyms 1─* expenses *─1 expense_categories
gyms 1─* announcements, notifications, email_outbox, audit_logs
```

## 2. Enums

```sql
app_role            : owner | receptionist | trainer
member_status       : active | inactive
invite_status       : not_invited | invited | accepted
duration_unit       : month | day
discount_kind       : percent | amount
adjustment_kind     : freeze | freeze_end_early | extension | shift | cancel | plan_change   -- plan_change: C-98, C-100
payment_kind        : payment | refund | reversal | waiver
payment_method      : cash | upi | bank_transfer | other
scan_method         : qr | manual_search
scan_result         : checked_in | already_inside | checked_out | duplicate_ignored
                    | invalid_qr | qr_revoked | member_inactive | no_membership
                    | membership_upcoming | membership_expired | membership_frozen
                    | outside_hours | gym_closed | forbidden
checkin_source      : qr | manual_search | correction
checkout_source     : scanner_staff | manual_staff | system_auto | correction
session_status      : open | completed | auto_closed | voided
attendance_adj_kind : add_session | edit_times | close | void
difficulty          : beginner | intermediate | advanced
workout_status      : in_progress | completed | abandoned
pr_kind             : heaviest_weight | best_e1rm
lead_source         : website | walk_in | phone | whatsapp | referral | social | other
lead_type           : enquiry | free_trial
lead_status         : new | contacted | trial_scheduled | trial_done | converted | lost
audience            : all_members | staff | everyone
outbox_status       : queued | sending | sent | failed
```

## 3. Tenancy, settings and identity

### `gyms`
| Column | Type | Notes |
|---|---|---|
| id | uuid pk | |
| slug | citext unique not null | |
| name | text not null | "MuscleHub" |
| legal_name | text | Receipts |
| timezone | text not null default `'Asia/Kolkata'` | |
| currency | char(3) not null default `'INR'` | |
| address_line1, address_line2, locality, city, state, postal_code | text | Q-01 |
| country | char(2) default `'IN'` | |
| latitude, longitude | numeric(9,6) | JSON-LD geo |
| phone, whatsapp, email | text | |
| google_business_url, instagram_url, youtube_url | text | |
| created_at | timestamptz | |

### `gym_settings` (1:1, pk `gym_id`)
| Column | Type | Default | Ref |
|---|---|---|---|
| grace_days | smallint check 0–60 | 0 | C-07 |
| expiring_soon_days | smallint check 1–60 | 7 | A-12 |
| renewal_window_days | smallint check 1–180 | 30 | A-13 |
| checkin_early_minutes | smallint check 0–120 | 15 | A-05 |
| duplicate_scan_seconds | smallint check 10–600 | 60 | C-05 |
| receipt_prefix | text | `'RCP'` | A-15 |
| member_code_prefix | text | `'MH'` | C-13 |
| floor_area_sqm, zones_count | int | null | public stats |
| show_public_member_count | bool | false | |
| receipt_footer, receipt_show_legal_name, receipt_show_address, scanner_sounds_default, featured_plan_id | text / bool / bool / bool / uuid null | null / true / true / true / null | [Proposed] Columns for fields GYM-SETTINGS §3 lists but this table lacked; already in the `GymSettings` type [C-50] |
| updated_at, updated_by | | | audited |

### `gym_opening_hours` pk (`gym_id`, `weekday`)
`weekday smallint check 1–7` (ISO, Mon=1), `is_closed bool`, `opens_at time`, `closes_at time`, `check (is_closed or closes_at > opens_at)`. Since closing is after opening on the same date, overnight hours are impossible [C-04].

### `gym_hours_overrides` pk (`gym_id`, `date`)
Same columns plus `note text` (e.g., "Diwali"). Takes precedence over weekday hours.

### `gym_counters` pk (`gym_id`, `key`)
`key text` (`'member'`, `'receipt:2026-27'`), `value bigint not null`. Incremented with `update … set value = value + 1 returning value` inside the calling transaction (row lock serialises concurrent issuers). Guarantees gap-free sequences per gym.

### `profiles` pk `user_id` → `auth.users(id)` on delete cascade
`full_name text`, `avatar_path text`, `created_at`. Created by trigger on `auth.users` insert.

### `gym_staff` pk (`gym_id`, `user_id`, `role`)
`role app_role`, `is_active bool default true`, `invited_by uuid`, `created_at`. A user may hold several roles; permission = union.

### `permissions` pk `key text`; `role_permissions` pk (`role`, `permission_key`)
Seeded by migration. The matrix is in [AUTHORIZATION-AND-PERMISSIONS](AUTHORIZATION-AND-PERMISSIONS.md). Per-gym custom roles are Future (add `gym_id` to `role_permissions` then).

## 4. Members and QR

### `members`
| Column | Type | Notes |
|---|---|---|
| id | uuid pk | |
| gym_id | uuid fk | |
| member_seq | int not null | from `gym_counters('member')` |
| member_code | text not null | `MH-` + lpad(seq, 5, '0'); 6+ digits after 99,999 |
| user_id | uuid null fk `auth.users` | set at invite |
| invite_status | invite_status default `not_invited` | |
| full_name | text not null check length 2–120 | |
| phone | text null | E.164 (`+91XXXXXXXXXX`), check regex; null only after anonymisation: `check (phone is not null or anonymized_at is not null)` [MM-7, C-54] |
| email | citext null | |
| date_of_birth | date null | Q-05 |
| gender | text null check in (`female`,`male`,`non_binary`,`prefer_not_to_say`) | |
| emergency_contact_name, emergency_contact_phone | text | |
| address | text | |
| photo_path | text | `avatars` bucket |
| staff_notes | text | never exposed to the member |
| status | member_status default `active` | |
| joined_on | date not null default gym-local today | |
| lead_id | uuid null fk `leads` | |
| health_consent_at | timestamptz null | Q-04 |
| notification_prefs | jsonb not null default `'{"reminder_email": true, "announcement_email": true}'` | [NOTIFICATIONS](../05-features/NOTIFICATIONS.md) |
| is_test | bool not null default false | QA member for production smoke tests; excluded from all analytics and lists by default ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)) |
| anonymized_at | timestamptz null | A-19 |
| created_by, created_at, updated_at | | |

Constraints and indexes:
- `unique (gym_id, member_seq)`, `unique (gym_id, member_code)`
- `unique (gym_id, user_id) where user_id is not null`
- `unique (gym_id, email) where email is not null`
- Phone **not** unique (families share numbers); duplicates produce a UI warning.
- Search: `gin (gym_id, (to_tsvector('simple', full_name || ' ' || member_code || ' ' || phone)))` plus `pg_trgm` index on `full_name` for fuzzy matching.
- `(gym_id, status)`.

### `member_qr_credentials`
| Column | Type | Notes |
|---|---|---|
| id | uuid pk | |
| gym_id, member_id | fk | |
| token | text not null | `mh1_` + base64url(32 random bytes via `gen_random_bytes(32)`), 256 bits of entropy |
| is_active | bool default true | |
| created_at, created_by | | |
| revoked_at, revoked_by, revoke_reason | | |

- `unique (token)`; `unique (member_id) where is_active` (≤ 1 active [A-21]).
- **No SELECT policy** for any client role. The token is read only through `get_my_qr()` (member) and `staff_get_member_qr(member_id)` (print permission). Scanning passes the token *in*; it is never listed.
- Future hardening (if required): store `sha256(token)` for lookup and encrypt the token with Supabase Vault.

## 5. Memberships

### `membership_plans`
| Column | Type | Notes |
|---|---|---|
| id, gym_id | | |
| name | text not null | |
| description | text | |
| duration_unit | duration_unit | month for monthly/quarterly/half/annual/custom-months; day for custom-days |
| duration_value | int check > 0 | 1, 3, 6, 12, or custom |
| price | numeric(12,2) null check ≥ 0 | null = "ask at reception" (placeholder) |
| max_freeze_days | int default 0 | Q-06 |
| max_freeze_count | int default 0 | |
| is_public | bool default false | shown on website |
| is_active | bool default true | sellable |
| is_placeholder | bool default false | [CONTENT-PLACEHOLDERS](../02-brand/CONTENT-PLACEHOLDERS.md) |
| highlight | bool default false | "Most popular" (set by owner, not inferred) |
| features | text[] | Plan card bullets |
| sort_order | int | |

Plans are never deleted once sold (FK restrict); deactivate instead.

### `membership_plan_discounts`
`id`, `plan_id`, `label`, `kind discount_kind`, `value numeric(12,2)`, `is_active`. Preset discounts any seller may apply [A-22].

### `memberships`
| Column | Type | Notes |
|---|---|---|
| id, gym_id, member_id | | |
| plan_id | fk restrict | |
| plan_snapshot | jsonb not null | `{name, duration_unit, duration_value, price, max_freeze_days, max_freeze_count}` [A-20] |
| start_date | date not null | |
| end_date | date not null | computed once at sale ([A-01] / days) |
| effective_end_date | date not null | end_date + freezes + extensions + shifts; maintained only by adjustment functions |
| list_price | numeric(12,2) | snapshot price |
| discount_kind | discount_kind null | |
| discount_value | numeric(12,2) null | |
| discount_amount | numeric(12,2) not null default 0 | |
| discount_reason | text | required for custom discounts |
| final_price | numeric(12,2) not null check ≥ 0 | |
| renewed_from_id | uuid null fk memberships | renewal chain |
| cancelled_at, cancelled_by, cancel_reason | | [A-27] |
| sold_by, created_at | | |
| idempotency_key | uuid | `unique (gym_id, idempotency_key)` |

Constraints:
- `check (end_date >= start_date)`, `check (effective_end_date >= end_date)` (early unfreeze can reduce the effective end, but never below `end_date`).
- **No overlaps:** `exclude using gist (member_id with =, daterange(start_date, effective_end_date, '[]') with &&) where (cancelled_at is null)`.
- Indexes: `(gym_id, member_id, start_date desc)`, `(gym_id, effective_end_date) where cancelled_at is null` (expiring lists).
- `changed_from_id uuid null` → the membership a `plan_change` ended (C-98).
- No UPDATE grants. Changes go through functions that also write `membership_adjustments`.

### `membership_adjustments` (append-only)
| Column | Type | Notes |
|---|---|---|
| id, gym_id, membership_id | | |
| kind | adjustment_kind | |
| freeze_start, freeze_end | date null | for `freeze`, inclusive |
| related_adjustment_id | uuid null | `freeze_end_early` → the freeze it shortens; `shift` → the adjustment that caused it |
| days_delta | int not null | + extends, − shortens |
| reason | text not null | |
| previous_value, new_value | jsonb null | `plan_change`: plan, dates, days surrendered, reference price difference (C-98) |
| created_by, created_at | | |

### Derived status (SQL function, not a column)
`membership_status(m memberships, on_date date, grace int) returns text`:
1. `cancelled_at is not null` → `cancelled`
2. `on_date < start_date` → `upcoming`
3. exists active freeze covering `on_date` → `frozen`
4. `on_date <= effective_end_date` → `active`
5. `on_date <= effective_end_date + grace` → `grace`
6. else `expired`

`member_validity(member_id, on_date)` returns the governing membership and status. The member may enter iff status ∈ {active, grace}.

## 6. Payments

### `payments` (append-only)
| Column | Type | Notes |
|---|---|---|
| id, gym_id | | |
| member_id | fk not null | |
| membership_id | fk not null | v1: all money relates to a membership (Q-09 for add-ons) |
| kind | payment_kind | |
| amount | numeric(12,2) check > 0 | |
| method | payment_method null | required for payment/refund; null for reversal/waiver |
| paid_on | date not null | gym-local; payment ≤ today; backdating > 7 days needs owner |
| reference | text | UPI ref / bank UTR / cheque no |
| reverses_payment_id | uuid null fk payments | for `reversal`; `unique (reverses_payment_id)` |
| reason | text | required for refund, reversal, waiver |
| notes | text | staff-only |
| receipt_number | text null | for `payment` and `refund`; `unique (gym_id, receipt_number)` |
| recorded_by | uuid not null | |
| created_at | timestamptz | |
| idempotency_key | uuid not null | `unique (gym_id, idempotency_key)` |

Checks: `reversal ⇒ reverses_payment_id not null and amount = original.amount` (enforced in function); a reversal cannot itself be reversed.

Derived (view `membership_balances`):
```
paid     = Σ amount where kind='payment' and id not in (reversed ids)
refunded = Σ amount where kind='refund'
waived   = Σ amount where kind='waiver'
net_paid = paid − refunded
outstanding = greatest(final_price − net_paid − waived, 0)   -- 0 for cancelled memberships
overpaid    = greatest(net_paid + waived − final_price, 0)
payment_status = paid if outstanding=0 and overpaid=0; partial if 0<net_paid<due; unpaid if net_paid=0; overpaid
```
Index: `(gym_id, paid_on)`, `(gym_id, member_id, created_at desc)`, `(membership_id)`.

## 7. Attendance

### `scan_events` (append-only, bigint id)
`gym_id`, `scanned_at timestamptz default now()`, `actor_user_id`, `device_id uuid null`, `method scan_method`, `credential_id uuid null`, `member_id uuid null`, `result scan_result`, `session_id uuid null`, `override_reason text null`, `client_latency_ms int null`.
Index `(gym_id, scanned_at desc)`, `(member_id, scanned_at desc)`.

### `attendance_sessions`
| Column | Type | Notes |
|---|---|---|
| id, gym_id, member_id | | |
| gym_date | date not null | gym-local date of check-in |
| check_in_at | timestamptz not null | |
| check_in_source | checkin_source | |
| checked_in_by | uuid | staff |
| admitted_by_override | bool default false | |
| override_reason | text | required when override |
| check_out_at | timestamptz null | |
| check_out_source | checkout_source null | [C-25] |
| checked_out_by | uuid null | null for `system_auto` |
| auto_closed_at | timestamptz null | job wall-clock time [A-06] |
| status | session_status default `open` | |
| duration_seconds | int generated always as `(extract(epoch from (check_out_at - check_in_at)))::int` stored | |
| void_reason | text | |
| created_at, updated_at | | |

Constraints:
- `unique (member_id) where status = 'open'`: **at most one open session per member**.
- `check (check_out_at is null or check_out_at >= check_in_at)`
- `check ((status = 'open') = (check_out_at is null) or status = 'voided')`
- `check (status <> 'auto_closed' or check_out_source = 'system_auto')`
- `check (not admitted_by_override or override_reason is not null)`
Indexes: `(gym_id, gym_date)`, `(gym_id, status) where status='open'`, `(member_id, check_in_at desc)`.

Updates only via attendance functions (no direct UPDATE grant).

### `daily_attendance`: one credit per member per gym day [C-22]
pk **(`gym_id`, `member_id`, `gym_date`)**, `first_session_id uuid fk`, `first_check_in_at timestamptz`, `created_at`.
Inserted with `on conflict do nothing` in the same transaction as the first session. Deleted only by `attendance_correct()` when the last non-voided session of that day is voided (audited).
Index: `(gym_id, gym_date)`.

### `attendance_adjustments` (append-only)
`id`, `gym_id`, `session_id`, `kind attendance_adj_kind`, `before jsonb`, `after jsonb`, `reason text not null`, `actor_user_id`, `created_at`.

### `scanner_devices` (optional [A-28])
`id`, `gym_id`, `name`, `is_active`, `created_by`, `last_seen_at`.

## 8. Workouts

### `workout_categories`
`id`, `gym_id uuid null` (null = global library), `slug`, `name`, `description`, `image_path`, `sort_order`. Unique `(coalesce(gym_id, '00000000-0000-0000-0000-000000000000'), slug)`. Seeded: chest, back, shoulders, biceps, triceps, legs, abs-core, forearms, full-body.

### `exercises`
| Column | Type |
|---|---|
| id, gym_id (null = global) | |
| slug, name | text; unique per scope |
| category_id | fk workout_categories (primary category) |
| primary_muscle | text |
| secondary_muscles | text[] |
| equipment | text[] (controlled list: barbell, dumbbell, kettlebell, cable, machine, smith_machine, bodyweight, band, bench, pull_up_bar, ez_bar, trap_bar, medicine_ball, other) |
| difficulty | difficulty |
| mechanics | text check in (`compound`,`isolation`) |
| image_path | text null |
| video_url | text null (https; YouTube/Vimeo/storage) |
| instructions | jsonb (array of step strings) |
| default_sets, default_reps_min, default_reps_max, default_rest_seconds | smallint |
| breathing | text |
| common_mistakes | text[] |
| safety_notes | text[] |
| tracking_type | text check in (`weight_reps`,`reps_only`,`time`,`distance_time`) default `weight_reps` |
| is_published | bool |
| search | tsvector generated (name, muscles, equipment) + gin index |

`exercise_variations` pk (`exercise_id`, `variation_id`), `note`.
`exercise_favorites` pk (`member_id`, `exercise_id`), `created_at`.

### Templates and plans
- `workout_templates`: `id`, `gym_id`, `name`, `description`, `goal`, `est_minutes`, `created_by`, `owner_member_id uuid null` (a member's personal template), `is_library bool` (staff-published), `archived_at`.
- `workout_template_exercises`: `id`, `template_id`, `exercise_id`, `position`, `target_sets`, `target_reps_min`, `target_reps_max`, `target_weight_kg null`, `target_seconds null`, `rest_seconds`, `notes`. Unique `(template_id, position)`.
- `member_workout_plans`: `id`, `gym_id`, `member_id`, `name`, `assigned_by`, `starts_on`, `ends_on null`, `is_active`. `unique (member_id) where is_active`.
- `member_workout_plan_days`: `id`, `plan_id`, `day_index smallint` (rotation order), `weekday smallint null` (fixed-weekday schedules), `label` ("Push"), `template_id`.

### Logging
- `workout_sessions`: `id`, `gym_id`, `member_id`, `template_id null`, `plan_day_id null`, `gym_date`, `started_at`, `completed_at null`, `status workout_status`, `notes`, `client_id uuid unique`. `unique (member_id) where status='in_progress'`.
- `exercise_logs`: `id`, `workout_session_id`, `exercise_id`, `position`, `notes`, `client_id uuid unique`.
- `set_logs`: `id`, `exercise_log_id`, `set_number smallint`, `weight_kg numeric(6,2) null check ≥ 0`, `reps smallint null check 0–200`, `duration_seconds int null`, `distance_m int null`, `rpe numeric(3,1) null check 1–10`, `is_warmup bool`, `completed_at timestamptz null`, `client_id uuid unique`, `updated_at`.
- `personal_records`: `id`, `gym_id`, `member_id`, `exercise_id`, `kind pr_kind`, `value numeric(8,2)`, `reps smallint`, `set_log_id`, `achieved_at`, `superseded_at null`. `unique (member_id, exercise_id, kind) where superseded_at is null`. Maintained by trigger on `set_logs` completion [A-23]; warm-up sets excluded.

## 9. Progress, goals, achievements

- `body_metric_types`: `id`, `gym_id null`, `key`, `label`, `unit` (`kg`,`cm`,`%`), `sort_order`, `is_active`. Seeded: weight, body_fat, chest, waist, hips, neck, shoulders, arm_left, arm_right, forearm, thigh_left, thigh_right, calf.
- `body_metrics`: `id`, `gym_id`, `member_id`, `metric_type_id`, `value numeric(7,2) check > 0`, `measured_on date`, `recorded_by`, `note`, `created_at`. `unique (member_id, metric_type_id, measured_on)` (one value per type per day; re-entry upserts, audited).
- `member_goals` pk `member_id`: `weekly_workout_goal smallint default 3 check 1–7` [A-10], `target_weight_kg`, `goal_text`, `updated_at`.
- `achievements` (global catalogue): `key` pk, `name`, `description`, `category`, `icon`, `criteria jsonb`, `sort_order`.
- `member_achievements`: `id`, `member_id`, `achievement_key`, `earned_at`, `context jsonb`. `unique (member_id, achievement_key)`.

Streaks are **computed** by SQL functions from `daily_attendance` and `workout_sessions` ([STREAKS-AND-ACHIEVEMENTS](../05-features/STREAKS-AND-ACHIEVEMENTS.md)); no counters stored.

## 10. Leads, expenses, communications

- `leads`: `id`, `gym_id`, `full_name`, `phone`, `email citext`, `source lead_source`, `type lead_type`, `interested_plan_id null`, `preferred_time text`, `message text`, `status lead_status default 'new'`, `follow_up_on date`, `assigned_to uuid`, `converted_member_id uuid null`, `lost_reason`, `consent_at timestamptz not null` (website), `utm jsonb`, `ip_hash text`, `created_at`, `updated_at`. Index `(gym_id, status, follow_up_on)`, `(gym_id, phone)`.
- `lead_activities` (append-only): `id`, `lead_id`, `kind` (`note`,`call`,`status_change`,`email`), `body`, `from_status`, `to_status`, `actor_user_id`, `created_at`.
- `expense_categories`: `id`, `gym_id`, `name`, `is_active` (Q-11 defaults seeded).
- `expenses`: `id`, `gym_id`, `category_id`, `amount numeric(12,2) check > 0`, `spent_on date`, `method payment_method`, `vendor`, `reference`, `notes`, `attachment_path`, `recorded_by`, `created_at`, `updated_at`, `voided_at`, `voided_by`, `void_reason`. Editable by owner with audit trigger; reports exclude voided.
- `announcements`: `id`, `gym_id`, `title`, `body` (plain text/limited markdown), `audience`, `publish_at`, `expires_at`, `is_pinned`, `created_by`, `created_at`.
- `announcement_reads` pk (`announcement_id`, `user_id`), `read_at`.
- `notifications`: `id`, `gym_id`, `recipient_user_id`, `kind text`, `title`, `body`, `link`, `data jsonb`, `created_at`, `read_at`. Index `(recipient_user_id, read_at, created_at desc)`.
- `email_outbox`: `id`, `gym_id`, `to_email`, `template text`, `payload jsonb`, `status outbox_status`, `attempts smallint`, `last_error`, `dedupe_key text unique`, `created_at`, `sent_at`, `provider_message_id`.

## 11. Audit and jobs

- `audit_logs` (append-only, bigint id): `gym_id`, `occurred_at`, `actor_user_id` (null = system), `actor_roles app_role[]`, `action text` (`insert`/`update`/`delete`/domain verbs like `membership.freeze`), `entity_table`, `entity_id`, `before jsonb`, `after jsonb`, `reason`, `request_id uuid`. Index `(gym_id, occurred_at desc)`, `(entity_table, entity_id)`.
  Generic trigger `audit_row_change()` on: `members`, `memberships`, `membership_adjustments`, `payments`, `member_qr_credentials`, `attendance_sessions`, `attendance_adjustments`, `daily_attendance`, `gym_settings`, `gym_opening_hours`, `gym_hours_overrides`, `gym_staff`, `membership_plans`, `expenses`, `body_metrics` (updates only). Domain functions add a semantic row with `reason`.
- `job_runs`: `id bigint`, `job_name`, `started_at`, `finished_at`, `status` (`ok`/`error`), `rows_affected int`, `details jsonb`.

## 12. Phase 2 and Future tables (designed now, created in their phase)

> **2026-12-11:** the four trainer rows below (`trainers`, `trainer_assignments`, `trainer_notes`, `training_sessions`) are **superseded** by §15 (trainer clients, packages, bookings, ledger, shifts) [C-66…C-74]. They are kept here only as history.

| Table | Key columns | Phase |
|---|---|---|
| `trainers` | id, gym_id, user_id null, display_name, bio, specialties text[], certifications jsonb, photo_path, is_public, is_placeholder | 2 |
| `trainer_assignments` | id, gym_id, trainer_id, member_id, starts_on, ends_on, is_primary; `unique (member_id) where is_primary and ends_on is null` | 2 |
| `trainer_notes` | id, gym_id, member_id, trainer_id, body, visibility (`private`,`staff`,`member`), created_at | 2 |
| `training_sessions` | id, gym_id, trainer_id, member_id, scheduled_at, duration_min, status, notes | 2 |
| `progress_photos` | id, gym_id, member_id, storage_path, taken_on, pose (`front`,`side`,`back`,`other`), share_with_trainer bool default false, created_at | 2 |
| `foods` | id, gym_id null, name, serving_desc, kcal, protein_g, carbs_g, fat_g, fiber_g, source | 2 |
| `food_logs` | id, member_id, logged_on, meal (`breakfast`…), food_id null, custom_name, quantity, kcal, macros | 2 |
| `water_logs` | id, member_id, logged_on, ml | 2 |
| `nutrition_targets` | member_id pk, kcal, protein_g, carbs_g, fat_g, water_ml, set_by | 2 |
| `nutrition_plans`, `nutrition_plan_items` | plan per member, items per meal/day | 2 |
| `challenges`, `challenge_participants` | id, gym_id, name, metric, starts_on, ends_on, rules jsonb; participant progress | 2 |
| `testimonials` | id, gym_id, member_id null, name, quote, photo_path, consent_at not null, is_published | 2 |
| `blog_posts` | id, gym_id, slug, title, excerpt, body_mdx, cover_path, author, published_at, seo jsonb | 2 |
| `organizations` (+ `gyms.organization_id`) | id, name | Future |

## 13. Key query patterns

| Need | Query basis |
|---|---|
| Currently inside | `attendance_sessions where gym_id=$1 and status='open'` (partial index) |
| Today's unique visitors | `count(*) from daily_attendance where gym_id=$1 and gym_date=$today` |
| Sessions today | `count(*) from attendance_sessions where gym_id=$1 and gym_date=$today and status<>'voided'` |
| Expiring soon | memberships with `effective_end_date between today and today+N`, not cancelled, and no later non-cancelled membership for the member |
| Active members on date d | distinct members with a membership whose status on d ∈ {active, grace} |
| Monthly revenue | `payments` kind=payment not reversed, minus kind=refund, grouped by `date_trunc('month', paid_on)` |
| Member search | trigram + tsvector, limit 20 |

## 14. Transactions and locking

| Operation | Isolation and locks |
|---|---|
| `create_member` | Lock `gym_counters('member')` row → insert member → insert QR credential → audit. One transaction. |
| `sell/renew_membership` | `pg_advisory_xact_lock(hashtext('member:'||member_id))` → compute dates → insert (exclusion constraint is the final guard) → optional first payment → outbox email. |
| `freeze/extend/cancel` | Advisory lock on member → insert adjustment → update `effective_end_date` of target and shift successors in date order → audit. |
| `record_payment` | Advisory lock on membership → compute outstanding → reject overpay unless permitted → lock receipt counter → insert. |
| `attendance_scan/check_in/check_out` | Advisory lock on member → duplicate window check → state machine → inserts. The partial unique index and the `daily_attendance` PK are the final guards. |
| `auto_checkout_due_sessions` | `for update skip locked` on open sessions due → update in batches of 500. |

## 15. Stage A schema: identity, trainers, packages, bookings, ledger, staff attendance (2026-12-11) [Proposed]

> Designed for C-66…C-77. **Design only**: no tables, migrations or Supabase objects exist [C-31]. Conventions in §0 apply (uuid PKs, `gym_id` on every tenant row, indexes start with `gym_id`, `SECURITY DEFINER` RPCs for writes, append-only where marked). Money in paise (SA-08). Retention periods are proposals pending the DPDP legal review (Q-04).

### 15.1 Mapping the brief's entity list

| Brief entity | Decision | Why |
|---|---|---|
| gyms | Keep §3 `gyms` | — |
| users | `auth.users` (identity) | Supabase-owned; never referenced by username |
| user_profiles | **Rename** §3 `profiles` → `user_profiles`; add `username`, `display_name` | C-69 |
| gym_memberships | **Do not create under this name.** The person-at-a-gym record is §4 `members` (member) and `gym_staff` (staff). | "Gym Membership" is the access product (`memberships`) [C-74]; a second table with that name would invite exactly the confusion C-74 forbids |
| gym_staff, roles, permissions | Keep §3 (`gym_staff`, `app_role`, `permissions`, `role_permissions`); add `admin` to `app_role` only if Q-18 says yes; Super admin is platform-level (`platform_admins`) | C-72, Q-26 |
| trainers | New `trainers` (replaces §12 row) | C-66 |
| trainer_availability, trainer_shifts | New, plus `trainer_time_off` | Figma 07 (PT hours within owner limits; floor shift set by owner) |
| trainer_clients | New (replaces `trainer_assignments`) | Relationship with history |
| trainer_attendance | New `trainer_attendance_sessions` (separate from member `attendance_sessions`) | Member credit/validity rules don't apply to shifts; keeps member reports clean |
| categories, templates, prices | New `package_categories`, `package_templates`, `package_prices` | C-68, C-73; price history |
| trainer_packages | New (purchased instance) | — |
| package_purchase_requests | New | C-68, C-73 |
| package_session_ledger | New, append-only | ADR-004 |
| bookings, booking_status_history, booking_cancellations, session_records | New (+ `booking_participants` for Buddy) | C-70, C-71 |
| exercises, workout_plans, plan exercises, workout_sessions, workout_logs | Keep §8 (`exercises`; `member_workout_plans` → **rename `workout_plans`** with `owner_member_id`; plan exercises via `member_workout_plan_days` + `workout_template_exercises`; `workout_sessions`; logs = `exercise_logs` + `set_logs`) | Already designed |
| member preferences | New `member_workout_preferences` | Log sharing with trainers (Figma "Logs not shared") |
| — | New `plan_recommendations` | C-67 |
| payments | Keep §6, add `purchase_request_id` | One money table |
| payment_records | **Merge into `payments`** | `payments` already is the immutable record |
| payment_reversals | **Merge into `payments`** (`kind = 'reversal'`, `reverses_payment_id`) | Existing append-only design; one place to sum |
| attendance_sessions | Keep §7 (members) | — |
| qr_tokens | New `qr_credentials` (secrets, replaces `member_qr_credentials`) + `qr_code_uses` (replay log) | C-76, ADR-006 |
| attendance_events | Keep §7 `scan_events` (add `subject_kind`) | Same purpose |
| correction requests | New `attendance_correction_requests` | Trainer requests; owner reviews |
| notifications, notification_preferences | Keep `notifications`; **new `notification_preferences`** (per user) replaces `members.notification_prefs` | Trainers need preferences too |
| audit_logs | Keep §11 | — |
| gym_expenses | Keep §10 `expenses` (name unchanged) | Already designed |
| uploaded_files | New registry | Storage orphan sweep, ownership checks |

### 15.2 New enums

```sql
app_role               : owner | receptionist | trainer        -- + admin if Q-18 approved
account_status         : pending_approval | active | suspended | inactive
trainer_client_status  : active | ended
package_format         : single | buddy
request_status         : awaiting_payment | paid | expired | cancelled
package_status         : active | completed | expired | cancelled
ledger_entry_kind      : grant | debit_completed | debit_late_cancel | debit_no_show | reversal | adjustment
booking_status         : pending | confirmed | declined | expired | withdrawn
                       | completed | no_show | cancelled_early | cancelled_late
                       | cancelled_by_trainer | cancelled_by_gym
cancel_actor_kind      : member | trainer | staff | system
subject_kind           : member | trainer
recommendation_status  : pending | accepted | declined | expired | withdrawn
correction_status      : pending | approved | rejected
```

### 15.3 Identity

**`user_profiles`** (rename of `profiles`) · PK `user_id` → `auth.users(id)` on delete cascade
| Column | Type | Notes |
|---|---|---|
| display_name | text not null check length 1–80 | shown in UI; free text [C-69] |
| username | citext not null **unique** | `check (username ~ '^[a-z][a-z0-9._]{2,29}$' and username !~ '\.\.' and username !~ '[._]$')` (base rule confirmed; first-letter, `..`, trailing rules SA-10) |
| username_changed_at | timestamptz | |
| avatar_path | text null | private bucket |
| created_at, updated_at | timestamptz | |
Permissions: self read/update display name and avatar; username only through `change_username()`; staff read display name + username of people at their gym (via `gym_people` view). Retention: life of account; anonymised with the member [A-19].

**`username_history`** (append-only) · PK `id` · FK `user_id`, `changed_by`, `approved_by` → users
Columns: `old_username citext`, `new_username citext`, `reason text`, `changed_at`. Index `(user_id, changed_at desc)`, `(old_username)`. Retention: 2 years [Proposed]. Read: owner/admin (audit), self.

**`username_reservations`** · PK `username citext` · `released_at timestamptz` (old name + 30 days, SA-10), `reserved_for_user_id`. `change_username()` refuses a reserved name unless it is the same user.

**`username_change_requests`** · PK `id` · FK `user_id`, `decided_by`
Columns: `requested_username citext`, `status (pending|approved|rejected|cancelled)`, `reason`, `requested_at`, `decided_at`. `unique (user_id) where status = 'pending'`. Trainers: owner/admin decides. Members: auto-approved unless Q-19 says otherwise.

**`platform_admins`** · PK `user_id` · `granted_by`, `granted_at` · Super admin (platform operator) for support and gym provisioning only; every action audited; no RLS bypass in app paths (Q-26).

### 15.4 Trainers

**`trainers`** · PK `id` · FK `gym_id`, `user_id` → auth.users (not null), `approved_by`
| Column | Type | Notes |
|---|---|---|
| status | account_status default `pending_approval` | Figma: pending approval, suspended, inactive |
| specialties | text[] | |
| bio | text check length ≤ 600 | |
| certifications | jsonb | `[{name, issuer, year, file_id}]`; files in `uploaded_files` |
| photo_path | text | |
| is_public, is_placeholder | bool | website [TR-6] |
| approved_at, suspended_at, suspended_reason, deactivated_at, deactivated_reason | | audited |
Unique `(gym_id, user_id)`. Index `(gym_id, status)`. A trainer also has a `gym_staff` row with role `trainer`; `trainers` holds the profile and status. Read: staff of the gym; public fields via `public_trainers()` when `is_public`. Write: owner/admin; trainer edits own bio/specialties/photo. Retention: kept after deactivation (history of bookings references it).

**`trainer_clients`** · PK `id` · FK `gym_id`, `trainer_id`, `member_id`, `assigned_by`, `ended_by`
Columns: `status trainer_client_status`, `is_primary bool`, `started_on date`, `ended_on date null`, `end_reason`. Unique `(trainer_id, member_id) where status = 'active'`; `unique (member_id) where is_primary and status = 'active'`. Index `(gym_id, trainer_id, status)`, `(member_id)`. Drives `is_trainer_of(member, gym)` for RLS. A relationship is also created automatically when a package naming that trainer is activated [Proposed]. Ending it revokes trainer access immediately (TR-1).

**`trainer_availability`** (weekly PT hours) · PK `id` · FK `gym_id`, `trainer_id`, `approved_by`
Columns: `weekday smallint 1–7`, `starts_at time`, `ends_at time`, `effective_from date`, `effective_to date null`, `status (proposed|approved)`. `check (ends_at > starts_at)`. Exclusion: no overlapping approved ranges per trainer, weekday and effective period. Trainer proposes within owner limits; owner/admin approves (Figma: "PT hours are proposed by Kavya within your limits").

**`trainer_shifts`** (planned floor shifts, set by owner/admin) · PK `id` · FK `gym_id`, `trainer_id`, `created_by`
Columns: `shift_date date`, `starts_at timestamptz`, `ends_at timestamptz`, `note`. Exclusion per trainer on `tstzrange`. Index `(gym_id, shift_date)`.

**`trainer_time_off`** · PK `id` · FK `gym_id`, `trainer_id`, `decided_by` · `starts_on`, `ends_on`, `reason`, `status (pending|approved|rejected|cancelled)`. Approved time off blocks new slots; existing confirmed bookings in the range must be resolved (trainer cancels → no credit used) before approval.

**`trainer_attendance_sessions`** · PK `id` · FK `gym_id`, `trainer_id`, `shift_id null`, `checked_in_by`, `checked_out_by`
Columns: `gym_date`, `check_in_at`, `check_out_at null`, `check_in_source (qr|manual_staff|correction)`, `check_out_source (scanner_staff|manual_staff|system_auto|correction)`, `status (open|completed|auto_closed|voided)`. `unique (gym_id, trainer_id) where status = 'open'` (one active session per person per gym, C-76). Index `(gym_id, gym_date)`, `(trainer_id, check_in_at desc)`. Auto-close at gym closing time (same rule as members). Retention: 7 years [Proposed] (employment records; confirm with Q-04/legal).

**`attendance_correction_requests`** · PK `id` · FK `gym_id`, `requested_by`, `decided_by`, `member_session_id null`, `trainer_session_id null`
Columns: `subject_kind`, `requested_change jsonb`, `reason text not null`, `status correction_status`, `decided_at`, `decision_note`. Approval applies the change through `attendance_correct()` / `trainer_attendance_correct()` and writes `attendance_adjustments` + audit.

### 15.5 Trainer packages

**`package_categories`** · PK `id` · FK `gym_id` · `name`, `slug`, `color_token`, `sort_order`, `is_active`. Unique `(gym_id, slug)`.

**`package_templates`** (catalogue) · PK `id` · FK `gym_id`, `category_id`, `created_by`, `deactivated_by`
| Column | Type | Notes |
|---|---|---|
| name | text | "Strength · Single 12" |
| format | package_format | single / buddy |
| sessions_count | smallint check 1–200 | |
| session_minutes | smallint check 15–180 | |
| validity_months | smallint check 1–24 | calendar months [C-09 style]; Q-22 |
| is_active | bool default true | |
| deactivated_at | timestamptz null | starts the 24 h clock for waiting requests [C-73] |
| trainer_scope | uuid[] null | null = any trainer of the category |
| sort_order | int | |
Unique `(gym_id, name)`. Never deleted once sold (FK restrict). Write: owner/admin only (`packages.manage`). Read: staff; members only active + priced; trainers read-only.

**`package_prices`** (history) · PK `id` · FK `gym_id`, `template_id`, `set_by`
Columns: `price_paise bigint check (price_paise >= 0)`, `valid_from timestamptz`, `valid_to timestamptz null`. Exclusion: no overlapping validity per template. A template with no current price is **not purchasable** and hidden from members (Figma: "2 unpriced packages are hidden"). Write: owner/admin only [C-72].

**`package_purchase_requests`** · PK `id` · FK `gym_id`, `template_id`, `trainer_id`, `member_id`, `partner_member_id null` (Buddy), `created_by`
| Column | Type | Notes |
|---|---|---|
| status | request_status default `awaiting_payment` | |
| price_paise | bigint | snapshot of the current price at request time |
| template_snapshot | jsonb | name, format, sessions, minutes, validity |
| expires_at | timestamptz null | set to `template.deactivated_at + 24 h` on deactivation [C-73]; general unpaid-request expiry is Q-22 |
| paid_payment_id | uuid null fk payments | |
| cancelled_at, cancelled_by, cancel_reason | | |
| idempotency_key | uuid | `unique (gym_id, idempotency_key)` |
Rules: insert only when the template is active and priced; `unique (member_id, template_id) where status = 'awaiting_payment'` (no duplicate open requests). Index `(gym_id, status, expires_at)`. Member reads own; reception reads all awaiting payment; trainer reads requests naming them (no price editing).

**`trainer_packages`** (purchased instance) · PK `id` · FK `gym_id`, `purchase_request_id unique`, `template_id`, `trainer_id`, `member_id`, `partner_member_id null`
Columns: `format`, `sessions_total smallint`, `session_minutes`, `price_paise`, `starts_on date`, `expires_on date`, `status package_status`, `activated_at`, `activated_by`, `completed_at null`, `expired_at null`. Index `(gym_id, member_id, status)`, `(gym_id, trainer_id, status)`, `(gym_id, expires_on) where status = 'active'`. Created only by `record_package_payment()` in the same transaction as the payment and the `grant` ledger row. **Never edited to reset or renew** [C-73]: a renewal is a new request and a new package. Retention: 7 years with the payment [Proposed].

**`package_session_ledger`** (append-only, ADR-004) · PK `id` · FK `gym_id`, `trainer_package_id`, `member_id`, `booking_id null`, `reverses_entry_id null`, `actor_user_id null`
Columns: `entry_kind`, `delta smallint check (delta <> 0)`, `reason text`, `occurred_at`, `idempotency_key uuid`.
Constraints: `unique (booking_id, member_id) where entry_kind in ('debit_completed','debit_late_cancel','debit_no_show')` (one debit per booking per participant: exactly once); `unique (reverses_entry_id)`; `unique (gym_id, idempotency_key)`; `check ((entry_kind = 'grant') = (delta > 0) or entry_kind in ('reversal','adjustment'))`. View `package_balances(trainer_package_id, granted, used, balance, reserved_by_confirmed, available)`. No UPDATE/DELETE grants. Retention: life of the package + 7 years.

### 15.6 Bookings

**`bookings`** · PK `id` · FK `gym_id`, `trainer_id`, `trainer_package_id`, `requested_by`
| Column | Type | Notes |
|---|---|---|
| starts_at, ends_at | timestamptz | `check (ends_at > starts_at)` |
| gym_date | date | gym-local date of `starts_at` |
| status | booking_status default `pending` | |
| request_note | text ≤ 300 | |
| decided_at, decided_by, decline_reason | | trainer decision |
| suggested_starts_at | timestamptz null | "Suggest another time" |
| expires_at | timestamptz | `starts_at − 2 h` (SA-11) |
| idempotency_key | uuid | `unique (gym_id, idempotency_key)` |
| created_at, updated_at | | |
Constraints: **`exclude using gist (trainer_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status = 'confirmed')`**. Index `(gym_id, trainer_id, starts_at)`, `(gym_id, status, expires_at) where status = 'pending'`, `(gym_id, gym_date)`.

**`booking_participants`** · PK (`booking_id`, `member_id`) · `gym_id`, `starts_at`, `ends_at`, `status` (denormalised from the booking by trigger so the constraint can be on this table) · **`exclude using gist (member_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status = 'confirmed')`** — no member is in two confirmed sessions at once, Single or Buddy.

**`booking_status_history`** (append-only) · PK `id` · FK `booking_id`, `actor_user_id null` · `from_status`, `to_status`, `reason`, `occurred_at`, `source (member_app|trainer_portal|admin|system)`. Index `(booking_id, occurred_at)`. Retention: same as the booking.

**`booking_cancellations`** (0..1 per booking) · PK `booking_id` · FK `cancelled_by null` · `actor_kind cancel_actor_kind`, `cancelled_at timestamptz`, `hours_before numeric(6,2)`, `credit_used bool`, `ledger_entry_id null`, `reason text not null`. `credit_used = (actor_kind = 'member' and hours_before < 12)` computed by `cancel_booking()` at server time [C-71].

**`session_records`** (0..1 per booking, completed or no-show) · PK `booking_id` · FK `recorded_by`, `member_attendance_session_id null` · `outcome (completed|no_show)`, `recorded_at`, `trainer_note text`, `note_visibility (private|member)`. Retention: as booking.

### 15.7 Workouts additions

- **`workout_plans`** (rename of `member_workout_plans`): add `owner_member_id` (not null), `source (self|library|recommendation)`, `recommendation_id null`. Unique `(owner_member_id) where is_active` stays. Only the member (or owner on request) can activate or archive [C-67].
- **`plan_recommendations`** · PK `id` · FK `gym_id`, `trainer_id`, `member_id`, `template_id`, `resulting_plan_id null` · `status recommendation_status`, `message`, `expires_at` (14 days, Figma), `decided_at`. Unique `(trainer_id, member_id, template_id) where status = 'pending'`. Accepting copies the template into a new member-owned plan; the member's current plan is archived only if the member chooses "replace".
- **`member_workout_preferences`** · PK `member_id` · `share_logs_with_trainers bool default false` [Proposed default: off, privacy first], `weekly_goal`, `updated_at`. `is_trainer_of` grants read of logs only when sharing is on.

### 15.8 Payments, QR, notifications, files

- **`payments`** (§6): add `purchase_request_id uuid null fk package_purchase_requests`; `membership_id` becomes nullable; `check (num_nonnulls(membership_id, purchase_request_id) = 1)`. Receipts and append-only rules unchanged. PT revenue = payments with `purchase_request_id`.
- **`qr_credentials`** (replaces `member_qr_credentials`): `id`, `gym_id`, `subject_kind`, `member_id null`, `trainer_id null`, `secret bytea` (32 bytes, never selectable by clients; delivered by `get_my_qr_secret()` once per device sign-in), `is_active`, `created_at`, `revoked_at`, `revoked_by`, `revoke_reason`. `check (num_nonnulls(member_id, trainer_id) = 1 and subject_kind matches)`; `unique (gym_id, member_id) where is_active`; same for trainer.
- **`qr_code_uses`**: PK (`credential_id`, `time_step bigint`), `used_at`, `scan_event_id`. Prune rows older than 1 day (job).
- **`scan_events`**: add `subject_kind`, `trainer_id null`; results add `qr_expired`, `qr_replayed`, `wrong_qr_kind`.
- **`notification_preferences`** · PK (`user_id`, `gym_id`, `kind`) · `in_app bool`, `email bool`. Defaults by kind; transactional kinds (booking decisions, receipts) cannot be disabled in-app.
- **`uploaded_files`** · PK `id` · FK `gym_id`, `owner_user_id` · `bucket`, `path unique`, `mime`, `size_bytes`, `purpose (avatar|certification|exercise_media|expense_attachment|other)`, `created_at`, `deleted_at`. Orphan sweep deletes objects not in this table after 7 days.

### 15.9 Relationship diagram

```mermaid
erDiagram
  GYMS ||--o{ GYM_STAFF : employs
  GYMS ||--o{ MEMBERS : registers
  AUTH_USERS ||--|| USER_PROFILES : has
  AUTH_USERS ||--o{ GYM_STAFF : "holds role"
  AUTH_USERS ||--o{ MEMBERS : "signs in as"
  AUTH_USERS ||--o{ TRAINERS : "is"
  USER_PROFILES ||--o{ USERNAME_HISTORY : records
  TRAINERS ||--o{ TRAINER_CLIENTS : coaches
  MEMBERS ||--o{ TRAINER_CLIENTS : "coached by"
  TRAINERS ||--o{ TRAINER_AVAILABILITY : offers
  TRAINERS ||--o{ TRAINER_SHIFTS : works
  TRAINERS ||--o{ TRAINER_ATTENDANCE_SESSIONS : "checks in"
  PACKAGE_CATEGORIES ||--o{ PACKAGE_TEMPLATES : groups
  PACKAGE_TEMPLATES ||--o{ PACKAGE_PRICES : "priced by owner"
  PACKAGE_TEMPLATES ||--o{ PACKAGE_PURCHASE_REQUESTS : "requested as"
  PACKAGE_PURCHASE_REQUESTS ||--o| PAYMENTS : "paid by"
  PACKAGE_PURCHASE_REQUESTS ||--o| TRAINER_PACKAGES : activates
  TRAINER_PACKAGES ||--o{ PACKAGE_SESSION_LEDGER : "balance from"
  TRAINER_PACKAGES ||--o{ BOOKINGS : "used by"
  BOOKINGS ||--|{ BOOKING_PARTICIPANTS : includes
  BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : logs
  BOOKINGS ||--o| BOOKING_CANCELLATIONS : "may have"
  BOOKINGS ||--o| SESSION_RECORDS : "ends in"
  BOOKINGS ||--o{ PACKAGE_SESSION_LEDGER : "debits once"
  MEMBERS ||--o{ MEMBERSHIPS : "gym access"
  MEMBERSHIPS ||--o{ PAYMENTS : "paid by"
  MEMBERS ||--o{ WORKOUT_PLANS : owns
  TRAINERS ||--o{ PLAN_RECOMMENDATIONS : suggests
  PLAN_RECOMMENDATIONS ||--o| WORKOUT_PLANS : "accepted as"
  MEMBERS ||--o{ ATTENDANCE_SESSIONS : visits
  QR_CREDENTIALS ||--o{ QR_CODE_USES : "replay log"
  MEMBERS ||--o| QR_CREDENTIALS : "member QR"
  TRAINERS ||--o| QR_CREDENTIALS : "staff QR"
```

### 15.10 Transactions and locking (additions to §14)

| Operation | Isolation and locks | Final guard |
|---|---|---|
| `change_username` | Transaction; check reservation; update profile; insert history | `unique (username)` on citext |
| `request_package` | Transaction; template active + priced check with `for share` on template | Partial unique open request |
| `deactivate_package_template` | Transaction; set `is_active = false`, `deactivated_at = now()`; set `expires_at = now() + 24 h` on its awaiting requests | — |
| `record_package_payment` | Advisory lock on request; re-check status, expiry and price; insert payment (receipt counter lock), package, `grant` ledger row, trainer-client link | Request status transition + `trainer_packages.purchase_request_id` unique + idempotency key |
| `request_booking` | Transaction; package active, `available > 0`, slot inside approved availability, booking window | — (pending may overlap) |
| `confirm_booking` | Advisory lock `trainer:<id>`; `for update` on package; re-check available credit; update status; history | Exclusion constraints (trainer and participants) |
| `cancel_booking` / `mark_no_show` / `complete_booking` | `for update` on booking; status check; policy at `now()`; ledger debit | Ledger unique debit per booking |
| `expire_pending_bookings` / `expire_purchase_requests` | `for update skip locked`, batches of 500 | Status transition check |
| `trainer_scan` | Advisory lock `trainer:<id>`; HMAC + step; insert `qr_code_uses`; state machine | `qr_code_uses` PK; open-session partial unique |

## 16. Stage B relationship review (2026-12-11) [Proposed, SA-08 and SA-16]

Review of §0–§15 against the Stage B checklist. Nothing here has been run against a database; no migration exists. Items marked **Fix** change the design once SA-08/SA-16 are approved; until then the earlier sections are knowingly superseded by this one.

### 16.1 Findings

| # | Area | Finding | Fix |
|---|---|---|---|
| 1 | **Money** | §3–§11 use `numeric(12,2)` rupees; §15 and the app contracts (C-50) use integer paise. `payments` would hold both kinds. | **Fix (SA-08):** all money is `bigint` paise, column names end in `_paise` (16.2). |
| 2 | Identity | `user_profiles.username` is `not null`, but the profile row is created by the trigger on `auth.users` insert, before the person picks a username. | **Fix:** `username citext null unique` (Postgres allows many nulls under a unique index) plus the same check constraint; the app gates every experience behind a "choose username" step until it is set; RPCs that need a username refuse without one. |
| 3 | Cross-gym integrity | FKs such as `bookings.trainer_id → trainers(id)` do not stop a row at gym A pointing at a trainer at gym B. | **Fix:** add `unique (gym_id, id)` to every tenant parent and use **composite FKs** `(gym_id, x_id) references x(gym_id, id)` for tenant-to-tenant links (`bookings`, `booking_participants`, `trainer_clients`, `trainer_packages`, `package_purchase_requests`, `package_session_ledger`, `memberships`, `payments`, `attendance_sessions`, `trainer_attendance_sessions`, `plan_recommendations`). |
| 4 | Referential integrity | `package_templates.trainer_scope uuid[]` cannot carry an FK. | **Fix:** join table `package_template_trainers` pk (`template_id`, `trainer_id`), `gym_id`, composite FKs. No rows = any trainer of the category. |
| 5 | Gym isolation (RLS) | Child tables without `gym_id` (`booking_status_history`, `booking_cancellations`, `session_records`, `booking_participants` has it) need a join in every RLS policy. | **Fix:** add `gym_id not null` (copied from the booking) so policies and indexes filter directly. `exercise_logs` / `set_logs` stay keyed through `workout_sessions` (member-owned, low risk). |
| 6 | Duplicate entities | Old names remain in §1–§12: `profiles`, `member_qr_credentials`, `member_workout_plans`, `trainer_assignments`, `training_sessions`, `members.notification_prefs`. | Replaced per §15.1: `user_profiles`, `qr_credentials` + `qr_code_uses`, `workout_plans`, `trainer_clients`, `bookings`, `notification_preferences`. Migrations create only the new names. |
| 7 | Missing indexes | Ledger balance view and schedules lack supporting indexes. | **Fix:** `package_session_ledger (trainer_package_id, occurred_at)`, `(gym_id, member_id)`; `booking_participants (gym_id, member_id, starts_at)`; `payments (purchase_request_id) where purchase_request_id is not null`; `trainer_clients (member_id, trainer_id) where status = 'active'` (for `is_trainer_of`); `trainer_attendance_sessions (gym_id, gym_date)`; `attendance_correction_requests (gym_id, status)`; `plan_recommendations (gym_id, member_id, status)`. |
| 8 | Missing unique keys | Notification rows can be created twice by a retried job. | **Fix:** `notifications.dedupe_key text null`, `unique (recipient_user_id, dedupe_key) where dedupe_key is not null` (e.g. `booking:<id>:confirmed`). |
| 9 | ID types | All `uuid` except `audit_logs`, `scan_events`, `job_runs` (`bigint identity`), `permissions.key` and `achievements.key` (text). | Consistent. `qr_code_uses.scan_event_id` must be `bigint` to match `scan_events`. |
| 10 | Timestamps and time zone | All instants `timestamptz` (stored UTC). Gym-local dates (`gym_date`, `paid_on`, `spent_on`) are computed with `gym_settings.timezone` (`Asia/Kolkata`) at write time. `trainer_availability` uses wall-clock `time` + weekday, interpreted in the gym time zone. | Consistent. The 12 h rule is an interval (`starts_at - now() >= interval '12 hours'`); exactly 12 h uses no credit. India has no daylight saving, but the code must not assume that. |
| 11 | Soft deletion and retention | Money, attendance, ledger and history tables are append-only; catalogue rows are deactivated, never deleted once used (FK `restrict`); members are anonymised (A-19); `uploaded_files.deleted_at`. Booking, ledger and payment retention periods are not set. | Retention periods go to the DPDP/legal review (Q-04). Until then: keep. |
| 12 | Payments consistency | PT payments must equal the request's price snapshot; partial PT payments undefined. | `record_package_payment` checks `amount_paise = request.price_paise` (SA-15, owner decision). |
| 13 | Session credits | `available = Σ delta − confirmed future bookings`; confirmation reserves, so later debits never go below zero. Adjustments could. | `ledger_adjust()` refuses an adjustment that would make the balance negative. Buddy shared balance per Q-20. |
| 14 | Booking concurrency | Exclusion constraints on `bookings` (trainer) and `booking_participants` (member), advisory lock `trainer:<id>` on confirm; participant status copied by trigger in the same transaction. | Sound. Add a pgTAP test that confirms two overlapping bookings from two sessions at once and expects exactly one success. |
| 15 | Audit coverage | §11's trigger list predates §15. | **Fix:** add `audit_row_change()` to `user_profiles` (username only), `username_change_requests`, `gym_staff`, `trainers`, `trainer_clients`, `trainer_availability`, `trainer_shifts`, `trainer_time_off`, `trainer_attendance_sessions`, `attendance_correction_requests`, `package_templates`, `package_prices`, `package_purchase_requests`, `trainer_packages`, `bookings` (status changes also in `booking_status_history`), `qr_credentials`, `plan_recommendations`. |
| 16 | Session record for Buddy | `session_records.member_attendance_session_id` holds one member's visit. | Keep for Single; for Buddy, link visits through `booking_participants` (add `attendance_session_id null`). Depends on Q-20. |
| 17 | Trainer leaves | No path to move active packages to another trainer. | Q-28 (owner). If "transfer" is chosen: `transfer_trainer_package()` (owner only, audited, member notified; ledger unchanged). |

### 16.2 Money rules [SA-08]

- **Storage:** `bigint` paise, never negative (`check (x_paise >= 0)`, payments `> 0` with the sign carried by `kind`). No `numeric`, `float` or `money` types for money.
- **Columns renamed:** `membership_plans.price` → `price_paise` (null = "ask at reception"); `membership_plan_discounts.value` → split into `percent_bp smallint null` (basis points, 1 % = 100) and `amount_paise bigint null`, `check (num_nonnulls(percent_bp, amount_paise) = 1)`; `memberships.list_price`, `discount_amount`, `final_price` → `*_paise`, `discount_value` → `discount_percent_bp` / `discount_amount_paise` as above; `payments.amount` → `amount_paise`; `expenses.amount` → `amount_paise`; `plan_snapshot.price` → `price_paise`. §15 columns already use paise.
- **Rounding:** percentage discounts round **half up to the nearest paisa** once, at sale (matches C-52); stored results are never recomputed.
- **Conversion happens only at the edges:** input forms parse rupees (`"1,499.50"`) into paise on the server (Zod schema), and display formats paise with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` in `src/lib/format/money`. Business logic, SQL functions and reports work in paise only.
- **Non-money decimals stay `numeric`:** weights, body metrics, RPE, coordinates.

### 16.3 New and changed objects (summary)

| Object | Change |
|---|---|
| `package_template_trainers` | New join table (finding 4) |
| `user_profiles.username` | Nullable until onboarding (finding 2) |
| `booking_status_history`, `booking_cancellations`, `session_records` | Add `gym_id` (finding 5) |
| `notifications.dedupe_key` | New, partial unique (finding 8) |
| `booking_participants.attendance_session_id` | New, nullable (finding 16) |
| Every tenant parent | `unique (gym_id, id)` for composite FKs (finding 3) |
| Money columns | `_paise bigint` (16.2) |

## 17. Additions for decisions made after Stage B (2026-12-23) [Proposed]

> The frontend now relies on rules that §1–§16 don't store. **Design only**: nothing here exists in a database [C-31]. §0 conventions apply. Order and policies: [BACKEND-IMPLEMENTATION-PLAN](BACKEND-IMPLEMENTATION-PLAN.md).

### 17.1 Changes to existing definitions

| Object | Change | Why |
|---|---|---|
| `members.email` | `not null` until anonymised: `check (email is not null or anonymized_at is not null)` | C-87 |
| `members.phone` | Optional. Drop the §4 check that required it; keep the E.164 format check | C-87 supersedes MM-3 |
| `members.invite_status` | Remove. Members get a temporary password, not an invite | C-86 |
| `account_status` | Add `invited` and `setup_incomplete` before `pending_approval` | Trainer invitation (TI-01, TI-02) |
| `trainers` | Add `suggested_username citext`, `offers_pt bool`, `client_capacity smallint check (client_capacity between 1 and 100)`, `languages text[]`, `experience text`, `shift_starts_at time`, `shift_ends_at time` | Admin's Edit trainer form and the portal profile |
| `membership_adjustments.kind` | Add `plan_change`, with `previous_membership_id` and `next_membership_id` | C-98 |
| `permissions` | Seed `members.reset_password`. The frontend matrix lacks this key and checks `members.edit`, which the same roles hold | C-92 |

`last_sign_in_at` needs no column: Supabase keeps it in `auth.users`. Expose it through a function that checks `staff.manage`.

### 17.2 New tables

| Table | Columns (besides `id`, `gym_id`, `created_at`) | Constraints and access |
|---|---|---|
| `temporary_credentials` | `user_id`, `issued_by`, `issued_at`, `expires_at`, `replaced_at`, `revoked_at` | One open row per user: `unique (user_id) where replaced_at is null and revoked_at is null`. State (Issued, Expired, Replaced, Revoked) is derived, never stored (C-99). **Never holds the password or a hash**; Supabase Auth holds the hash. No direct access for any client role |
| `account_invitations` | `email citext`, `role app_role`, `trainer_id null`, `token_hash bytea unique`, `expires_at`, `accepted_at`, `revoked_at`, `invited_by` | Staff 7 days, trainers 24 hours. One open invitation per gym and email. Stores SHA-256 of a 256-bit token, never the token. Read: `staff.manage`, without `token_hash` |
| `membership_requests` | `membership_id`, `member_id`, `kind (pause, transfer)`, `payload jsonb`, `status (pending, approved, declined, cancelled)`, `decided_by`, `decided_at`, `decision_reason` | One pending per membership and kind. Declining needs a reason (C-95). Members read and cancel their own |
| `support_messages` | `user_id`, `kind (report, feedback)`, `category`, `message`, `rating smallint null`, `file_id null` | Sender inserts and reads their own; owner reads. Attachments go to private storage |
| `account_deletion_requests` | `member_id`, `requested_at`, `cancelled_at`, `completed_at`, `completed_by` | One open per member. Completing it runs the anonymisation of A-19. Waiting period: Q-04 |
| `notification_mutes` | `user_id`, `kind`, primary key (`gym_id`, `user_id`, `kind`) | Own rows only |
| `cash_reconciliations` | `gym_date`, `expected_paise bigint`, `counted_paise bigint`, `note`, `checked_by` | Append-only. `payments.view_all` |
| `export_log` | `actor_user_id`, `report`, `row_count` | Append-only. Written by the export endpoint itself, so an export can't skip it |

Expense edits need no table: the audit trigger on `expenses` (§11) keeps before and after.

### 17.3 Not designed, because a decision is missing

Benefits ledger and plan tiers, plan versions, joining fee (Q-02), staff on-duty status and devices, Buddy credit rules (Q-20), GSTIN on receipts. They match partial or blocked frames in the [Admin inventory](../09-development/ADMIN-IMPLEMENTATION-INVENTORY.md).
