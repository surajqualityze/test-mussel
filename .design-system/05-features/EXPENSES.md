# Expenses

Phase: **v1** · C-27 · A-08 · Q-11

## 1. Purpose
Record what the gym spends so the owner sees estimated profit from real numbers.

## 2. User roles
Owner only (`expenses.manage`). Receptionists have no access [C-14].

## 3. User flows
Expenses page → **Add expense**: amount, date (`spent_on`), category, method (cash/UPI/bank transfer/other), vendor, reference, notes, attachment (photo/PDF of bill) → save. List with filters (date range, category, method), totals by category, CSV export. Edit (audited) or **Void** with reason. Recurring expenses (rent, salaries) are entered monthly; a "Duplicate last month" shortcut copies selected entries with new dates [Proposed].

## 4. UI requirements
Table: date, category chip, vendor, method, amount (right-aligned), attachment icon, recorded by. Summary bar: total for range, top categories (horizontal bar). Mobile: list rows; camera capture for bills.

## 5. Business rules
| # | Rule |
|---|---|
| EX-1 | Amount > 0, INR. |
| EX-2 | Voided expenses are excluded from reports and kept with reason. |
| EX-3 | Edits are allowed for the owner and fully audited (before/after). |
| EX-4 | Profit = net revenue − non-voided expenses for the period (cash basis, labelled estimated). |
| EX-5 | Categories are configurable; seeded with Q-11 defaults; a category in use can be deactivated, not deleted. |

## 6. Data requirements
`expenses`, `expense_categories`, `expense-attachments` bucket.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

Direct inserts and updates under RLS (`expenses.manage`) with an audit trigger; void via `void_expense()`.

## 8. Validation
Amount ≤ ₹1,00,00,000; date ≤ today and ≥ today − 400 days; attachment ≤ 10 MB (image/PDF).

## 9. Error states
Attachment upload fails → expense saves without it, with a "Retry upload" action.

## 10. Edge cases
Expense spanning months (annual insurance) → entered on the payment date (cash basis); a note suggests it. Refund from a vendor → negative expenses are not allowed; record as a voided original + new corrected expense, or a category "Vendor refund" in revenue [Open: rare; owner to decide].

## 11. Security considerations
Owner-only RLS; private bucket; signed URLs.

## 12. Acceptance criteria
- [ ] AC-EX-01: Expenses total for a month equals the sum in the profit report.
- [ ] AC-EX-02: A voided expense disappears from totals and remains visible with "Voided" in the list (filter).
- [ ] AC-EX-03: A receptionist gets no rows and no navigation entry.
