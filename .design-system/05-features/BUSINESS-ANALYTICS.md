# Business Analytics

Phase: **v1** · R-ADM-01 · C-27 · A-08, A-12, A-13

## 1. Purpose
Give the owner trustworthy, drillable numbers about members, money and attendance, computed **only from recorded rows** [C-27]. No hardcoded or demo metrics in production.

## 2. User roles
Owner (all), Receptionist (operational metrics only: members, attendance, expiring, leads; no money) [C-14].

## 3. User flows
Admin overview → KPI tiles (click → filtered list) → Reports section with tabs: **Revenue · Memberships · Retention · Attendance · Expenses & Profit · Leads**. Each report: date range control (URL-synced), charts, a table view, CSV export.

## 4. UI requirements
Layout and chart rules: [ADMIN-DASHBOARD](../04-experiences/ADMIN-DASHBOARD.md), [DATA-VISUALIZATION](../03-design-system/DATA-VISUALIZATION.md). Every KPI tile has a tooltip "How is this calculated?" quoting its definition below. Partial periods are labelled "Month to date". Comparisons are to the **same elapsed portion** of the previous period (MTD vs same days last month).

## 5. Metric definitions (authoritative)

Let `d` = gym-local date, `today` = gym-local today, period `[from, to]` inclusive.

### Members
| Metric | Definition |
|---|---|
| Total members | `count(members)` where status = active (registered, not deactivated) |
| Active members (on d) | Distinct members with a membership whose status on d ∈ {active, grace} |
| Expired memberships | Members whose **latest** non-cancelled membership's effective end < d − grace, and status active |
| Expiring soon | Members with latest membership effective end ∈ [d, d + `expiring_soon_days`] and no later membership |
| Frozen | Members whose governing membership is frozen on d |
| New members (period) | `members.joined_on` ∈ period |
| Members with balance due | Members with Σ outstanding > 0 over non-cancelled memberships |

### Attendance
As defined in [QR-ATTENDANCE §5](QR-ATTENDANCE.md): unique daily visitors, credits, sessions, inside now, completed visits, auto-closed sessions, average completed visit duration. Plus:
| Metric | Definition |
|---|---|
| Monthly attendance | Σ credits in the month |
| Avg visits per active member | credits in period ÷ average active members in period |
| Peak hours | Count of sessions by (weekday, hour of `check_in_at` local), last 30/90 days → heatmap |
| At-risk members | Active members with no credit in the last 14 days |

### Revenue (cash basis [A-08])
| Metric | Definition |
|---|---|
| Collections (period) | Σ `payments.amount` kind = payment, not reversed, `paid_on` ∈ period |
| Refunds (period) | Σ kind = refund, `paid_on` ∈ period |
| Net revenue | Collections − Refunds |
| Daily collections | Net revenue grouped by `paid_on`, split by method |
| Membership sales | Count and Σ `final_price` of memberships created in period (by `created_at` local date), split new vs renewal |
| Outstanding (as of d) | Σ outstanding over non-cancelled memberships |
| Plan performance | Per plan: sales count, Σ final price, Σ collected, share of sales, avg discount % |
| Discounts given | Σ `discount_amount` of memberships created in period |

### Expenses and profit
| Metric | Definition |
|---|---|
| Expenses (period) | Σ `expenses.amount` non-voided, `spent_on` ∈ period, by category |
| Estimated profit | Net revenue − Expenses (cash basis; labelled "Estimated" because revenue isn't accrual-matched) |
| Profit margin | Estimated profit ÷ Net revenue |

### Retention and churn [A-13]
For a month M, consider **ending memberships**: memberships whose effective end ∈ M that are the member's latest at the end of M + window, excluding cancelled.
| Metric | Definition |
|---|---|
| Renewal rate (M) | Ending memberships followed by a new non-cancelled membership starting within `renewal_window_days` (30) after the effective end ÷ ending memberships (day 30 counts as renewed [C-52]) |
| Churn rate (M) | 1 − renewal rate (computed only once M's window has fully elapsed; before that shown as "pending") |
| Member retention (cohort) | For members who joined in month C, % with an active membership k months later (k = 1, 3, 6, 12) → cohort table |
| Growth | Net change in active members, month over month; new vs churned members chart |

## 6. Data requirements
Reads across `members`, `memberships`, `membership_adjustments`, `payments`, `expenses`, `daily_attendance`, `attendance_sessions`, `leads`. Indexes in [DATABASE-SCHEMA](../06-architecture/DATABASE-SCHEMA.md). Report functions are `stable`, `security definer`, permission-checked.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

- Functions: `admin_overview`, `report_revenue`, `report_memberships`, `report_retention`, `report_attendance`, `report_peak_hours`, `report_expenses`, `report_leads`.
- Active-members-over-time uses `generate_series` of days joined to membership ranges (`daterange` + GiST index). For one gym this is fast; when slower than 300 ms, add a nightly `daily_gym_stats` snapshot table (computed **from** the same definitions, never hand-entered), and keep live queries for today.
- Caching: report results cached per (gym, function, params) for 60 s server-side; invalidated on writes via `revalidateTag`.

## 8. Validation
Date range ≤ 3 years; `from ≤ to`; grain ∈ day/week/month.

## 9. Error states
Query timeout → "This report is taking longer than usual" + retry with a narrower range suggestion. No data → empty state per chart.

## 10. Edge cases
Reversed payments vanish from all periods. Refund in a later month reduces that later month. Cancelled memberships excluded from renewal/churn. Members with overlapping-but-cancelled history handled by "latest non-cancelled". The current month's churn shows "pending" until the window passes. Frozen memberships count as active members (they're paying members) but are listed separately.

## 11. Security considerations
Financial functions require `dashboard.financial` / `reports.financial`; receptionists calling them get `MH:FORBIDDEN`. Exports logged in audit.

## 12. Acceptance criteria
- [ ] AC-AN-01: A seeded fixture (documented in [TESTING](../08-engineering/TESTING.md)) with known answers matches every metric above to the rupee and count.
- [ ] AC-AN-02: No metric in the UI comes from a constant or client-side counter (code review + grep check for hardcoded numbers in KPI components).
- [ ] AC-AN-03: Receptionist overview hides all financial tiles and the API refuses them.
- [ ] AC-AN-04: Each KPI tile links to a list whose row count equals the tile's value.
