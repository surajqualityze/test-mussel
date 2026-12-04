# Gym Settings

Phase: **v1** · C-02, C-04, C-07, C-13 · A-05, A-12, A-13, A-15

## 1. Purpose
One place for the owner to configure the gym's identity, hours and business rules. Values feed the website, receipts, scanner and analytics.

## 2. User roles
Owner (`settings.manage`). Staff read the values they need through functions.

## 3. Sections and fields
| Section | Fields |
|---|---|
| **Gym profile** | Name, legal name, address (line 1/2, locality, city, state, PIN), map coordinates (lat/lng with "pick on map" or paste from Google Maps), phone, WhatsApp, email, Google Business Profile URL, social links |
| **Opening hours** | 7 rows (Mon–Sun): Open / Closed toggle, opens at, closes at (15-min steps). Validation: closes after opens; same day [C-04]. **Special dates:** holiday/override list (date, closed or custom hours, note). |
| **Attendance rules** | Grace period days (default 0) [C-07]; early check-in minutes (15) [A-05]; duplicate scan window (60 s) [C-05]; scanner sounds default |
| **Membership rules** | Expiring-soon window (7) [A-12]; renewal window for churn (30) [A-13] |
| **Plans** | Managed on the Plans page ([MEMBERSHIPS](MEMBERSHIPS.md)) |
| **Receipts** | Receipt prefix (`RCP`), footer text, show legal name/address toggles; preview |
| **Member IDs** | Prefix (`MH`, read-only after the first member) [C-13] |
| **Website** | Show public member count (off), floor area m², training zones count, featured plan |
| **Expense categories** | List editor |
| **Body metric types** | Enable/disable gym-specific types |
| **Staff** | Separate page ([AUTHORIZATION-AND-PERMISSIONS §7](../06-architecture/AUTHORIZATION-AND-PERMISSIONS.md)) |
| **System** | Job status (last auto-checkout run, email outbox health), data export, audit log link |

## 4. UI requirements
Settings uses a left sub-nav (desktop) / list (mobile); each section a form card with Save (disabled until dirty), unsaved-changes guard, success toast. Opening hours editor shows a weekly visual strip preview.

## 5. Business rules
| # | Rule |
|---|---|
| GS-1 | Changes apply immediately (no deploy). The website revalidates tags `gym-profile`, `hours`, `plans` on save. |
| GS-2 | Every change writes an audit row (before/after). |
| GS-3 | Changing today's closing time affects auto-checkout from the next job run (see [BACKGROUND-JOBS](../06-architecture/BACKGROUND-JOBS.md)). |
| GS-4 | Grace changes apply to status computations immediately (not snapshotted). |
| GS-5 | Time zone is fixed per gym (`Asia/Kolkata`); not editable in v1. |

## 6–7. Data and backend

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`gyms`, `gym_settings`, `gym_opening_hours`, `gym_hours_overrides`, `expense_categories`, `body_metric_types`. Direct updates under RLS (`settings.manage`) + audit triggers.

## 8. Validation
Hours as above; grace 0–60; early minutes 0–120; duplicate window 10–600; PIN `^\d{6}$`; lat −90…90, lng −180…180; URLs https.

## 9–10. Errors and edge cases
Override dates in the past are read-only. Closing a day that has people inside → warning "3 members are inside. They'll be checked out automatically at the new closing time." Removing hours for today after opening → same warning.

## 11. Security
Owner-only; audit.

## 12. Acceptance criteria
- [ ] AC-GS-01: Saving new Monday hours updates the website footer and JSON-LD within one revalidation.
- [ ] AC-GS-02: An override marking a date closed makes check-ins that day return `gym_closed`.
- [ ] AC-GS-03: Each settings change appears in the audit log with before/after.
