# ADR-005: Booking state machine and overlap prevention

**Status:** Rules accepted (C-70, C-71); mechanism Proposed (SA-04, SA-11) · 2026-12-11

## Context
Bookings start Pending; trainers confirm or decline. Two confirmations for overlapping times (same trainer or same member) must never both succeed. Cancellations follow the 12-hour policy.

## Decision
- **States:** `pending` → `confirmed` | `declined` | `expired` | `cancelled_by_member` | `cancelled_by_trainer` | `withdrawn` (member cancels while pending). `confirmed` → `completed` | `no_show` | `cancelled_late` | `cancelled_early` | `cancelled_by_trainer` | `cancelled_by_gym`. Terminal states never change; every change writes `booking_status_history` (from, to, actor, reason, at).
- **Overlap guard:** `exclude using gist (trainer_id with =, tstzrange(starts_at, ends_at, '[)') with &&) where (status = 'confirmed')` and the same on `member_id`. Buddy partners are rows in `booking_participants` with their own exclusion constraint. Pending requests may overlap each other; confirming one makes the others for that slot fail with `SLOT_TAKEN` and the trainer sees a clash.
- **Serialisation:** `confirm_booking()` takes `pg_advisory_xact_lock(hashtext('trainer:'||trainer_id))`, re-checks package availability (ADR-004), inserts history, commits. The constraint is the final guard.
- **Cancellation policy** evaluated by the server clock: `starts_at − now() >= interval '12 hours'` → no debit, else one `debit_late_cancel` (exactly once per ADR-004). Time comparisons use `timestamptz`; displays use `gyms.timezone`. Trainer or gym cancellations never debit.
- **No-show:** a booking still `confirmed` 15 minutes after start with no check-in (Figma: "no check-in 15 min after start") is not auto-debited; the trainer marks no-show, or the nightly job marks it after the end time + grace [Proposed]. Either path debits once.
- **Expiry** (SA-11): a Pending request not answered 2 hours before start becomes `expired` (job), no debit.

## Consequences
Double booking is impossible at the database level, not just in UI. The trainer's schedule reads only `confirmed` (plus their own pending queue).
