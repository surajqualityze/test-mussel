# API Architecture

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that MuscleHub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. Service contracts in `src/services/contracts/` take their inputs, outputs and `MH:` error codes from the RPC catalogue below.

There is **no separate REST API service**. The "API" is three layers:

1. **Postgres RPC functions:** business commands and protected reads (the contract).
2. **Next.js Server Actions:** thin wrappers: authenticate, validate with Zod, call RPC, map errors, revalidate caches.
3. **Next.js Route Handlers:** only where a URL is needed: auth callback, CSV exports, printable receipts, PWA manifest, sitemap/robots/OG images.

Direct table reads (`supabase.from(...).select`) are used for simple lists and details under RLS. Any write with business rules goes through an RPC.

## 1. RPC catalogue (v1)

All take `p_gym uuid` first. All raise `MH:<CODE>` errors ([APPLICATION-ARCHITECTURE §6](APPLICATION-ARCHITECTURE.md)).

### Members and QR
| Function | Permission | Returns | Errors |
|---|---|---|---|
| `create_member(p_gym, p_data jsonb, p_idempotency uuid)` | members.create | member row (with `member_code`) | `DUPLICATE_EMAIL`, `INVALID_PHONE`, `VALIDATION` |
| `update_member(p_gym, p_member, p_patch jsonb)` | members.edit / self-limited | member row | `FORBIDDEN_FIELD` |
| `set_member_status(p_gym, p_member, p_status, p_reason)` | members.deactivate | member row | |
| `anonymize_member(p_gym, p_member, p_reason)` | members.anonymize | void | `HAS_OPEN_SESSION` |
| `get_my_qr(p_gym)` | member self | `{token, member_code, issued_at}` | `NOT_A_MEMBER`, `MEMBER_INACTIVE` |
| `staff_get_member_qr(p_gym, p_member)` | qr.print | `{token, …}` | |
| `regenerate_member_qr(p_gym, p_member, p_reason)` | qr.regenerate | `{token}` | `REASON_REQUIRED` |
| `search_members(p_gym, p_query, p_limit)` | members.view | rows + validity summary | |
| `staff_member_detail(p_gym, p_member)` | members.view (+ `members.view_staff_notes` for notes) | member incl. staff notes | |
| `my_permissions(p_gym)` / `assert_perm(p_gym, p_perm)` | authenticated | permission keys / void or `FORBIDDEN` | |

Invites use the Auth admin API from a server action (`inviteMember`) after `has_perm(members.invite)` is verified via RPC `assert_perm`.

### Memberships
| Function | Permission | Notes |
|---|---|---|
| `preview_membership(p_gym, p_member, p_plan, p_start, p_discount)` | memberships.sell | Returns computed start/end/price; no writes. Used by the form. |
| `sell_membership(p_gym, p_member, p_plan, p_start, p_discount jsonb, p_initial_payment jsonb null, p_idempotency)` | memberships.sell (+ discount perms) | Creates membership, optional first payment and receipt. Errors: `MEMBERSHIP_OVERLAP`, `PLAN_INACTIVE`, `PRICE_NOT_SET`, `DISCOUNT_FORBIDDEN`, `START_DATE_BACKDATED` |
| `renew_membership(…)` | memberships.renew | Start = day after latest effective end [C-10] or chosen date if lapsed [A-02] |
| `freeze_membership(p_gym, p_membership, p_start, p_end, p_reason)` | memberships.freeze | `FREEZE_LIMIT_EXCEEDED`, `FREEZE_OUTSIDE_TERM`, `FREEZE_OVERLAP`, `FREEZE_BACKDATED` |
| `end_freeze_early(p_gym, p_adjustment, p_end_on)` | memberships.freeze | |
| `extend_membership(p_gym, p_membership, p_days, p_reason)` | memberships.extend | |
| `cancel_membership(p_gym, p_membership, p_reason)` | memberships.cancel | |
| `member_validity(p_gym, p_member, p_on date)` | members.view / self | `{status, membership_id, effective_end_date, days_left, grace_until}` |

### Payments
| Function | Permission | Notes |
|---|---|---|
| `record_payment(p_gym, p_membership, p_amount, p_method, p_paid_on, p_reference, p_notes, p_idempotency)` | payments.create (+ backdate/overpay) | Returns payment with `receipt_number`. Errors: `AMOUNT_EXCEEDS_OUTSTANDING`, `PAID_ON_FUTURE`, `PAID_ON_BACKDATED`, `REFERENCE_REQUIRED` (UPI/bank) |
| `record_refund(…, p_reason)` | payments.refund | `REFUND_EXCEEDS_NET_PAID` |
| `reverse_payment(p_gym, p_payment, p_reason)` | payments.reverse | `ALREADY_REVERSED`, `NOT_REVERSIBLE` |
| `record_waiver(p_gym, p_membership, p_amount, p_reason)` | payments.waive | `WAIVER_EXCEEDS_OUTSTANDING` |
| `get_receipt(p_gym, p_payment)` | payments.print_receipt / self | Receipt payload (gym, member, membership, amounts, number) |
| `member_payments(p_gym, p_member)` | payments.view_member | One member's transactions (with staff notes) + balances. This is how receptionists read payments; they have no direct table SELECT. |

### Attendance
| Function | Permission | Notes |
|---|---|---|
| `attendance_scan(p_gym, p_token, p_device uuid null)` | attendance.scan | QR path; returns a **ScanOutcome** (below) |
| `attendance_check_in(p_gym, p_member, p_override_reason text null, p_device)` | attendance.scan (+ override) | Manual search path and override path; same state machine |
| `attendance_check_out(p_gym, p_session, p_source checkout_source)` | attendance.scan | `scanner_staff` or `manual_staff` only |
| `attendance_correct(p_gym, p_payload jsonb, p_reason)` | attendance.correct_today/past | add_session / edit_times / close / void |
| `auto_checkout_due_sessions()` | cron only (not granted to `authenticated`) | |

**ScanOutcome** (jsonb):
```json
{
  "result": "checked_in | already_inside | duplicate_ignored | membership_expired | …",
  "member": { "id": "…", "code": "MH-00042", "name": "…", "photo_url": "signed…" },
  "membership": { "plan": "Quarterly", "status": "active", "effective_end_date": "2027-02-14", "days_left": 73, "grace_until": null },
  "payment_warning": { "outstanding": 500.00 },
  "session": { "id": "…", "check_in_at": "…", "duration_seconds": 1980 },
  "credit_created": true,
  "can_override": true,
  "scan_event_id": 123
}
```
`payment_warning` is included only if the caller has `payments.view_member` [C-08]. Fields not relevant to the result are null.

### Workouts and progress
`void_expense(p_gym, p_expense, p_reason)` (expenses.manage).

`start_workout(p_gym, p_template null, p_plan_day null, p_client_id)`, `log_sets(p_gym, p_session, p_sets jsonb)` (batch upsert by `client_id`, for offline sync), `complete_workout`, `abandon_workout`, `assign_workout_plan`, `record_body_metric` (upsert per day), `set_weekly_goal`, `toggle_favorite_exercise`.

### Reads and analytics (owner/staff)
`admin_overview(p_gym, p_today)`, `report_revenue(p_gym, p_from, p_to, p_grain)`, `report_attendance(p_gym, p_from, p_to)`, `report_peak_hours(p_gym, p_from, p_to)`, `report_retention(p_gym, p_months)`, `report_plan_performance`, `list_expiring(p_gym, p_days)`, `member_streaks(p_gym, p_member)`. Definitions in [BUSINESS-ANALYTICS](../05-features/BUSINESS-ANALYTICS.md).

### Public
`submit_lead(p_gym_slug, p_payload)`: granted to `anon`, rate-limited and validated; returns `{ok}` only (no row data).
`public_plans(p_gym_slug)`: returns public, active plans; used at build/ISR.

### Trainers, packages, bookings, identity (Stage A, 2026-12-11) [Proposed]
All take `p_gym` (resolved on the server, never from the browser [C-77]) and raise `MH:<CODE>`.

| Function | Permission | Notes |
|---|---|---|
| `change_username(p_new, p_reason)` / `request_username_change` / `decide_username_change(p_request, p_approve)` | self / `username.approve_trainer` | C-69; `USERNAME_TAKEN`, `USERNAME_RESERVED` |
| `resolve_sign_in_identifier(p_identifier)` | anon, rate-limited, server only | Username → email for trainer sign-in (SA-09); never reveals existence |
| `create_trainer`, `approve_trainer`, `suspend_trainer`, `deactivate_trainer` | `trainers.manage` | Reason required for suspend/deactivate |
| `assign_trainer_client`, `end_trainer_client`, `reassign_trainer_clients` | `trainer_clients.assign` | |
| `propose_availability`, `approve_availability`, `set_trainer_shift`, `request_time_off`, `decide_time_off` | per §8 matrix | Conflicts → `AVAILABILITY_CONFLICT` |
| `upsert_package_template`, `set_package_price`, `deactivate_package_template` | `packages.manage`, `packages.price` | Deactivation sets 24 h expiry on waiting requests (C-73) |
| `request_package(p_template, p_trainer, p_partner, p_idempotency)` / `cancel_package_request` | `package_requests.*` | `PACKAGE_INACTIVE`, `PRICE_NOT_SET`, `DUPLICATE_OPEN_REQUEST` |
| `record_package_payment(p_request, p_payment jsonb, p_idempotency)` | `package_payments.record` | Payment + package + grant + relationship, one transaction |
| `adjust_package_ledger(p_package, p_delta, p_reason)` | `ledger.adjust` | Owner only |
| `available_slots(p_trainer, p_from, p_to)` | member of the trainer's client set / staff | Reads availability minus confirmed bookings and time off |
| `request_booking`, `confirm_booking`, `decline_booking`, `suggest_booking_time`, `cancel_booking`, `complete_booking`, `mark_no_show` | per §8 matrix | ADR-005; `SLOT_TAKEN`, `NO_CREDIT_AVAILABLE`, `INVALID_TRANSITION` |
| `recommend_plan`, `answer_recommendation` | `workout_plans.recommend` / self | C-67 |
| `get_my_qr_secret()` / `rotate_qr_secret(p_subject, p_reason)` | self / `qr.regenerate` | ADR-006 |
| `scan(p_code, p_mode, p_device)` | `attendance.scan` / `attendance.scan_trainer` | Route Handler `POST /api/scan` calls it; `WRONG_QR_KIND`, `QR_EXPIRED`, `QR_REPLAYED` |
| `request_attendance_correction`, `decide_attendance_correction` | per §8 matrix | Audited |

## 2. Server Actions

```
src/features/payments/data.ts            the only thing UI components call
  export function recordPayment(input: RecordPaymentInput): Promise<ActionResult<Payment>>
    Phase 1A: validate with recordPaymentSchema → mockServices.payments.record() in the browser (localStorage)
    Phase 1B: call the Server Action below
    (signature identical in both phases)

src/features/payments/actions.ts         (Phase 1B, "use server")
  export async function recordPaymentAction(input): Promise<ActionResult<Payment>>
    1. const parsed = recordPaymentSchema.safeParse(input)        // same schema as the form
    2. const result = await supabaseServices.payments.record(gymId, parsed.data)
    3. if (!result.ok) return mapError(result.error)               // MH:CODE → message
    4. revalidatePath(`/admin/members/${memberId}`)
    5. return { ok: true, data: result.data }

src/services/supabase/payments.ts        (Phase 1B)
  record(): const supabase = await createServerClient()          // user JWT via cookies
            supabase.rpc('record_payment', {...}) → adapter → domain Payment
```
The form component and the command signature don't change between phases. Only the feature data layer's internals and the service implementation do ([FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md)).
`ActionResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; fieldErrors?: Record<string,string> }`.

## 3. Route handlers

| Route | Purpose | Auth |
|---|---|---|
| `GET /auth/callback` | Supabase code exchange | Public |
| `GET /admin/exports/[dataset].csv?from&to&filters` | Streams CSV (UTF-8 with BOM so Excel opens it correctly). Datasets: members, payments, attendance, expenses, leads | Per-dataset permission |
| `GET /admin/receipts/[paymentId]` and `/app/receipts/[paymentId]` | Printable receipt page (HTML + print CSS); "Save as PDF" via the browser | payments.print_receipt / self |
| `GET /app/card/print` | Printable membership card | Self |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `opengraph-image` | Metadata routes | Public |

**Excel:** CSV with BOM satisfies "CSV/Excel" in v1 [Proposed]. Native `.xlsx` is added only if the owner needs formatted sheets.

## 4. Realtime channels

| Channel | Table filter | Consumer |
|---|---|---|
| `attendance:{gym}` | `attendance_sessions` where `gym_id=eq.{gym}` | Admin scanner + live list |
| `my-attendance:{member}` | `attendance_sessions` where `member_id=eq.{member}` | Member app home |
| `my-qr:{member}` | `member_qr_credentials` change event (id only, token never broadcast) | Member app refetches QR via `get_my_qr` |
| `notifications:{user}` | `notifications` where `recipient_user_id=eq.{uid}` | Bell badge |

Realtime respects RLS; members only ever receive their own rows.

## 5. Versioning

RPC signatures are the contract. Breaking changes add a new function (`record_payment_v2`) and the old one is removed after the frontend no longer calls it. Generated types (`supabase gen types typescript`) are committed and checked in CI.
