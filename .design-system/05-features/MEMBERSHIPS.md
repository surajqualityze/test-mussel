# Memberships

Phase: **v1** · R-MSH-01…05 · C-07, C-08, C-09, C-10, C-11, C-26 · A-01, A-02, A-04, A-12, A-20, A-22, A-27 · Q-06

> **Product separation [C-74], 2026-12-11.** A gym membership is gym access only. It is never combined with a trainer package ([TRAINER-PACKAGES](TRAINER-PACKAGES.md)) or a workout plan, has its own validity and status, and is controlled by the owner. A trainer package neither extends nor depends on a membership's dates; whether training in the gym needs a valid membership on the session day is checked at booking and check-in [Proposed].

## 1. Purpose
Sell, renew, freeze, extend and cancel time-bound memberships whose **validity is computed from dates**, independent of payment status, with a complete, append-only history.

## 2. User roles
| Role | Can |
|---|---|
| Owner | All: plans CRUD, sell, renew, custom discounts, freeze (incl. beyond limits), extend, cancel, backdate |
| Receptionist | Sell, renew, preset discounts, freeze within limits |
| Member | View own current and past memberships, status, days left, card |
| Trainer (P2) | See assigned members' status only |

## 3. User flows

### Sell (new member or no current membership)
Member → **Sell membership** → choose plan (cards with duration and price) → start date (default today; owner can backdate > 7 days) → **live preview**: `start → end`, list price, discount, final price (via `preview_membership`) → discount: none / preset / custom (owner) with reason → optionally **record first payment** (amount defaults to the final price; partial allowed) → Confirm → membership + payment + receipt.

### Renew
**Renew** on the member page or from the Expiring list:
- Current or upcoming membership exists with `effective_end_date ≥ today` → start is locked to **the day after the latest effective end** [C-10] (shown, not editable).
- Lapsed → start defaults to today [A-02]; owner may pick another date.
- The new membership is `upcoming` until its start date. `renewed_from_id` links the chain.

### Freeze
Active membership → **Freeze** → start (≥ today; owner may backdate ≤ 7 days [A-04]) and end dates (or "number of days") → shows remaining allowance ("12 of 15 freeze days left, 1 of 2 freezes left") → reason → Confirm. Effective end moves by the frozen days; any queued successor shifts by the same days (a `shift` adjustment on the successor).
**End freeze early** → sets the actual last frozen day; the unused days return to the allowance; effective end and successors move back.

### Extend (owner)
**Extend** → days (1–365) → reason (e.g., "Gym closed for renovation 5 days") → effective end and successors move.

### Cancel (owner)
**Cancel** → reason → confirmation (type the member code). Membership becomes `cancelled` from now (status immediately cancelled; history kept). Refunds are a separate action in Payments [A-27]. Cancelled memberships don't block new sales (exclusion constraint ignores them).

### Resume, change plan, requests (Milestone 2, 2026-12-17)
- **Resume** ends an active pause early (last paused day, days returned, new expiry, reason); part of `memberships.freeze` within limits.
- **Change plan** (owner): one atomic `plan_change`: the current plan ends on D, the new one starts D + 1; no proration, price difference for reference only; validation rules 1–10 and blocked states (C-97, C-98, C-100, C-103…C-105).
- **Requests**: a view inside Memberships for pause and transfer requests from the member app. Pause: Approve opens Pause pre-filled, or Decline with a reason. Transfer: Approve or Decline with a note only (C-95).
- "Sell" is labelled **Assign membership**; start up to 90 days ahead (C-102).
Details: [Milestone 2 design](../../docs/superpowers/specs/2026-12-16-owner-member-registration-design.md) §7–§10.

### Plans (owner)
Settings → Plans: list with drag sort; create/edit name, description, duration (months 1/3/6/12 or custom months/days), price (empty = "Ask at reception"), freeze limits, preset discounts, website visibility, features (bullets), highlight flag, active toggle. Editing never alters existing memberships [A-20]. A plan with sales can be deactivated, not deleted.

## 4. UI requirements
- Member page **Memberships** tab: a vertical timeline, newest first; each item shows plan, dates (`15 Jan 2027 → 14 Apr 2027`, and "effective 21 Apr" if adjusted), status pill, price/paid/outstanding (staff), adjustments as nested events (freeze ranges with snowflake icon, extensions, shifts, cancellation) with actor and reason.
- **Status header** on member pages and in search results: pill + "Valid until 14 Apr · 73 days left", or "Expired 3 days ago", or "Frozen until 20 Mar".
- Sell/renew form: a two-column form on desktop (form left, sticky summary card right), single column on mobile with a sticky bottom summary.
- Dates use the date picker; the computed end date updates live; impossible choices are disabled (not error-after-submit).
- Member app **Membership** screen: current plan card (teal gradient), progress bar of term elapsed, days remaining, start/expiry, status; "Renewal history" list; "Payments" list [A-14]; **View card** button.
- Expiring list (`/admin/memberships?view=expiring`): members whose latest membership ends within `expiring_soon_days` with no successor; columns: member, plan, ends, days left, outstanding, last visit, phone (tap to call / WhatsApp link `https://wa.me/91…`), **Renew**.

## 5. Business rules
| # | Rule |
|---|---|
| MS-1 | Month-based end date per [A-01]: `end = anniversary − 1 day`, where anniversary = start + N calendar months; if the start day doesn't exist in the target month, end = last day of that month. Day-based: `end = start + N − 1`. Function: `membership_end_date(start, unit, value)`. |
| MS-2 | Validity counts **inclusive** of both start and effective end dates. |
| MS-3 | `effective_end_date = end_date + Σ freeze days (net of early ends) + Σ extension days + Σ shift days`. Maintained only by adjustment functions. **Exception, `plan_change` only [C-100]:** a plan change sets the old membership's effective end to the chosen change date D (earlier than before; the days after D are surrendered) and the new plan starts on D + 1. No other adjustment type (`freeze`, `freeze_end_early`, `extension`, `shift`, `cancel`) may use this exception. |
| MS-4 | Non-cancelled memberships of a member never overlap (exclusion constraint). |
| MS-5 | Renewal start = day after the **latest** non-cancelled effective end if ≥ today; else today/chosen. |
| MS-6 | Status derivation in [DATABASE-SCHEMA §5](../06-architecture/DATABASE-SCHEMA.md); grace from `gym_settings.grace_days` (default 0) [C-07]. |
| MS-7 | Freeze: membership status active on the freeze start; freeze range within `[start_date, effective_end_date]`; no overlap with another freeze; total freeze days ≤ snapshot `max_freeze_days`; count ≤ `max_freeze_count` (owner override `memberships.freeze_override_limits`, reason required). Minimum 1 day. |
| MS-8 | Changing a membership's effective end shifts all later non-cancelled memberships of the member by the same delta, in one transaction, each with a `shift` adjustment linked to the cause. The shift moves the successor's **start date and effective end** together, keeping its length [C-52]. |
| MS-9 | Payment status is independent: a membership can be active and unpaid [C-08]. |
| MS-10 | Price = snapshot list price − discount; discount ≤ list price; percent 0–100. Preset discounts any seller; custom needs `membership.discount.custom` [A-22]. |
| MS-11 | A plan with `price is null` cannot be sold until a price is set (`MH:PRICE_NOT_SET`). |
| MS-12 | Start date backdated > 7 days requires `memberships.backdate_start`. Start date in the future is allowed (up to 90 days). |
| MS-13 | Cancelled memberships keep all rows; outstanding is treated as 0. |

### Worked examples (MS-1)
| Start | Plan | End |
|---|---|---|
| 15 Jan 2027 | 1 month | 14 Feb 2027 |
| 31 Jan 2027 | 1 month | 28 Feb 2027 |
| 31 Jan 2028 | 1 month | 29 Feb 2028 |
| 30 Nov 2026 | 3 months | 28 Feb 2027 |
| 1 Mar 2027 | 12 months | 29 Feb 2028 |
| 10 Dec 2026 | 30 days | 8 Jan 2027 |

Renewal after 14 Feb end → next starts 15 Feb.

## 6. Data requirements
`membership_plans`, `membership_plan_discounts`, `memberships`, `membership_adjustments`; view `membership_balances`; functions `membership_end_date`, `membership_status`, `member_validity`. See [DATABASE-SCHEMA §5](../06-architecture/DATABASE-SCHEMA.md).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`sell_membership` / `renew_membership` (advisory lock on member): validate permissions → load plan (active) → compute start (rules MS-5, MS-12) and end (MS-1) → discount (MS-10) → insert with snapshot → optional `record_payment` in the same transaction → enqueue email "Membership confirmed" (+ receipt) → audit.
`freeze_membership`: validate MS-7 → insert `freeze` adjustment (days = end − start + 1) → bump `effective_end_date` → shift successors (MS-8) → audit → notify member ("Your membership is frozen until …").
All functions are idempotent by `idempotency_key` where they create rows.

## 8. Validation
| Field | Rule |
|---|---|
| plan | active, same gym |
| start date | not > today + 90; backdating rules MS-12 |
| discount | MS-10; custom discount reason 5–200 chars |
| freeze dates | MS-7; end ≥ start |
| extend days | 1–365; reason required |
| cancel | reason 5–300; confirm by typing member code |

## 9. Error states
`MEMBERSHIP_OVERLAP` "This member already has a membership covering those dates. Renew instead." · `FREEZE_LIMIT_EXCEEDED` "Only 3 freeze days left on this plan." · `FREEZE_OUTSIDE_TERM` · `FREEZE_OVERLAP` · `PRICE_NOT_SET` · `PLAN_INACTIVE` · `DISCOUNT_FORBIDDEN` · `START_DATE_BACKDATED` · `FORBIDDEN`.

## 10. Edge cases
| Case | Behaviour |
|---|---|
| Renew twice in advance | Second renewal starts after the first renewal's end (chain) |
| Freeze the current membership while a renewal is queued | Both shift; the timeline shows linked shift events |
| Freeze that would end after the effective end | Rejected `FREEZE_OUTSIDE_TERM`; staff shorten the freeze or extend first |
| Plan price changed after sale | Existing memberships unaffected (snapshot) |
| Member deactivated with an active membership | Membership remains; validity irrelevant because inactive members are rejected at the scanner |
| Cancel an upcoming membership | Allowed; it disappears from validity; successors are **not** shifted back automatically (owner may re-sell) |
| Leap-year months | MS-1 examples |
| Grace setting changes | Applies immediately to status computations (it's a setting, not a snapshot) |
| Two receptionists sell concurrently | Advisory lock + exclusion constraint; second gets `MEMBERSHIP_OVERLAP` |

## 11. Security considerations
No direct UPDATE on `memberships`; all changes are function-mediated and audited. Members can read only their own memberships (no staff fields). Owner-only actions enforced in functions.

## 12. Acceptance criteria
- [ ] AC-MSH-01: All MS-1 examples produce the documented end dates (unit tests on `membership_end_date`).
- [ ] AC-MSH-02: Renewal of an active membership ending 14 Feb starts 15 Feb regardless of the renewal date.
- [ ] AC-MSH-03: Renewal of a membership that lapsed 10 days ago starts today by default.
- [ ] AC-MSH-04: Overlapping sale attempts fail with `MEMBERSHIP_OVERLAP`, including a concurrent race test.
- [ ] AC-MSH-05: A 5-day freeze moves the effective end by 5 days and shifts a queued renewal by 5 days; ending the freeze after 2 days moves both back by 3.
- [ ] AC-MSH-06: Freeze beyond plan limits fails for a receptionist and succeeds for the owner with reason.
- [ ] AC-MSH-07: Status is correct for each case (upcoming, active, frozen, grace, expired, cancelled) on boundary dates (start day, end day, end+1, end+grace, end+grace+1).
- [ ] AC-MSH-08: A membership with zero payments is still `active`, and the scanner admits with a balance warning.
- [ ] AC-MSH-09: Editing a plan's price does not change any existing membership's `final_price`.
- [ ] AC-MSH-10: Every adjustment appears in the member timeline with actor, time and reason, and in `audit_logs`.
- [ ] AC-MSH-11: A receptionist cannot apply a custom discount, extend or cancel (`MH:FORBIDDEN`).
