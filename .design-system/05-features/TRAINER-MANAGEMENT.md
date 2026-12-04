# Trainer Management

Phase: **Phase 2** (documented now; not built in v1) [C-18] · Q-13 · Experience: [TRAINER-APPLICATION](../04-experiences/TRAINER-APPLICATION.md)

## 1. Purpose
Let trainers manage the members assigned to them: plans, exercise assignments, progress review, sessions and notes. Let the owner manage trainer profiles shown on the website.

## 2. User roles
Owner (trainer profiles, assignments), Trainer (assigned members only), Member (sees their trainer, assigned routines, trainer notes marked visible to member), Receptionist (views trainer schedule, no edits).

## 3. User flows
- **Owner:** Trainers page → add trainer (link to a staff user with role `trainer`, or a public profile without login) → public profile fields (photo, bio, specialties, certifications, public toggle) → assign members (one primary trainer per member; optional secondary).
- **Trainer:** My members list (assigned) → member page: membership status, attendance streak, last workouts, PRs, metrics (photos only if shared) → **Assign plan** (build from templates or create) → **Notes** (private / staff / member-visible) → **Sessions** (schedule PT session, mark done/no-show).
- **Member:** "My trainer" in the drawer: trainer profile, assigned plan, member-visible notes, upcoming sessions.

## 4. UI requirements
Trainer views reuse the admin shell with a reduced sidebar (My members, Templates, Sessions, Library). Mobile-friendly, because trainers are on the floor: member cards with today's status (inside now / last visit).

## 5. Business rules
| # | Rule |
|---|---|
| TR-1 | Trainers see only assigned members (RLS via `is_trainer_of`). Assignment end immediately removes access. |
| TR-2 | Trainers never see payments, staff notes or other members. |
| TR-3 | Progress photos visible only if the member shared that photo with their trainer. |
| TR-4 | Plans assigned by a trainer replace the member's active plan (previous archived). |
| TR-5 | Trainer notes visibility is explicit per note; default private. |
| TR-6 | Public trainer profiles on the website only when `is_public` and not `is_placeholder` (placeholders show "coming soon" layout) [C-03]. |
| TR-7 | Compensation or commission tracking is out of scope (Q-13). |

## 6. Data requirements
`trainers`, `trainer_assignments`, `trainer_notes`, `training_sessions` ([DATABASE-SCHEMA §12](../06-architecture/DATABASE-SCHEMA.md)); `app_role` already includes `trainer`, so no enum migration is needed.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`is_trainer_of(member)` helper; trainer permissions enabled in `role_permissions`; existing member-owned table policies get an added `or public.is_trainer_of(member_id)` clause for read (and write where the matrix allows, e.g., plans).

## 8–10. Validation, errors, edge cases
One primary trainer per member (partial unique). Trainer deactivated → assignments end; members see "Your trainer has changed". A trainer who is also a member sees their own data only as a member.

## 11. Security
Least privilege; assignment-scoped RLS; audit on assignments and notes visibility changes.

## 12. Acceptance criteria
- [ ] AC-TR-01: A trainer can read assigned members' workouts and metrics and gets zero rows for others.
- [ ] AC-TR-02: A trainer cannot read any payment row.
- [ ] AC-TR-03: Ending an assignment revokes access immediately.
