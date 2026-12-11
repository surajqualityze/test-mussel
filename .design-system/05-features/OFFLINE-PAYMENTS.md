# Offline Payments

Phase: **v1** · R-PAY-01…05 · C-08, C-14, C-16, C-26, C-27, C-30 · A-08, A-14, A-15

## 1. Purpose
Record money received at the desk (cash, UPI, bank transfer, other), compute outstanding balances, issue receipts, and allow owner-only refunds and corrections, with an immutable, auditable ledger. **There is no payment gateway** [C-30].

## 2. User roles
| Role | Can |
|---|---|
| Receptionist | Record payments (≤ outstanding, dated within 7 days), view one member's payments and balance, print receipts |
| Owner | Everything, plus refunds, reversals (error correction), waivers, overpayments, backdating, the full ledger and totals |
| Member | View own payments and receipts (no staff notes) [A-14] |

## 3. User flows
### Record payment
From member page, membership card, scanner card ("Balance due"), or sell/renew flow → **Record payment** dialog:
1. Membership (pre-selected; shows final price, paid, outstanding).
2. Amount (default = outstanding; editable; partial allowed).
3. Method: segmented control **Cash · UPI · Bank transfer · Other**.
4. Reference: required for UPI (UPI ref / UTR, 6–35 chars) and bank transfer (UTR); optional for cash/other.
5. Paid on: default today; ≤ today; > 7 days back needs owner.
6. Notes (staff-only).
7. **Record** → receipt number shown → actions: **Print receipt**, **Email receipt** (if member has email; auto-sent by default), **Done**.

### Refund (owner)
Payments ledger or member payments → **Refund** on a membership → amount (≤ net paid), method, reference, paid-on (refund date), reason → AlertDialog; type-to-confirm if > ₹10,000 → refund receipt number issued.

### Reverse (owner): for entry mistakes
Payment row → **Reverse** → reason → confirmation. Creates a `reversal` row linked to the original. Both remain visible with a strike-through style on the original and a "Reversed" badge. The original receipt is marked void on reprint. To fix a wrong amount: reverse, then record the correct payment.

### Waive (owner)
Membership → **Waive balance** → amount ≤ outstanding, reason. No money moves; outstanding falls. Not revenue.

## 4. UI requirements
- Amount inputs use `inputmode="decimal"`, show `₹`, format `en-IN` on blur.
- Member **Payments** tab: table (date, receipt no., kind, method, reference, amount, recorded by, actions). Kind chips: Payment (neutral), Refund (amber), Reversal (grey, linked), Waiver (info). Balance summary card at top: Due · Paid · Outstanding (warning colour if > 0).
- **Ledger** (owner, `/admin/payments`): filters (date range, method, kind, recorded by, member), totals row (net collections), CSV export. Daily close helper: "Today: Cash ₹12,500 · UPI ₹28,000 · Bank ₹0" to reconcile the cash drawer.
- **Receipt** (print, A5 portrait or 80 mm thermal via `@media print` + a size toggle): gym legal name and address, receipt no., date, member name and code, membership plan and period, amount in figures **and words** (Indian numbering: "Rupees One Thousand Five Hundred Only"), method and reference, balance outstanding after this payment, received by, footer "This is a computer-generated receipt." Not a tax invoice [C-16].
- Receptionist UI never shows totals across members.

## 5. Business rules
| # | Rule |
|---|---|
| PY-1 | Rows are immutable. No UPDATE/DELETE for anyone. Corrections = reversal (+ new payment), refund, or waiver. |
| PY-2 | Every payment/refund links to a membership and member (v1). |
| PY-3 | Payment amount ≤ outstanding unless `payments.overpay` (owner; reason). |
| PY-4 | Refund ≤ net paid on that membership. |
| PY-5 | Reversal amount = original amount; one reversal per payment; reversals can't be reversed; refunds can be reversed (if mis-entered). |
| PY-6 | `paid_on` ≤ today; > 7 days back requires `payments.backdate`. |
| PY-7 | Receipt numbers: `{prefix}/{FY}/{seq:05}`, e.g. `RCP/2026-27/00042`. FY = April–March by `paid_on`. Gap-free per gym per FY via `gym_counters`. Refunds share the series with the kind printed [A-15]. |
| PY-8 | Outstanding/paid status formulas: [DATABASE-SCHEMA §6](../06-architecture/DATABASE-SCHEMA.md). |
| PY-9 | Membership status and payment status are independent [C-08]. |
| PY-10 | Revenue (cash basis) = Σ payments not reversed − Σ refunds, by `paid_on` [A-08]. Reversed payments are excluded from every report as if never recorded. Waivers are not revenue. |
| PY-11 | Currency INR, 2 decimals; amounts > 0; maximum ₹10,00,000 per transaction (sanity guard; owner can raise in settings). |

## 6. Data requirements
`payments`, `gym_counters`, `memberships`, view `membership_balances`, `member_self_payments` (member view). Schema: [DATABASE-SCHEMA §6](../06-architecture/DATABASE-SCHEMA.md).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`record_payment`: permission → membership belongs to gym and is not cancelled (refunds allowed on cancelled) → advisory lock on membership → compute outstanding → PY-3/PY-6 → allocate receipt number (locks the counter row) → insert → enqueue receipt email → audit. Idempotent by `idempotency_key` (double-click safe: the same key returns the existing row).

## 8. Validation
Shared Zod schema `recordPaymentSchema`: amount `> 0`, ≤ 1,000,000, 2 dp; method enum; reference regex `^[A-Za-z0-9\-/ ]{6,35}$` when required; paid_on ISO date ≤ today; notes ≤ 500.

## 9. Error states
`AMOUNT_EXCEEDS_OUTSTANDING` "Outstanding is ₹500. Owner approval needed to accept more." · `REFERENCE_REQUIRED` · `PAID_ON_FUTURE` · `PAID_ON_BACKDATED` · `REFUND_EXCEEDS_NET_PAID` · `ALREADY_REVERSED` · `FORBIDDEN`.

## 10. Edge cases
| Case | Behaviour |
|---|---|
| Double submit | Idempotency key returns the first result; one receipt |
| Payment recorded against the wrong member | Owner reverses, re-records on the correct member |
| Member pays for a renewal not yet created | Sell/renew first (combined flow records payment in the same step) |
| Membership cancelled after partial payment | Outstanding 0; owner may refund part of net paid |
| Cash drawer mismatch | Daily close view by method and staff member helps reconcile; corrections via reversal |
| Financial year rollover (31 Mar → 1 Apr) | New counter key; numbering restarts at 00001 |
| Receipt reprint | Same number, "Reprint" watermark; reversed payments print "VOID" |
| Very large amounts | PY-11 guard |

## 11. Security considerations
Append-only enforced by grants and absence of policies; function-only inserts; owner-only refund/reverse/waive; ledger totals only for `payments.view_all`; audit trail; receipts include `recorded_by` for accountability; sequential numbering exposes deletion attempts (there is no delete path).

## 12. Acceptance criteria
- [ ] AC-PAY-01: A receptionist records ₹1,000 of ₹3,000 → status partial, outstanding ₹2,000, receipt `RCP/2026-27/00001` printable.
- [ ] AC-PAY-02: A receptionist cannot record ₹2,500 against ₹2,000 outstanding; the owner can, with reason.
- [ ] AC-PAY-03: No role can update or delete a payment (DB test).
- [ ] AC-PAY-04: Reverse + re-record fixes a wrong amount; reports exclude the reversed payment.
- [ ] AC-PAY-05: A refund reduces period revenue on the refund date; a waiver changes outstanding but not revenue.
- [ ] AC-PAY-06: Receipt numbers are gap-free under 20 concurrent inserts (test) and reset per FY.
- [ ] AC-PAY-07: A member sees their payments without staff notes; a receptionist cannot load the ledger or any totals.
- [ ] AC-PAY-08: Amount in words renders correctly for ₹1, ₹1,500, ₹1,00,000, ₹12,34,567.50.
- [ ] AC-PAY-09: A double-clicked Record button produces exactly one payment.

## 13. Trainer package payments (2026-12-11)

Confirmed [C-68]: PT packages are paid offline at the desk, like memberships; no gateway [C-30]. [Proposed] mechanism: `payments.purchase_request_id` (exactly one of `membership_id` or `purchase_request_id`). `record_package_payment()` checks the request is awaiting payment and not expired (24 h after template deactivation, C-73), that the amount equals the request's price snapshot (`PRICE_MISMATCH`), issues a receipt from the same receipt series, and creates the package and its ledger grant in the same transaction. Receptionists record PT payments (`package_payments.record`) but see no PT revenue totals [C-14, C-72]. Refunds of unused sessions: Q-23. All append-only rules in §5 apply unchanged.
