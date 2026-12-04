# Streaks and Achievements

Phase: streaks, weekly goal, PRs, badges, milestones **v1**; monthly challenges **Phase 2** · R-APP-07, R-APP-11 · A-09, A-10 · Q-08

## 1. Purpose
Reward consistency with clear, fair and **separate** measures of gym attendance and workout completion, encouraging without punishing.

## 2. User roles
Member (view own), Owner (configure badge catalogue visibility; Phase 2 challenges), System (daily awarding job).

## 3. User flows
- Home: two compact streak cards side by side: **Gym streak** (`Flame`, "12 days") and **Workout streak** (`Dumbbell`, "5 weeks") + the **Weekly goal** ring ("2 of 3 workouts this week").
- Tapping a streak opens its detail: current, longest, the calendar (credits or completed workouts), and a plain-language rule ("Counts consecutive open gym days you checked in. Closed days don't break it.").
- Achievements screen (drawer): earned badges (date earned) and locked badges with progress ("18 / 25 visits").
- Earning a badge: a toast-sized celebration on the next app open (once), no full-screen confetti.
- Goals screen: set weekly workout goal (1–7).

## 4. UI requirements
Streak numbers in `app-stat-lg`. Badges are monochrome line icons in a 64 px circle with a cyan ring when earned; locked ones at 40% opacity with a progress ring. Copy is encouraging, never shaming ("Fresh start: let's go" when a streak resets).

## 5. Business rules
| # | Rule |
|---|---|
| SA-1 | **Gym (attendance) streak** [A-09]: count backward from the latest gym day ≤ today. A gym day **with** a credit extends; a **closed** day (no hours or override closed) is skipped; an open day without a credit breaks. Today without a credit (yet) does not break; the streak shows "Check in today to keep it". |
| SA-2 | **Workout streak** [A-10]: consecutive ISO weeks (Mon–Sun, gym tz) where completed workouts ≥ the member's weekly goal **in effect that week**. The current week counts once the goal is met; an incomplete current week doesn't break the streak until it ends. Goal changes apply from the next week. |
| SA-3 | Streaks are **computed** from `daily_attendance` and `workout_sessions` (no stored counters) via `member_streaks(p_gym, p_member)`. |
| SA-4 | Longest streaks are computed the same way over full history (cached daily in `member_achievements.context` if performance requires). |
| SA-5 | Attendance corrections and workout edits recompute streaks automatically (because they're computed). |
| SA-6 | Badges are awarded once (unique per member and key) and never revoked, even if later data changes, except when caused by a voided-in-error correction (owner action → revoke with audit). |

### v1 badge catalogue (`achievements` seed)
| Key | Name | Criteria |
|---|---|---|
| `first_visit` | First check-in | 1 credit |
| `visits_10/25/50/100/250/500` | Regular / Committed / … | credits total |
| `gym_streak_7/14/30/60` | Week strong, … | gym streak length |
| `first_workout` | First logged workout | 1 completed workout |
| `workouts_10/25/50/100/250` | | completed workouts |
| `week_goal_4/8/12/26/52` | Consistent 4 weeks, … | workout streak length (weeks) |
| `first_pr` | First personal record | 1 PR |
| `prs_10/25` | | PRs total |
| `volume_10t/100t/1000t` | 10 tonnes lifted, … | cumulative volume |
| `early_bird_10` | Early bird | 10 credits with first check-in before 7:00 am |
| `membership_anniversary_1y` | One year with us | 365 days since first membership start with continuous renewals (gaps ≤ renewal window) |

### Phase 2: monthly challenges
Owner creates a challenge (metric: visits, workouts, volume; target; dates); members opt in; leaderboard shows first names + initial only and only opted-in members; progress computed from the same sources.

## 6. Data requirements
`daily_attendance`, `workout_sessions`, `member_goals`, `gym_opening_hours`, `gym_hours_overrides`, `personal_records`, `achievements`, `member_achievements`, (P2) `challenges`, `challenge_participants`.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`member_streaks()` uses a single SQL query: generate the series of gym days back to the last break using open-day logic; weeks via `date_trunc('week', …)`. `award_daily_achievements()` (06:15 IST) evaluates criteria incrementally for members with activity yesterday; PR and first-workout badges are also awarded immediately in `complete_workout`.

## 8. Validation
Weekly goal 1–7 integer.

## 9. Error states
Streak query failure → card shows "—" with retry; never shows a wrong zero.

## 10. Edge cases
Gym closed on Sundays → Saturday→Monday continuous. Holiday override closed → skipped. Member checks in via override → counts (it's a credit). Auto-closed sessions → still a credit. Workout at home on a day without gym attendance → counts toward the workout streak, not the gym streak. Member changes goal mid-week → that week uses the old goal.

## 11. Security considerations
Members see only their own streaks; leaderboards (P2) opt-in with minimal identity.

## 12. Acceptance criteria
- [ ] AC-SA-01: Credits Mon–Sat with the gym closed Sunday, then Monday → streak 7 (Sunday skipped).
- [ ] AC-SA-02: Missing an open day resets the gym streak to 0 the next day.
- [ ] AC-SA-03: Goal 3/week met for 4 consecutive weeks → workout streak 4; week 5 with 2 workouts → streak resets after Sunday ends.
- [ ] AC-SA-04: Two sessions in one day count as one day for the gym streak.
- [ ] AC-SA-05: Badges are awarded once and appear in Achievements with their earned date.
