# Bookings and Cancellation Policy

Rules: C-70, C-71 (confirmed) · Mechanism: [ADR-005](../06-architecture/adr/ADR-005-booking-concurrency.md) [Proposed] · Schema: [DATABASE-SCHEMA §15.6](../06-architecture/DATABASE-SCHEMA.md) · Figma: Trainer 07 Schedule, Trainer 08 Bookings, Member PT booking screens, Admin 15 trainer schedule/bookings

> **Phase note:** design only; not built or enforced yet [C-31].

## 1. Purpose
Let members request personal-training sessions against their package, let trainers confirm or decline, and apply one fair cancellation policy with exact credit accounting.

## 2. Status model
| Status | Meaning | Credit | Who sets it |
|---|---|---|---|
| `pending` | Requested, waiting for the trainer | Not reserved | Member (or reception) |
| `confirmed` | Trainer accepted; in the trainer's schedule | Reserved (not used) | Trainer |
| `declined` | Trainer said no (reason shown to the member) | None | Trainer |
| `expired` | Pending and unanswered 2 h before start (SA-11) | None | System job |
| `withdrawn` | Member cancelled while pending | None | Member |
| `completed` | Session happened | **1 used** | Trainer |
| `no_show` | Confirmed, member didn't come | **1 used** | Trainer, or nightly job after end + grace [Proposed] |
| `cancelled_early` | Member cancelled ≥ 12 h before start | None | Member |
| `cancelled_late` | Member cancelled < 12 h before start | **1 used** | Member |
| `cancelled_by_trainer` / `cancelled_by_gym` | Trainer or desk cancelled | None | Trainer / staff |

Every change writes `booking_status_history` (from, to, actor, source, reason, time). Terminal statuses never change; a mistake is corrected by an owner ledger reversal with a reason, not by editing history.

## 3. Rules
| # | Rule | Status |
|---|---|---|
| BK-1 | New bookings start **Pending**; only the trainer confirms or declines. | Confirmed (C-70) |
| BK-2 | Only confirmed bookings appear in the trainer's schedule; members always see the status (Pending is never shown as confirmed). | Confirmed (C-70) |
| BK-3 | No overlapping confirmed sessions per trainer, and none per member (including Buddy partners). Database exclusion constraints. | Confirmed rule / Proposed mechanism |
| BK-4 | Confirm needs an active package with an available credit and a slot inside the trainer's approved availability, outside time off. | Proposed |
| BK-5 | Booking window: up to 14 days ahead, at least 12 hours before the start. | Proposed (SA-11, Figma) |
| BK-6 | A Pending request expires 2 hours before start if unanswered. | Proposed (SA-11, Figma) |
| BK-7 | Cancel ≥ 12 h before: no credit. < 12 h: 1 credit. No-show: 1 credit. Gym time zone; server clock. | Confirmed (C-71) |
| BK-8 | Cancellation records time, actor, reason and policy outcome (`booking_cancellations`). | Confirmed (C-71) |
| BK-9 | A booking can debit at most once (ledger unique key). | Confirmed (C-71) |
| BK-10 | Trainer or gym cancellations never use a credit; the member is notified. | Proposed |
| BK-11 | No-show = confirmed booking with no check-in 15 minutes after start, marked by the trainer; unmarked bookings become no-show after end + 2 h by the nightly job unless the trainer marks complete. | Proposed (Figma "no check-in 15 min after start") |
| BK-12 | Confirming one of several overlapping pending requests leaves the others pending with a clash warning; the trainer declines or suggests another time. | Proposed (Figma "Clash") |

## 4. Worked examples (gym time zone Asia/Kolkata)
- Session Fri 11 Dec 07:00. Member cancels Thu 10 Dec 19:00 (12 h before): **no credit** (≥ 12 h is inclusive).
- Same session, cancel Thu 10 Dec 19:01 (11 h 59 m): **1 credit**.
- Session Wed 9 Dec 18:00, cancelled 14:00 (4 h): `cancelled_late`, 1 credit (Figma "14 → 13 left").
- Pending request for Sat 12 Dec 08:00 not answered by 06:00: `expired`, no credit.

## 5. Error codes
`SLOT_TAKEN`, `MEMBER_DOUBLE_BOOKED`, `OUTSIDE_AVAILABILITY`, `TRAINER_TIME_OFF`, `BOOKING_WINDOW`, `NO_CREDIT_AVAILABLE`, `PACKAGE_EXPIRED`, `NOT_YOUR_CLIENT`, `INVALID_TRANSITION`, `BOOKING_NOT_FOUND`, `IDEMPOTENCY_KEY_REUSED`.

## 6. Notifications
Member: request received, confirmed, declined (with reason), expired, cancelled by trainer/gym, reminder 2 h before [Proposed]. Trainer: new request, member cancelled, request about to expire. Desk: today's sessions list (no push).

## 7. Acceptance criteria (Phase 1B)
- [ ] AC-BK-01: Concurrent confirmations for overlapping slots: one succeeds, one `SLOT_TAKEN`.
- [ ] AC-BK-02: Cancel at exactly 12 h uses no credit; at 11 h 59 m uses one; both evaluated in IST and stable across server time zones.
- [ ] AC-BK-03: Every status change has a history row with actor and source.
- [ ] AC-BK-04: Pending never appears in the trainer schedule or as confirmed in the member app.
