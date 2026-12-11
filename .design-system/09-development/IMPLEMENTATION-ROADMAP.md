# Implementation Roadmap (Stage B onward)

> **Status: [Proposed], Stage A (2026-12-11), awaiting owner approval.** Nothing in this roadmap starts until the owner approves the architecture (the Stage B gate). It covers the backend integration and the new trainer, package and booking work. It does not replace [DEVELOPMENT-PHASES](DEVELOPMENT-PHASES.md) for Phase 1A milestones already approved (F1–F4.2); those continue to be reviewed one at a time. Whether v1 launches with trainers, packages and bookings is Q-25.

## Order and why it differs from the brief

The brief proposed: 0 Foundation → 1 Gym and members → 2 Trainer management → 3 Packages → 4 Booking → 5 Workouts → 6 QR → 7 Payments, reports and notifications. The audit found two dependency problems:

1. **Packages activate only when an offline payment is recorded** [C-68], so the payment core (append-only payments, receipts, idempotency) must exist before packages, not in the last phase.
2. **Member QR attendance is the gym's highest daily-value feature** and depends only on memberships; trainer shift QR needs trainers. Putting all QR at phase 6 delays the core desk workflow.

Recommended order:

| # | Phase | Depends on |
|---|---|---|
| 0 | Foundation: platform, identity, usernames, tenancy, permissions, audit | Owner approval of Stage A |
| 1 | Gym, members and memberships | 0 |
| 2 | Offline payments core (memberships first) | 1 |
| 3 | Member QR attendance (rotating codes) | 1, 2 |
| 4 | Trainer management (accounts, approval, clients, availability, shifts, trainer QR) | 0, 3 |
| 5 | Trainer packages and the session ledger | 2, 4 |
| 6 | Bookings and cancellation policy | 5 |
| 7 | Workouts and recommendations, notifications, reports, launch hardening | 1–6 |

## Stage B summary: phases × experiences × data (2026-12-11)

Developer view of the same order. Architecture: [IMPLEMENTATION-ARCHITECTURE](../06-architecture/IMPLEMENTATION-ARCHITECTURE.md). Decisions still open per phase: [DECISION-SUMMARY](../01-product/DECISION-SUMMARY.md). Launch scope (Q-25) and how this meets the remaining Phase 1A milestones (Q-27) are owner decisions; the table assumes the recommended answers (launch after phase 3, trainers as release 1.1; backend Phase 0 starts after F4.2.2b is approved).

| # | Objective | Experiences touched | Main tables | Routes | Depends on | Key tests | Main risks | Open decisions |
|---|---|---|---|---|---|---|---|---|
| 0 | Real sign-in, usernames, tenancy, permissions, audit, migration pipeline | All (auth) | `gyms`, `gym_settings`, `user_profiles`, `username_*`, `gym_staff`, `permissions`, `role_permissions`, `platform_admins`, `audit_logs`, `job_runs` | `/login`, `/auth/*`, `/trainer/login` (shell), choose-username step | Stage B approval | pgTAP RLS-on-everything, username race and case, cross-gym denial; spike report | RLS misconfiguration; Supabase plan gaps (spike) | Q-18, Q-19, Q-26, SA-09, SA-10 |
| 1 | Members and memberships on real data | Admin, Member | `members`, `membership_plans`, `membership_plan_discounts`, `memberships`, `membership_adjustments` | `/admin/members`, `/admin/memberships`, `/admin/plans`, `/app/membership` | 0 | Membership overlap exclusion, freeze/extend, member sees only own | Data import (Q-16) | Q-06 |
| 2 | Offline payments and receipts | Admin, Member | `payments`, `gym_counters`, `membership_balances` view | `/admin/payments`, `/admin/receipts/[paymentId]` | 1 | Idempotency, append-only, receipt sequence under concurrency | Money migration to paise (SA-08) | SA-08 |
| 3 | Member QR attendance (rotating) | Member, Admin | `qr_credentials`, `qr_code_uses`, `scan_events`, `attendance_sessions`, `daily_attendance` | `/app/card`, `/admin/scanner`, `/api/scan`, `/admin/attendance` | 1, 2 | Replay, expiry, clock skew within the 30 s window, one open session, scan rush load test | Phone clock skew; printed card (Q-21) | Q-21 |
| 4 | Trainer accounts, clients, availability, shifts, trainer QR | Trainer, Admin | `trainers`, `trainer_clients`, `trainer_availability`, `trainer_shifts`, `trainer_time_off`, `trainer_attendance_sessions`, `attendance_correction_requests` | `/trainer` (home, clients, schedule/availability, attendance, profile), `/admin/trainers` | 0, 3 | `is_trainer_of` isolation, wrong-QR-kind, shift open-session uniqueness | Trainer offboarding (Q-28) | Q-24, Q-28 |
| 5 | Packages, pricing, purchase requests, session ledger | Admin, Member, Trainer (read-only) | `package_categories`, `package_templates`, `package_template_trainers`, `package_prices`, `package_purchase_requests`, `trainer_packages`, `package_session_ledger` | `/admin/packages`, `/app/training`, `/trainer/packages` | 2, 4 | Activation transaction, 24 h deactivation expiry, ledger exactly-once, trainers can't see money | Buddy model (Q-20) | Q-20, Q-22, Q-23, SA-13, SA-15 |
| 6 | Bookings, confirmation, cancellation policy, no-shows | Member, Trainer, Admin | `bookings`, `booking_participants`, `booking_status_history`, `booking_cancellations`, `session_records` | `/app/training/bookings`, `/trainer/schedule`, `/trainer/schedule/requests`, `/admin/bookings` | 5 | Concurrent confirm (one wins), 12 h boundary, no-show job idempotent, double debit impossible | Hot trainer slots under load | SA-11 |
| 7 | Workouts and recommendations, notifications, reports, launch hardening | All | `workout_plans`, `plan_recommendations`, `member_workout_preferences`, `notifications`, `notification_preferences`, `email_outbox`, report views | `/trainer/workouts`, `/app/workout`, `/admin/reports/[report]`, notifications in each experience | 1–6 | Recommendation accept/decline, notification de-duplication, report totals vs ledger/payments, full E2E, load tests, restore drill | Report performance; DPDP review (Q-04) | SA-14, Q-04 |

Every phase ends with tests green (unit, pgTAP, E2E for its flows), an owner review, and no work on the next phase until approved (AGENTS.md: one milestone at a time).

## Phase 0: Foundation
| Item | Detail |
|---|---|
| Deliverables | Supabase staging project (spike: exclusion constraints, `citext`, `pg_cron`, Supavisor pooling, Auth invite + MFA), `supabase/` folder, migrations pipeline, `DATA_SOURCE` switch, server-only data access layer, session handling in `src/proxy.ts` (optimistic) + layouts (authoritative), error map, logging |
| Migrations | Extensions; `gyms`, `gym_settings`, hours, counters; `user_profiles` (username, display name), `username_history`, `username_reservations`, `username_change_requests`; `gym_staff`, `permissions`, `role_permissions` (seeded from the TS matrix); `platform_admins`; `audit_logs`, `job_runs`; RLS helpers `has_perm`, `my_member_id`, `my_trainer_id`, `is_trainer_of` |
| API | `change_username`, `request_username_change`, `decide_username_change`, `resolve_sign_in_identifier`, `my_permissions` |
| Screens | Existing auth screens wired to real auth; choose-username step (member and trainer); trainer sign-in route `/trainer/login` (shell only) |
| Permissions | Identity rows of AUTHORIZATION §8 |
| Tests | pgTAP: RLS enabled everywhere, username uniqueness under concurrency and case, cross-gym denial; contract tests mock vs Supabase for auth |
| Acceptance | Owner and receptionist sign in for real; usernames unique ignoring case; no table without RLS; spike report recorded with results (pass/fail per feature) |

## Phase 1: Gym, members and memberships
| Item | Detail |
|---|---|
| Deliverables | Existing B3 scope: members, memberships, adjustments, date/status functions |
| Migrations | `members`, `memberships`, `membership_plans`, `membership_plan_discounts`, `membership_adjustments` (money in paise, SA-08) |
| API | DATABASE-SCHEMA/API-ARCHITECTURE memberships RPCs |
| Screens | F5 admin screens on the real backend; member app membership card |
| Tests | Existing AC-MEM-*, AC-MSH-* in full; exclusion constraint on memberships |
| Acceptance | Contract tests green on mock and Supabase; worked examples (MS-1) reproduced by SQL |

## Phase 2: Offline payments core
| Item | Detail |
|---|---|
| Deliverables | Append-only `payments` with `purchase_request_id` column ready (nullable), receipts, balances view, outbox + `send-email` |
| Migrations | `payments` (exactly one of membership or purchase request), receipt counters, `email_outbox`, `notifications`, `notification_preferences` |
| API | `record_payment`, refund, reverse, waive; receipts route |
| Screens | F6 payment dialogs, receipt page, owner ledger |
| Tests | AC-PAY-* full; idempotent replays; receptionist `MH:FORBIDDEN` on financial functions |
| Acceptance | No UPDATE/DELETE possible on payments; receipts gap-free under concurrency |

## Phase 3: Member QR attendance (rotating)
| Item | Detail |
|---|---|
| Deliverables | `qr_credentials`, `qr_code_uses`, scan state machine, desk scanner in member mode, auto-checkout job, live view (Realtime) |
| Migrations | `qr_credentials`, `qr_code_uses`, `scan_events` (+`subject_kind`), `attendance_sessions`, `daily_attendance`, `attendance_adjustments`, `attendance_correction_requests` |
| API | `get_my_qr_secret`, `rotate_qr_secret`, `scan`, check-out, corrections; `POST /api/scan` |
| Screens | F7 scanner and attendance; member app rotating QR card (offline-capable) |
| Tests | Replay rejected, expired step rejected, wrong kind rejected, one open session, 60 s duplicate window, auto-checkout catch-up |
| Acceptance | AC-ATT-* full; load test "opening rush" recorded |

## Phase 4: Trainer management
| Item | Detail |
|---|---|
| Deliverables | Trainer accounts and lifecycle, approval, client relationships, availability, shifts, time off, trainer shift QR and attendance; Trainer Portal shell and screens 01–05, 07 (availability), 10; Admin 15 trainer screens |
| Migrations | `trainers`, `trainer_clients`, `trainer_availability`, `trainer_shifts`, `trainer_time_off`, `trainer_attendance_sessions` |
| API | Trainer lifecycle, assignment, availability, shift and time-off RPCs; scanner staff mode |
| Screens | `(trainer)` route group; Admin Trainers directory and detail tabs (except packages and bookings) |
| Permissions | Trainer rows of AUTHORIZATION §8; `is_trainer_of` policies on member data |
| Tests | Trainer sees only active clients; zero payment rows; relationship end revokes access; trainer QR rejected in member mode; suspended trainer fails closed |
| Acceptance | AC-TR-01…05, AC-TRX-01, 03 |

## Phase 5: Trainer packages and the session ledger
| Item | Detail |
|---|---|
| Deliverables | Catalogue, prices, requests, desk payment → activation, ledger, balances, expiry; Trainer Portal 06 (read-only), member PT package screens, Admin PT catalogue/rules/desk |
| Migrations | `package_categories`, `package_templates`, `package_prices`, `package_purchase_requests`, `trainer_packages`, `package_session_ledger`, `package_balances` view |
| API | Package RPCs (API-ARCHITECTURE Stage A table) |
| Tests | 24 h deactivation window; price snapshot; one package and one grant per payment under retries; balance = ledger sum; trainer cannot price |
| Acceptance | AC-PK-01…04 |

## Phase 6: Bookings and cancellation policy
| Item | Detail |
|---|---|
| Deliverables | Requests, confirm/decline/suggest, schedule, cancellation policy, completion, no-show, expiry and sweep jobs, notifications; Trainer Portal 07–08, member booking screens, Admin trainer schedule/bookings |
| Migrations | `bookings`, `booking_participants`, `booking_status_history`, `booking_cancellations`, `session_records` |
| API | Booking RPCs; Realtime channel on bookings |
| Tests | Concurrent confirm (one wins), member double-booking blocked, 12 h boundary in IST, exactly-once debit under races, expiry job idempotent |
| Acceptance | AC-BK-01…04; load test "hot trainer slot" and "double debit" recorded |

## Phase 7: Workouts, notifications, reports, launch hardening
| Item | Detail |
|---|---|
| Deliverables | Workouts on the backend (existing F4.2.2 scope), `plan_recommendations`, log sharing; Trainer Portal 09; notification catalogue complete; owner reports incl. PT revenue and trainer performance (owner only); security checklist, CSP, MFA, backups and restore drill, accessibility and performance re-checks |
| Migrations | Workout tables (§8 with `workout_plans` rename), `plan_recommendations`, `member_workout_preferences`, report views |
| Tests | Recommendation never replaces a plan without acceptance; trainer reads logs only when shared; receptionist and trainer `MH:FORBIDDEN` on financial reports |
| Acceptance | Release gate in ACCEPTANCE-CRITERIA plus the Stage A security criteria (SECURITY §8) |

## Not in any phase without a new owner decision
Online payment gateway (C-30), trainer compensation tracking (Q-13), WhatsApp (C-17), multi-gym organisations beyond `gym_id` readiness, Redis or a queue (ADR-009, unless load tests require it).
