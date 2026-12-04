# Audit Logs

Phase: **v1** · C-26 · R-ATT-07

## 1. Purpose
An append-only record of who changed what, when, and why, for money, memberships, attendance, QR credentials, settings and staff roles, so every number can be explained.

## 2. User roles
Owner views (`audit.view`). Nobody edits. The system writes.

## 3. User flows
Admin → Audit log: filter by date range, actor, entity type (Member, Membership, Payment, Attendance, QR, Settings, Staff), action, member. Row expands to a before/after diff (changed fields highlighted) and reason. Entity pages (member detail) have an **Audit** tab filtered to that member's related entities.

## 4. UI requirements
Timeline-style table: time, actor (avatar + name + role, or "System"), action phrase ("Froze membership Quarterly · 5 days"), entity link, reason. Diff view: two columns, field-level, money/dates formatted.

## 5. Business rules
| # | Rule |
|---|---|
| AL-1 | Inserted only by triggers and `SECURITY DEFINER` functions; no client INSERT/UPDATE/DELETE grants. |
| AL-2 | Domain functions write a semantic action (`membership.freeze`, `payment.reverse`, `attendance.override`, `attendance.auto_checkout`, `qr.regenerate`, `settings.update`, `staff.role_grant`) with `reason`. Row triggers write raw `insert/update/delete` with before/after. |
| AL-3 | Retention: indefinite for financial and membership entities; attendance-related audit rows kept 3 years [Proposed; Q-04]. |
| AL-4 | Sensitive values are redacted in `before/after` (QR token → `"[redacted]"`; password never present). |
| AL-5 | Each server action passes a `request_id` (`set_config('app.request_id', …)` in the RPC) so all rows from one user action group together. |

## 6. Data requirements
`audit_logs` ([DATABASE-SCHEMA §11](../06-architecture/DATABASE-SCHEMA.md)).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

Generic trigger `audit_row_change()` reads `auth.uid()`, roles, `app.request_id`, `app.reason` (set by functions via `set_config(…, true)`), and writes `to_jsonb(OLD)`/`to_jsonb(NEW)` minus redacted columns.

## 8–10. Validation, errors, edge cases
Reason required where the domain function requires it. System actions (`pg_cron`) have `actor_user_id = null`, labelled "System". High-volume tables (`scan_events`, `set_logs`) are **not** row-audited (they are themselves logs or member-owned data).

## 11. Security
Owner-only read; append-only; included in backups; exports logged.

## 12. Acceptance criteria
- [ ] AC-AL-01: Freezing a membership produces one semantic row with reason and row-level rows for the adjustment and membership update, sharing a request id.
- [ ] AC-AL-02: No role (including owner) can update or delete `audit_logs` via the API.
- [ ] AC-AL-03: Auto-checkout rows show actor "System".
