# Trainer Application (Phase 2)

Feature rules: [TRAINER-MANAGEMENT](../05-features/TRAINER-MANAGEMENT.md). This document defines the **experience**.

## Approach
Trainers use the **admin shell** (`/admin`), scoped by the `trainer` role. There is no separate app, which reuses components, permissions and theming and avoids a fourth surface. Trainers work on the gym floor, so their screens are **tablet/phone-first** within the admin surface.

## Navigation (trainer role)
My members · Sessions · Templates · Exercise library · Announcements (read) · Profile.
Default landing: **My members**.

## Screens
| Screen | Content |
|---|---|
| My members | Cards/list of assigned members: photo, name, code, "Inside now" badge (realtime), last visit, last workout, weekly goal progress, flag chips (no visit 14 d, plan ending, injury note). Sort: inside now first. |
| Member (trainer view) | Header (status, streaks) · tabs: Plan · Workouts · Progress · Notes · Sessions. No payments, no staff notes. Photos tab only lists photos shared with the trainer. |
| Plan builder | Pick templates per day (rotation or weekday), adjust targets per exercise, preview as the member will see it, assign (replaces the active plan). |
| Templates | Personal and library templates; drag to reorder exercises; set targets. |
| Sessions | Day/week agenda of PT sessions; create, mark done/no-show, notes. |
| Notes | Composer with visibility selector (Private · Staff · Member). |

## Member-side additions (Phase 2)
Drawer item **My trainer**: trainer card, current plan (by trainer), member-visible notes, upcoming sessions. Home's Today's workout shows "Assigned by Kavya".

## Visual
Admin tokens (neutral + lime), light/dark. Touch-first density (44 px targets) on trainer screens regardless of breakpoint.

## Acceptance criteria
- [ ] AC-TRX-01: A trainer's navigation shows only trainer items; all other admin routes return 403.
- [ ] AC-TRX-02: Plan assignment appears in the member app immediately as Today's workout source.
- [ ] AC-TRX-03: Trainer screens are usable one-handed on a 390 px phone.
