# ADR-006: Rotating signed QR codes for members and trainers

**Status:** Rule accepted (C-76); mechanism Proposed (SA-05) · 2026-12-11 · Changes A-21

## Context
The earlier design used a static 256-bit member token printed or shown in the app, with safety coming from staff-authenticated scanners. The owner now requires short-lived rotating signed codes: a static QR is never proof, replay is blocked, and a trainer QR is never accepted as a member QR. Trainers check in and out of shifts with their own QR.

## Decision
- Each person gets a **QR credential**: `qr_credentials(id, gym_id, subject_kind ('member'|'trainer'), member_id | trainer_id, secret bytea, is_active, created_at, revoked_at)`; at most one active per subject per gym. The secret is delivered once to the signed-in app over TLS and stored by the app for offline display (member PWA offline card).
- The app shows `MH2.<kind>.<credential_id>.<step>.<mac>` where `step = floor(unix_time / 20)` and `mac = HMAC-SHA256(secret, kind||credential_id||step)` truncated to 10 bytes (base32). New code every **20 seconds**, matching the approved Figma screens ("refreshes every 20 seconds", "codes last 30 seconds").
- The scanner (staff session) posts the code. The server checks kind matches the scanner mode (member check-in vs staff shift), the code's step started at most **30 s** ago and at most 10 s in the future by server time (each code is valid for 30 s, so a code shown at the end of its 20 s window can still be scanned), MAC in constant time, credential active, then inserts `qr_code_uses(credential_id, step)` with a **unique** key: a replay fails with `QR_REPLAYED`. Then the attendance state machine runs in the same transaction.
- One open attendance session per person per gym: partial unique index `(gym_id, member_id) where status = 'open'` and `(gym_id, trainer_id) where status = 'open'`. Duplicate scans within 60 s return the existing result (C-05) — idempotent.
- Rotating or revoking the credential (lost phone) invalidates all future codes immediately.

## Alternatives
Server-issued short-lived JWT per display (needs network on the phone; fails offline). Static token + photo check (no longer allowed as proof by C-76).

## Consequences
Works offline on the phone, no PII in the QR, screenshots expire within 30 s. Device clock skew beyond the window shows "Code expired"; the app displays the gym's server time offset after each sync. The printed member card is no longer proof (Q-21: proposed — retire it; members without a phone are checked in by manual search with photo match, recorded as `manual_search`).
