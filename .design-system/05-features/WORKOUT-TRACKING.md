# Workout Tracking

Phase: **v1** (staff-assigned plans v1; trainer assignment Phase 2) · R-APP-05 · A-23

## 1. Purpose
Let members follow a plan, log every set (weight × reps) in seconds, rest with a timer, and see history and personal records. Workout completion is tracked **separately** from gym attendance.

## 2. User roles
Member (start, log, finish, history, personal templates), Owner (library templates, assign plans), Trainer P2 (assign plans to assigned members, view logs).

## 3. User flows
1. **Pick:** Workout tab shows **Today** (from the active plan: next day in rotation, or the weekday's template), "Repeat last workout", "From library", "Empty workout".
2. **Start:** `start_workout` → in-progress session (only one at a time; resuming is offered if one exists).
3. **Log:** exercise list with progress (SegmentedBar, ref 5). Expand an exercise → set rows pre-filled from the **last time this exercise was logged** (weight and reps), with targets shown as placeholder text ("Target 8–12"). Adjust with steppers (weight ±2.5 kg, long-press ±10; reps ±1) or tap to type → tap ✓ → set marked done, rest timer starts.
4. **Rest timer:** a floating capsule above the bottom nav: countdown, +15 s / −15 s, skip. Vibration and a soft sound at zero (if allowed). Continues if the app is backgrounded (timestamp-based, not interval-based); on return shows the correct remaining time.
5. **Add/Reorder:** add exercise from library; drag to reorder; add/remove sets; mark warm-up sets.
6. **PR:** on set completion the server returns PR flags → a small trophy chip animates on the set row ("New PR: 52.5 kg"). No modal.
7. **Finish:** summary sheet: duration, exercises, sets, total volume (kg), PRs, the weekly goal ring update; optional note → `complete_workout`. **Abandon** keeps logged sets and marks the session abandoned (excluded from the streak).
8. **History:** list by date with volume and duration; detail shows all sets; per-exercise history (from library detail) shows the best set per session and a strength chart (e1RM).

## 4. UI requirements
- One-handed: primary controls in the lower 60% of the screen; set rows 56 px tall; steppers 44 px.
- Inputs `inputmode="decimal"` (weight) and `numeric` (reps), 16 px font.
- Numbers tabular; weight shows `kg`.
- The bottom nav hides on scroll down during a workout; the rest-timer capsule takes its place.
- Screen Wake Lock while a workout is in progress (where supported), released on finish/background.
- Offline banner and sync count ([COMPONENT-SYSTEM](../03-design-system/COMPONENT-SYSTEM.md)).

## 5. Business rules
| # | Rule |
|---|---|
| WT-1 | One in-progress workout per member. Starting another prompts: resume / finish / abandon the existing one. |
| WT-2 | `gym_date` of a workout = gym-local date of `started_at`. A workout may be done outside the gym (home); it counts for the workout streak regardless of attendance. |
| WT-3 | A workout is **completed** when the member taps Finish with ≥ 1 completed working set. Otherwise Finish acts as abandon. |
| WT-4 | In-progress workouts untouched for 6 hours are auto-abandoned by the hourly `auto_abandon_workouts` job (logged sets kept; a workout with ≥ 1 completed working set is marked **completed** instead, so the effort still counts). |
| WT-5 | PRs per [A-23]: `heaviest_weight` (any reps ≥ 1) and `best_e1rm` (Epley, reps ≤ 12). Warm-ups excluded. Ties don't create a new PR. Editing or deleting a set recomputes the affected PRs for that exercise. |
| WT-6 | Volume = Σ weight × reps of completed working sets. |
| WT-7 | Plan rotation: if days have `day_index`, "Today" = the day after the last **completed** plan day; if days have `weekday`, "Today" = today's weekday template (or "Rest day"). |
| WT-8 | Members can edit their own logs for 7 days after the workout; older logs are read-only (protects PR integrity) [Proposed]. |

## 6. Data requirements
`workout_templates`, `workout_template_exercises`, `member_workout_plans`, `member_workout_plan_days`, `workout_sessions`, `exercise_logs`, `set_logs`, `personal_records`. See [DATABASE-SCHEMA §8](../06-architecture/DATABASE-SCHEMA.md).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

- `log_sets(p_gym, p_session, p_sets jsonb)` upserts by `client_id` (batch), validates ownership, returns PR events.
- **WT-4 activity time** [C-65]: no column and no contract field; `auto_close_stale_workouts()` derives it per in-progress workout as `last_activity_at = greatest(started_at, max(set_logs.updated_at))` over that workout's set logs (the Phase 1A demo stores the same value as `lastActivityAt`). So: no sets logged → `started_at`; warm-up and working sets both count (any insert or update of a set row moves `updated_at`, a retried upsert included); several updates to sets → the latest one; viewing a workout writes nothing and doesn't count. Only `in_progress` workouts are considered; completed and abandoned ones are never touched again. A workout closed as **completed** gets `completed_at = last_activity_at`. Not captured (pending owner decision, C-65): a batch that changes only exercise rows (notes, an exercise added with no sets), and deleting a set, since a deleted row leaves no `updated_at`.
- PR trigger on `set_logs` (completed, non-warm-up): compare with the current PR rows; supersede and insert.
- **Offline:** set mutations are written to IndexedDB first with `client_id`s, shown immediately, then flushed in order when online (`log_sets` batches). The server is idempotent by `client_id`; conflicts (same `client_id`) resolve last-write-wins by `updated_at`. Starting/finishing a workout offline queues the same way.

## 8. Validation
Weight 0–500 kg (0.25 increments allowed), reps 0–200, RPE 1–10 in 0.5 steps, duration 1 s–3 h, distance 1–50,000 m. Set numbers contiguous per exercise log (renumbered on delete).

## 9. Error states
Codes [C-65]: `MH:WORKOUT_IN_PROGRESS` (WT-1, with the id of the workout to resume), `MH:WORKOUT_NOT_FOUND` (unknown id, or another member's workout), `MH:WORKOUT_NOT_IN_PROGRESS` (logging to, finishing or abandoning a workout that has already ended).
Sync failure → item stays queued with retry/backoff; a persistent failure shows "Couldn't save 2 sets. Tap to retry." Session not found (deleted elsewhere) → offer "Save as new workout".

## 10. Edge cases
App killed mid-workout → resumes from IndexedDB and the server state. Two devices logging the same workout → both sync; set rows keyed by `client_id`, so no duplicates. Unit mistakes (e.g., 500 kg curl) → soft warning when > 2× previous best ("That's much heavier than before. Save anyway?"). Template exercise later unpublished → still shown in plans (greyed "unavailable"), still loggable from history.

## 11. Security considerations
Members can only read/write their own sessions (RLS by `my_member_id`); trainers (P2) read assigned members; staff without workouts permission see nothing.

## 12. Acceptance criteria
- [ ] AC-WT-01: Logging Barbell Bench Press 40×12, 45×10, 50×8 stores three sets and shows them in history exactly.
- [ ] AC-WT-02: The next session pre-fills 40/45/50 kg and 12/10/8 reps.
- [ ] AC-WT-03: A new heaviest set shows a PR chip and appears in Personal Records; a tie does not.
- [ ] AC-WT-04: In airplane mode, 6 sets logged then reconnecting → all 6 persisted once.
- [ ] AC-WT-05: The rest timer shows the correct remaining time after 40 s in the background.
- [ ] AC-WT-06: Completing a workout counts toward the weekly goal; abandoning does not.
- [ ] AC-WT-07: Checking out of the gym does not end or alter an in-progress workout (separate concepts).

## 13. Plan ownership and trainer recommendations (2026-12-11)

Confirmed [C-67, C-74]: the **member owns their workout plan** and keeps control. A trainer **recommends**; the member decides.

| # | Rule | Status |
|---|---|---|
| WP-1 | A trainer's recommendation never replaces or edits the member's plan by itself. Accepting creates a member-owned plan from the recommended template; the member chooses "use instead of my plan" or "add as another plan". | Confirmed (C-67) / Proposed UI |
| WP-2 | Recommendations expire after 14 days unanswered (Figma). The member can decline with an optional note. | Proposed |
| WP-3 | Trainers read a client's workout logs only if the member turns on log sharing (`member_workout_preferences.share_logs_with_trainers`, default off). | Proposed |
| WP-4 | Gym-assigned plans from F4.2.2 (C-65, "Assigned by your gym") are treated as a library recommendation the member has accepted; the member can archive them. | Proposed |
| WP-5 | Workout plans are separate from gym memberships and trainer packages: no plan grants or uses a session credit. | Confirmed (C-74) |

This supersedes WORKOUT-TRACKING's earlier "trainer assignment Phase 2 replaces the plan" reading of TR-4.
