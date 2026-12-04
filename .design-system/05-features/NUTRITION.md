# Nutrition

Phase: **Phase 2** (documented now) [C-18] · R-APP-10

## 1. Purpose
Help members track food, macros and water, and follow diet plans set by staff or trainers. The aim is simple consistency, not clinical dietetics.

## 2. User roles
Member (log, targets view, plan view), Trainer/Owner (set targets and diet plans for members), Nobody else sees food logs.

## 3. User flows
- **Today** (Nutrition screen): calorie ring (consumed vs target), macro bars (protein/carbs/fat), water capsules (ref 5 hydration: 250 ml per capsule, tap to add), meals list (Breakfast, Lunch, Snacks, Dinner) with **Add food**.
- **Add food:** search the food database (Indian staples seeded: roti, rice, dal, paneer, eggs, chicken curry, poha, idli, dosa, curd, banana…), recent and favourite foods, quick add (kcal + macros), serving selector.
- **Diet plan:** a day template of meals with suggested foods and portions; "Log as eaten" per item.
- **History:** weekly averages chart; adherence (days within ±10% of target).

## 4. UI requirements
Same app visual language: teal surfaces, cyan progress, dot-matrix numerals for kcal. Logging a food takes ≤ 3 taps from the meal. Water capsules animate fill (respects reduced motion).

## 5. Business rules
| # | Rule |
|---|---|
| NU-1 | Food log nutrients are copied at log time (later food edits don't alter history). |
| NU-2 | Targets set by staff/trainer override a member's self-set targets; the member sees who set them. |
| NU-3 | Water target default 3,000 ml (member editable unless set by trainer). |
| NU-4 | Days use the gym time zone. |
| NU-5 | No medical claims; diet plans show a disclaimer and the author. |
| NU-6 | Food data source must be licensed or self-compiled (e.g., values from the Indian Food Composition Tables 2017 (NIN), subject to licensing check) [Open]. |

## 6. Data requirements
`foods`, `food_logs`, `water_logs`, `nutrition_targets`, `nutrition_plans`, `nutrition_plan_items` ([DATABASE-SCHEMA §12](../06-architecture/DATABASE-SCHEMA.md)).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

Simple RLS self-ownership (+ trainer read for assigned); food search via trigram index; daily totals computed by query (no counters).

## 8–10. Validation, errors, edge cases
Quantity 0.1–20 servings; kcal 0–5,000 per entry; water 50–2,000 ml per entry. Offline logging queued like set logs. Duplicate quick taps on water → debounce 300 ms with undo toast.

## 11. Security
Food logs are health-adjacent personal data: member-only + assigned trainer; never in staff dashboards or analytics.

## 12. Acceptance criteria
- [ ] AC-NU-01: Logging 3 foods updates the ring and macro bars to the sum of the copied nutrients.
- [ ] AC-NU-02: Water capsules reflect `water_logs` totals for the gym-local day.
- [ ] AC-NU-03: Staff without trainer assignment cannot read a member's food logs.
