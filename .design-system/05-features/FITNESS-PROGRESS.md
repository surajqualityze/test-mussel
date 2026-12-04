# Fitness Progress

Phase: body metrics, strength progression and workout frequency in **v1**; progress photos **Phase 2** [C-18] · R-APP-06, R-APP-09 · A-16

## 1. Purpose
Show members measurable change over time (body measurements, strength, consistency), privately and accurately.

## 2. User roles
Member (record and view own metrics and photos), Owner/Receptionist (record measurements for a member during an assessment; view metrics), Trainer P2 (view assigned; photos only if shared). **No staff access to progress photos** unless the member explicitly shares with a trainer.

## 3. User flows
- **Progress tab** (member): segmented **Body · Strength · Consistency** (+ Photos in Phase 2).
  - **Body:** hero card with current weight (dot-matrix numeral) and change vs 30 days (delta chip), line chart (range 1M/3M/6M/1Y/All). Below: MetricRow list (ref 7) for each measurement: label, last value, unit, delta, date. Tap → metric history chart + entries list (edit/delete own entries).
  - **Add measurement:** a bottom sheet with type picker (weight default), value, date (default today), note. Multiple values in one sheet ("Log all").
  - **Strength:** list of exercises with PRs; tap → e1RM line chart and best sets table.
  - **Consistency:** workouts per week (columns, 12 weeks), attendance calendar heatmap (credits), and streak cards ([STREAKS-AND-ACHIEVEMENTS](STREAKS-AND-ACHIEVEMENTS.md)).
- **Staff assessment** (admin member page → Progress tab): table of metrics with "Record assessment" form; recorded_by shown.
- **Photos (P2):** capture or upload front/side/back; private by default; compare two dates side-by-side with a slider; optional "Share with my trainer".

## 4. UI requirements
Charts per [DATA-VISUALIZATION](../03-design-system/DATA-VISUALIZATION.md): cyan single series, points at measurements, no smoothing that invents values; gaps not interpolated across > 60 days. Units always shown. Positive or negative isn't judged by colour (weight loss isn't universally "good"): deltas use neutral colour with arrow and sign; the member can set the goal direction in Goals, and only then does colour show progress toward goal.

## 5. Business rules
| # | Rule |
|---|---|
| FP-1 | One value per metric type per member per day (upsert). |
| FP-2 | Metric types are configurable per gym on top of the global defaults; deactivating a type hides it from entry but keeps history. |
| FP-3 | Units metric only (kg, cm, %) [A-16]. |
| FP-4 | Progress photos private by default; visible only to the member; sharing is per-photo opt-in to the assigned trainer (P2). |
| FP-5 | Workout frequency counts **completed** workouts; attendance frequency counts **credits**. Never mixed. |
| FP-6 | Strength progression uses e1RM from completed working sets (reps ≤ 12). |

## 6. Data requirements
`body_metric_types`, `body_metrics`, `member_goals`, `personal_records`, `set_logs`, `workout_sessions`, `daily_attendance`, `progress_photos` (P2) + `progress-photos` bucket.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`record_body_metric(p_gym, p_member, p_type, p_value, p_on)`: self or `body_metrics.record`; upsert; audit on update. Chart queries: `select measured_on, value … order by measured_on` with range limits; strength series: per workout session max e1RM for the exercise.

## 8. Validation
Weight 20–350 kg; body fat 2–70 %; circumferences 10–250 cm; date ≤ today and ≥ joined_on − 365. Photos: image types, ≤ 10 MB, resized to 1600 px, EXIF stripped.

## 9. Error states
Out-of-range → inline error with range. Unusual jump (> 10% weight change in 7 days) → soft confirm. Photo upload failure → retry, kept locally until success.

## 10. Edge cases
Staff and member enter the same metric on the same day → last write wins, audit keeps both. A deactivated metric type with history → history visible, read-only. Member deletes a photo → object deleted from storage immediately.

## 11. Security considerations
Health data: RLS self-only plus explicit staff permission for metrics; photos have **no** staff read path; signed URLs 10 min; no photos in emails or notifications; consent recorded (Q-04).

## 12. Acceptance criteria
- [ ] AC-FP-01: A member logs weight daily for 30 days; the chart shows 30 points and the correct 30-day delta.
- [ ] AC-FP-02: A receptionist records waist for a member; the member sees it with "Recorded by staff".
- [ ] AC-FP-03: The owner cannot fetch a member's progress photo by any API or storage path (P2 test).
- [ ] AC-FP-04: Consistency view shows workouts/week and attendance credits as separate series.
