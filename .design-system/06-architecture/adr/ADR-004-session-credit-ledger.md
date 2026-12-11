# ADR-004: Session credits as an append-only ledger

**Status:** Proposed (SA-03) · 2026-12-11 · Implements C-71, C-73, C-74

## Context
A trainer package has a session balance. Credits are granted on activation and used by completed sessions, late cancellations and no-shows. Retries, double taps and the no-show job can race. Balances must never be silently reset [C-73].

## Decision
- **`package_session_ledger`** (append-only): `id`, `gym_id`, `trainer_package_id`, `member_id`, `entry_kind` (`grant`, `debit_completed`, `debit_late_cancel`, `debit_no_show`, `reversal`, `adjustment`), `delta smallint` (+n / −1), `booking_id null`, `reverses_entry_id null`, `reason`, `actor_user_id null` (null = system), `occurred_at`, `idempotency_key`.
- **Exactly once:** `unique (booking_id, member_id) where entry_kind like 'debit_%'` — one debit per booking per participant (with a shared Buddy balance, Q-20, that is one debit per booking), whichever path gets there first; `unique (reverses_entry_id)`; `unique (gym_id, idempotency_key)`.
- **Balance** = `sum(delta)` per package (view `package_balances`), never a stored counter. A `check` in the debit function (inside the same transaction, with `select … for update` on the package row) refuses to go below zero: a booking cannot be confirmed without a free credit, and credits are **reserved** by confirmed future bookings (`available = balance − confirmed_future_bookings`).
- Corrections are `reversal` rows (owner/admin, reason required, audited). No UPDATE/DELETE grants.
- Buddy packages: one package row with two participants and one shared balance is proposed; per-person balances are the alternative (Q-20).

## Alternatives
A `sessions_remaining` counter column: simple, but races and leaves no history. Rejected.

## Consequences
History answers "why 13 left?" exactly (the Figma "Session breakdown" screen reads the ledger). Reports count debits by kind. The ledger grows slowly (a few rows per session).
