# ADR-010: Membership, trainer package and workout plan are separate

**Status:** Rule accepted (C-74) · 2026-12-11

## Decision
| Product | Tables | Controls | Lifecycle |
|---|---|---|---|
| Gym Membership | `membership_plans`, `memberships`, `membership_adjustments` (existing) | Owner prices and plans; reception sells | upcoming → active → grace → expired; frozen; cancelled |
| Trainer Package | `package_categories`, `package_templates`, `package_prices`, `package_purchase_requests`, `trainer_packages`, `package_session_ledger` | Owner/admin prices; member requests; reception records payment | requested → awaiting_payment → active → completed / expired; request expired / cancelled |
| Workout Plan | `workout_plans` (member-owned), `plan_recommendations` | Member owns; trainer recommends; member accepts | draft → active → archived; recommendation pending → accepted / declined / expired |

No table or price combines them. A trainer package does not require, extend or alter a membership; whether booking a session needs a valid gym membership on that day is a check at booking/check-in time [Proposed: yes, a valid membership is required to train in the gym]. Payments reference exactly one of membership or package purchase request.

## Consequences
Reports split membership revenue from PT revenue. The member app shows them in separate cards (Figma already does: Membership card, My PT package, My plan).
