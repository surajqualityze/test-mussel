# ADR-003: Identity — immutable IDs, global case-insensitive usernames

**Status:** Rules accepted (C-69); mechanism Proposed (SA-09, SA-10) · 2026-12-11

## Context
Members and trainers both have usernames, unique across the whole platform, never used as keys. Usernames change (members request; trainers need owner/admin approval).

## Decision
- **`users`** (one per person, `id uuid` = `auth.users.id`) holds identity; **`user_profiles`** holds `display_name`, `username citext unique`, avatar. Gym roles live in `gym_memberships` (member at a gym) and `gym_staff` (staff/trainer at a gym). All foreign keys point at `users.id`, `members.id` or `trainers.id`, never at a username.
- Username format enforced by a `check` constraint: `^[a-z0-9._]{3,30}$` (confirmed), plus proposed extras: starts with a letter, no `..`, no leading/trailing `.` or `_` (SA-10). Stored lowercase; uniqueness via `citext` unique index, so `Kavya.Trains` and `kavya.trains` collide.
- **`username_history`** (append-only): user, old, new, changed_by, approved_by, reason, changed_at. Old names are reserved for 30 days (SA-10) through `username_reservations`.
- **Changes:** `request_username_change()` creates `username_change_requests`. For trainers it waits for an owner/admin; for members the default is immediate after validation unless the owner wants approval (Q-19). The claim is one transaction; the unique index is the final guard against races (the loser gets `USERNAME_TAKEN`).
- **Sign-in:** email for members (AU-2). Trainers may type username or email (SA-09); a server function resolves username → email and the same generic error is returned for unknown user and wrong password.

## Alternatives
Per-gym usernames (rejected by C-69). Username as primary key (rejected by C-69: renames would cascade everywhere).

## Consequences
Renames are cheap and show everywhere at once. Search by username uses the unique index. Reserved words list must be maintained (proposed: admin, support, muscle, musclehub, owner, staff, trainer, help, root, system).
