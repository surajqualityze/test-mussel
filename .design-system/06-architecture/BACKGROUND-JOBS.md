# Background Jobs

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that MuscleHub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. In Phase 1A no jobs run; dev-only controls simulate them ("Run auto-checkout now", mock clock).

All jobs that change business data run **inside Postgres via `pg_cron`** [C-24, T-04]. They do not depend on a browser, a Vercel deployment or a Node process being up. Outbound side-effects (email) use an outbox and an Edge Function.

## Job catalogue

| Job | Schedule (cron, UTC) | Function | Purpose |
|---|---|---|---|
| `auto_checkout` | `*/5 * * * *` | `public.auto_checkout_due_sessions()` | Close open sessions whose gym-day closing time has passed |
| `daily_membership_reminders` | `30 0 * * *` (06:00 IST) | `public.enqueue_membership_reminders()` | Notifications + emails at 7/3/1 days before effective end, and on day 1 after expiry |
| `email_outbox_dispatch` | `* * * * *` | `public.dispatch_email_outbox()` → `pg_net.http_post` to Edge Function `send-email` | Send queued emails |
| `daily_achievements` | `45 0 * * *` | `public.award_daily_achievements()` | Streak-based badges for the previous gym day |
| `lead_follow_up_digest` | `0 3 * * *` (08:30 IST) | `public.enqueue_lead_digest()` | Staff notification: leads due for follow-up today |
| `auto_abandon_workouts` | `0 * * * *` | `public.auto_close_stale_workouts()` | Close in-progress workouts idle ≥ 6 h ([WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md) WT-4) |
| `storage_orphan_sweep` | `0 22 1 * *` | `public.enqueue_orphan_sweep()` → Edge Function | Delete storage objects with no DB reference, older than 7 days ([STORAGE-STRATEGY](STORAGE-STRATEGY.md)) |
| `job_runs_prune` | `0 21 * * 0` | delete `job_runs` older than 180 days | Housekeeping |
| `expire_pending_bookings` [Proposed] | `*/5 * * * *` | `public.expire_pending_bookings()` | Pending requests whose `expires_at` (start − 2 h, SA-11) has passed → `expired`, history row, notification; no credit |
| `expire_purchase_requests` [Proposed] | `*/5 * * * *` | `public.expire_purchase_requests()` | Awaiting-payment requests past `expires_at` (24 h after template deactivation, C-73) → `expired` |
| `sweep_no_shows` [Proposed] | `30 18 * * *` (00:00 IST) | `public.sweep_unclosed_bookings()` | Confirmed bookings ended > 2 h ago and not closed → `no_show` with one ledger debit (unique key makes it safe with manual marking) |
| `expire_trainer_packages` [Proposed] | `15 18 * * *` | `public.expire_trainer_packages()` | Active packages past `expires_on` → `expired`; balance kept visible, never reset (C-73) |
| `auto_close_trainer_shifts` [Proposed] | `*/5 * * * *` | `public.auto_close_trainer_shifts()` | Same rule as member auto-checkout for `trainer_attendance_sessions` |
| `prune_qr_code_uses` [Proposed] | `0 20 * * *` | delete `qr_code_uses` older than 1 day | Replay log only needs the code window |
| `expire_recommendations` [Proposed] | `0 19 * * *` | `public.expire_plan_recommendations()` | Pending recommendations older than 14 days → `expired` |

Each job wraps its body in `insert into job_runs … returning id`, then updates status/rows/details on completion or error (exception block), so failures are visible in the admin **System → Jobs** panel (owner-only) and alertable.

## `auto_checkout_due_sessions()`: specification

```text
for each gym g:
  tz := g.timezone
  for each session s where s.gym_id = g.id and s.status = 'open'
                      for update skip locked
                      (batch 500):
    hours := override(g, s.gym_date) ?? weekday_hours(g, isodow(s.gym_date))
    if hours.is_closed or hours is null:
        close_ts := (s.gym_date + time '23:59:59') at time zone tz          -- A-07
    else:
        close_ts := (s.gym_date + hours.closes_at) at time zone tz
        if s.check_in_at >= close_ts:                                       -- admitted after closing by override
            close_ts := (s.gym_date + time '23:59:59') at time zone tz
    if now() >= close_ts:
        update s set check_out_at   = close_ts,                             -- A-06
                     check_out_source = 'system_auto',
                     checked_out_by  = null,
                     auto_closed_at  = now(),
                     status          = 'auto_closed'
        insert audit_logs(action = 'attendance.auto_checkout', actor = null, before, after)
```

Properties:
- **Idempotent:** only `status = 'open'` rows qualify; re-running does nothing.
- **Catch-up safe:** if the job was down for hours or days, every overdue session is closed at *its own* day's closing time, and the original check-in is preserved.
- **Concurrency safe:** `skip locked` avoids fighting a staff checkout in progress; the next run catches the row if still open.
- **Hours edits:** if the owner changes today's closing time, the job uses the value at run time. A session is closed once; later edits don't reopen it.
- **Scan-time catch-up:** `attendance_scan` also closes a member's stale open session from a previous gym day (same rule) before processing, so a missed job never blocks check-in.

## `enqueue_membership_reminders()`

- For each non-cancelled membership with `effective_end_date - today ∈ {7, 3, 1}` and **no** later non-cancelled membership for the member → insert `notifications` and `email_outbox` (if email) with `dedupe_key = 'expiry:' || membership_id || ':' || days`.
- For `today = effective_end_date + 1` (and grace > 0, also at the end of grace) → "Your membership has expired".
- Staff digest: one notification to each user with `dashboard.operational`, listing the count expiring in `expiring_soon_days`.

## Email dispatch

1. Business functions insert into `email_outbox` **in the same transaction** as the event (invite, receipt, reminder). If the transaction rolls back, no email.
2. `dispatch_email_outbox()` claims up to 50 `queued` rows (`for update skip locked`, set `sending`), posts them to the Edge Function with a shared secret from Supabase Vault.
3. The Edge Function renders the template, calls Resend with an idempotency key = outbox id, and calls back `mark_email_result(id, ok, provider_id, error)`.
4. Retries: exponential (1, 5, 30, 120 min), max 5 attempts → `failed`, visible in the System panel.

Supabase Auth's own emails (invite, reset) go through Auth with Resend configured as custom SMTP [A-17]; they do not use the outbox.

## Monitoring

- Alert (email to owner + developer) if `auto_checkout` has not logged an `ok` run in 20 minutes, or any job errors twice consecutively. A tiny check inside `dispatch_email_outbox` enqueues the alert (it runs every minute).
- `cron.job_run_details` retention trimmed weekly.

## Local development

`supabase start` includes pg_cron. Jobs are registered by migration (`select cron.schedule(...)`) so every environment has identical schedules. Tests call the job functions directly with a frozen `now()` (wrapped in `public.app_now()`, which reads a test-only setting in non-production).
