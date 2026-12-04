# Database Schema

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that Mussel Hub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. Domain types in `src/types/domain/<area>.ts` are derived from this schema now; the migrations are written in Phase 1B.

PostgreSQL on Supabase. This is a **design**, not a migration: no migration files are created in Phase 0. Column types are normative; names may be refined but changes must be reflected here first.

## 0. Conventions

- Primary keys `id uuid default gen_random_uuid()` unless stated. `audit_logs` and `scan_events` use `bigint generated always as identity` (high volume, ordered).
- Every tenant table has `gym_id uuid not null references gyms(id)`, and **every index that serves a list starts with `gym_id`**.
- `created_at timestamptz not null default now()`; `updated_at` maintained by a trigger where rows are mutable.
- Money: `numeric(12,2)`, INR, `check (amount > 0)` with sign carried by `kind`.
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
adjustment_kind     : freeze | freeze_end_early | extension | shift | cancel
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
| name | text not null | "Mussel Hub" |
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
