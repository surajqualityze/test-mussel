# Trainer Packages and Session Credits

Rules: C-68, C-72, C-73, C-74 (confirmed) · Mechanism: [ADR-004](../06-architecture/adr/ADR-004-session-credit-ledger.md), [ADR-010](../06-architecture/adr/ADR-010-product-separation.md) [Proposed] · Schema: [DATABASE-SCHEMA §15.5](../06-architecture/DATABASE-SCHEMA.md) · Figma: Trainer 06 Packages (read-only), Admin 15 PT packages, Member PT screens

> **Phase note:** design only. Nothing here is built or enforced yet [C-31]. Demo screens in Figma are labelled demo states.

## 1. Purpose
Sell personal-training sessions as a product separate from gym membership [C-74]: a package is a number of sessions with a trainer, a duration, a price set by the owner, a balance and an expiry.

## 2. Roles
| Role | Can |
|---|---|
| Owner (and Admin if Q-18) | Manage categories and templates, set and change prices, deactivate, adjust ledger with reason, see PT revenue |
| Receptionist | See waiting requests, record payment (activates the package), cancel a waiting request, request on a member's behalf |
| Trainer | Read packages and session usage of their clients; never price or revenue edits [C-72] |
| Member | See active priced packages, request one, see own status, balance, history and expiry |

## 3. Lifecycle
```
Template:  active ──deactivate──► inactive (no new requests; existing packages untouched)
Request:   awaiting_payment ──payment recorded──► paid ──► package created (active)
                     │                         
                     ├── member/staff cancels ──► cancelled
                     └── template deactivated + 24 h, or general expiry (Q-22) ──► expired
Package:   active ──balance reaches 0 and no confirmed future bookings──► completed
              └── expires_on passes ──► expired (unused credits stay visible, never reset)
```

## 4. Business rules
| # | Rule | Status |
|---|---|---|
| PK-1 | A request needs an **active** template with a **current price**. Unpriced templates are hidden from members and cannot be requested or paid. | Confirmed (C-73) / Figma |
| PK-2 | The request snapshots price and template terms. The payment must equal the snapshot. Later price changes never affect it. | Proposed |
| PK-3 | Payment is recorded offline at the desk (cash, UPI, bank transfer, other). Recording it creates the package, the `grant` ledger entry and the trainer-client link in one transaction. | Confirmed (C-68) / Proposed mechanism |
| PK-4 | Deactivating a template stops new requests **immediately**. Requests already waiting for payment stay valid for **24 hours**, then expire. | Confirmed (C-73) |
| PK-5 | Paid packages keep their validity and balance after deactivation. Balances are **never** silently reset or renewed. A renewal is a new request and a new package. | Confirmed (C-73) |
| PK-6 | Balance = sum of ledger entries. Available = balance − credits reserved by confirmed future bookings. A booking cannot be confirmed without an available credit. | Proposed (ADR-004) |
| PK-7 | Credits are used by: completed session (1), late cancellation by the member (1), no-show (1). Never by trainer or gym cancellations, early cancellations, declines or expiries. Exactly once per booking. | Confirmed (C-71) |
| PK-8 | `starts_on` = the payment date; `expires_on` = start + validity months − 1 day (calendar-month rule A-01). | Proposed (Q-22) |
| PK-9 | Single = one member. Buddy = two members training together on one package (Figma "Buddy 24 with Isha"). | Confirmed by Figma; credit model Q-20 |
| PK-10 | Corrections are owner-only reversal or adjustment ledger rows with a reason; audited. | Proposed |
| PK-11 | Expiring = ends within 14 days or 3 or fewer sessions available (Figma filter). | Proposed |

## 5. Session-credit accounting (worked example)
Sara buys Strength · Single 24: `grant +24`. She completes 8 sessions (`debit_completed −1` ×8), cancels one 4 hours before (`debit_late_cancel −1`), cancels one 2 days before (no entry), and the trainer marks one no-show (`debit_no_show −1`). Balance = 24 − 10 = 14. With 1 confirmed future booking, available = 13. If the trainer marks no-show and the nightly job also runs, the second insert hits the unique key and does nothing.

## 6. Error codes
`PACKAGE_INACTIVE`, `PRICE_NOT_SET`, `PRICE_MISMATCH`, `REQUEST_EXPIRED`, `REQUEST_NOT_AWAITING_PAYMENT`, `DUPLICATE_OPEN_REQUEST`, `NO_CREDIT_AVAILABLE`, `PACKAGE_EXPIRED`, `IDEMPOTENCY_KEY_REUSED`, `FORBIDDEN`.

## 7. Edge cases
| Case | Behaviour |
|---|---|
| Template deactivated while a member has the request screen open | Submit fails with `PACKAGE_INACTIVE`; member sees the current catalogue |
| Payment recorded 23 h 59 m after deactivation | Accepted; the server clock inside the transaction decides |
| Price changed after request | Request keeps its snapshot price (PK-2) |
| Package expires with credits left | Status `expired`; balance shown as "2 unused"; no automatic extension (Q-22 for extensions) |
| Refund of unused sessions | Not defined: Q-23. Safe default: owner records a refund payment and a ledger adjustment with reason |
| Trainer deactivated with active packages | Owner reassigns the client (Figma "Reassign clients"); package moves to the new trainer with an audit row [Proposed] |

## 8. Acceptance criteria (Phase 1B)
- [ ] AC-PK-01: A deactivated template cannot be requested; a waiting request pays within 24 h and fails after.
- [ ] AC-PK-02: Recording payment creates exactly one package and one grant, even when submitted twice.
- [ ] AC-PK-03: Balance always equals the ledger sum; no code path writes a balance column.
- [ ] AC-PK-04: A trainer cannot change any price or see PT revenue.
