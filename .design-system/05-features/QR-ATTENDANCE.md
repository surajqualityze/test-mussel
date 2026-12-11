# QR Attendance (critical module)

Phase: **v1** · Requirements R-ATT-01…10 · Decisions C-04, C-05, C-06, C-07, C-22–C-25; assumptions A-03, A-05, A-06, A-07, A-11, A-21, A-28

---

## 1. Purpose

Record every physical visit accurately and fast, at the desk:
- Check members in and out by scanning their personal QR (or by manual search).
- Admit only valid members, with audited overrides.
- Count **unique daily attendance** exactly once per member per gym day, while keeping every visit session.
- Close forgotten sessions automatically at closing time.
- Give the owner trustworthy attendance analytics and give members their visit history.

## 2. User roles

| Role | Can |
|---|---|
| Receptionist | Scan, manual check-in, check out, override (with reason), correct **today's** sessions, view live list and history |
| Owner | Everything a receptionist can, plus past-day corrections, exports, analytics, settings (hours, grace, duplicate window) |
| Member | Present QR; view own visit history and current status |
| System (`pg_cron`) | Auto-checkout at closing time |
| Trainer (P2) | View attendance of assigned members |

## 3. User flows

### 3.1 Scan → check-in
```
Member shows QR ─► Scanner decodes token ─► attendance_scan(gym, token)
  ├─ token unknown ............................ INVALID_QR (red)
  ├─ token revoked ............................ QR_REVOKED (red) "Ask member to open the latest QR"
  ├─ member inactive .......................... MEMBER_INACTIVE (red)
  ├─ duplicate within 60 s of last outcome .... DUPLICATE_IGNORED (neutral toast; card unchanged)  [C-05]
  ├─ stale open session from a previous day ... auto-close it (system_auto) then continue
  ├─ open session today ....................... ALREADY_INSIDE (neutral card + [Check out])        [C-05]
  ├─ gym closed today ......................... GYM_CLOSED (red + [Override])                       [A-07]
  ├─ outside window (open−15 min … close) ..... OUTSIDE_HOURS (red + [Override])                   [A-05]
  ├─ validity on gym_date:
  │    no membership ........................... NO_MEMBERSHIP (red + [Override] + [Sell membership])
  │    upcoming ................................ MEMBERSHIP_UPCOMING (red + start date + [Override])
  │    frozen .................................. MEMBERSHIP_FROZEN (red + freeze end + [Override])   [A-03]
  │    expired (beyond grace) .................. MEMBERSHIP_EXPIRED (red + [Override] + [Renew])    [C-07]
  │    active / grace .......................... continue (grace shows amber notice)
  └─ create session (status open, source qr)
     insert daily_attendance on conflict do nothing → credit_created true/false
     CHECKED_IN (green)
```

### 3.2 Check-out
- Scanning a member already inside shows **Already inside · since 7:42 am · 1 h 12 m** and a large **Check out** button. Pressing it calls `attendance_check_out(session, 'scanner_staff')` → **CHECKED_OUT** card with the duration.
- From the Live list: row action **Check out** → `manual_staff`.
- A scan never checks out automatically [C-05].

### 3.3 Manual search fallback
Search field (always visible on the scanner page): name, phone (last 4+ digits), or `MH-` code → results show photo, name, code and validity pill → **Check in** calls `attendance_check_in(member)` through the **same state machine** with `scan_method = manual_search`.

### 3.4 Override
On a red card with `can_override = true`: **Override** → a sheet with reason (required, min 5 chars; quick chips: "Paying today", "Renewal in progress", "Owner approved", "Other") → `attendance_check_in(member, override_reason)` → session flagged `admitted_by_override`, audit row, scan_event `override_reason`.
Overrides are **not** available for `INVALID_QR`, `QR_REVOKED` (use manual search instead) or `MEMBER_INACTIVE` (reactivate first).

### 3.5 Automatic checkout
Every 5 minutes `auto_checkout_due_sessions()` closes open sessions whose gym-day closing time has passed: `check_out_at = closing time`, `check_out_source = system_auto`, `auto_closed_at = job time`, status `auto_closed`. Full algorithm: [BACKGROUND-JOBS](../06-architecture/BACKGROUND-JOBS.md).

### 3.6 Corrections
Attendance → session row → **Correct**: edit check-in/out times, close, void; or **Add session** for a missed visit. Reason required. Today: receptionist or owner; earlier days: owner only [A-11]. Writes `attendance_adjustments` (before/after) and an audit row; recomputes `daily_attendance` for that member and day.

### 3.7 Member view
Home shows "Checked in · 7:42 am" while a session is open (realtime). Attendance tab lists visits: date, in, out, duration, status label (`Completed`, `Auto checked out at closing`, `Open`). Credits power the calendar heatmap and the attendance streak.

## 4. UI requirements

### Scanner page (`/admin/scanner`)
- **Layout:** tablet-landscape primary: camera viewport left (square, rounded 20 px, reticle), result card right, manual search above the result, recent scans strip below. Phone: camera on top, result overlays as a bottom sheet. Desktop: third column with Currently Inside list.
- **Camera:** rear camera by default with a switcher; torch toggle when supported; scanning pauses for 2.5 s after any outcome (avoids immediate re-reads), then resumes; tap "Scan next" to resume early. Decode at ≥ 10 fps; stop the stream when the tab is hidden (`visibilitychange`) to save battery and release the camera.
- **Permission states:** prompt explainer before requesting; denied → instructions + manual search remains fully functional [T-06].
- **ScanResultCard:**
  - Size: readable at 1 m: name 32 px, status 22 px, 112 px photo (or initials).
  - Colour + icon + text: green `CircleCheck` "Checked in", neutral `LogIn` "Already inside", blue `LogOut` "Checked out", red `CircleX` "<reason>", amber notices ("In grace period, ends 14 Dec", "Balance due ₹500").
  - Shows: photo, name, `MH-` code, plan name, valid-until date, days left, check-in time / duration.
  - Actions: **Check out** (already inside), **Override** (permitted red cases), **Open member**, **Renew** / **Sell membership** (deep-link with member prefilled).
  - The card persists until the next scan or 30 s, then dims to "Ready".
- **Feedback:** distinct short sounds for success and reject (toggle, default on; respects device mute), `navigator.vibrate(30)` where supported on phones.
- **Recent scans:** last 20 `scan_events` for this gym (realtime), each with time, name, result chip.
- **Keyboard:** `/` focuses manual search; `Enter` checks in the highlighted result; `C` triggers Check out on an already-inside card; `Esc` clears.
- **Accessibility:** result announced via `aria-live="assertive"` region ("Checked in: Arjun Mehta, valid until 14 Feb"). Camera region labelled; every action reachable by keyboard.

### Live attendance (`/admin/attendance`)
Tabs: **Inside now** (count, list with check-in time and elapsed duration ticking, row action Check out) · **Today** (all sessions) · **History** (filters).
KPI strip (today): Unique visitors · Sessions · Inside now · Completed visits · Auto-closed (yesterday). Each links to its filtered list.

### History filters [R-ATT-09]
Date: Today · Yesterday · This week · This month · Custom range. Member (name/ID combobox). Status: Currently inside · Checked out (completed) · Automatically checked out · Voided (owner). Source: QR · Manual · Correction. Override only (toggle). Export CSV (owner).

## 5. Business rules

| # | Rule | Ref |
|---|---|---|
| BR-1 | A session belongs to the **gym day** = gym-local date of `check_in_at`. | C-04 |
| BR-2 | A member has **at most one open session** (partial unique index). | — |
| BR-3 | A member earns **at most one attendance credit per gym day** (`daily_attendance` PK). Multiple sessions on one day all remain in history. | C-22 |
| BR-4 | The credit is created by the first non-voided session of the day (including override and correction sessions). | — |
| BR-5 | A scan within `duplicate_scan_seconds` (60) of the member's previous **non-duplicate** scan outcome is `duplicate_ignored`: no state change; logged. Exactly 60 s is **not** a duplicate [C-52]. Rejected outcomes (`qr_revoked`, `membership_expired`, …) count too, so a valid scan within 60 s of a rejected one is `duplicate_ignored`; manual check-in follows the same rule and only an Override is exempt. The scanner's neutral toast should say when to try again [C-54]. | C-05 |
| BR-6 | A scan of a member with an open session today returns `already_inside`; check-out requires the explicit action. | C-05 |
| BR-7 | Check-in window: `opens_at − checkin_early_minutes` ≤ now < `closes_at` (gym-local). Holiday overrides take precedence. | A-05 |
| BR-8 | Validity: a membership with status `active` or `grace` on the gym day. `frozen`, `upcoming`, `expired`, `cancelled` and none are rejected. | C-07, A-03 |
| BR-9 | Override requires `attendance.override` and a reason; not allowed for invalid/revoked QR or inactive members. | C-07 |
| BR-10 | Auto-checkout sets `check_out_at` to the gym day's closing time (or 23:59:59 for closed days or after-hours overrides). | A-06, A-07 |
| BR-11 | Checkout source is always recorded: `scanner_staff`, `manual_staff`, `system_auto`, `correction`. | C-25 |
| BR-12 | Gym attendance never touches app authentication. | C-23 |
| BR-13 | Payment status never blocks entry; it only shows a staff warning. | C-08 |
| BR-14 | Voiding the only session of a day deletes that day's credit (audited). Voiding one of several keeps the credit, re-pointed to the earliest remaining session. | — |
| BR-15 | Corrections cannot create overlapping sessions for the same member, or a session in the future. | — |

### Metrics definitions (kept separate)

| Metric | Definition | Source |
|---|---|---|
| Unique daily visitors | `count(*) daily_attendance` for the gym day | credits |
| Total attendance credits (range) | `count(*) daily_attendance` in range | credits |
| Attendance sessions | `count(*) attendance_sessions` status ≠ voided in range | sessions |
| Currently inside | `count(*)` status = open | sessions |
| Completed visits | sessions with status `completed` (staff or correction checkout) | sessions |
| Automatically closed sessions | status `auto_closed` | sessions |
| Average visit duration | mean `duration_seconds` of **completed** sessions only (auto-closed durations are estimates and excluded) | sessions |

## 6. Data requirements

Tables: `member_qr_credentials`, `scan_events`, `attendance_sessions`, `daily_attendance`, `attendance_adjustments`, `scanner_devices`, `gym_opening_hours`, `gym_hours_overrides`, `gym_settings`, plus reads of `memberships`, `membership_adjustments`, `members`. Schema: [DATABASE-SCHEMA §4, §7](../06-architecture/DATABASE-SCHEMA.md).

### QR credential and payload
- Token: `mh1_` + base64url(32 random bytes) = 256-bit secret. Encoded **as-is** in the QR (alphanumeric mode not applicable; byte mode, about 47 chars, EC level M, version ~4).
- The `mh1_` prefix lets the scanner reject non-MuscleHub QR codes client-side before calling the server, and allows a future format version.
- No member ID, name, phone or expiry date in the payload. Validity is always decided by the server at scan time.
- Generated in `create_member` [R-MEM-03]; regenerated via `regenerate_member_qr` (revokes the old one first, same transaction).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`attendance_scan(p_gym, p_token, p_device)`:
1. `has_perm(p_gym, 'attendance.scan')` else `forbidden` (also logged).
2. Look up the credential by token **and** `gym_id = p_gym`. Not found → `invalid_qr`; inactive → `qr_revoked`.
3. Load the member; status inactive → `member_inactive`.
4. `pg_advisory_xact_lock(hashtext('att:' || member_id))` serialises concurrent scans of the same member (two tablets).
5. Duplicate window check against the latest `scan_events` row for the member with result ≠ `duplicate_ignored`.
6. Close a stale open session from a previous gym day (auto rule).
7. Open session today → `already_inside` (+ session).
8. Hours check (BR-7) → `gym_closed` / `outside_hours`.
9. `member_validity(member, gym_date)` → reject codes or continue.
10. Insert session; `insert into daily_attendance … on conflict do nothing returning true` → `credit_created`.
11. Insert `scan_events` row (always, steps 2–10), return **ScanOutcome** ([API-ARCHITECTURE](../06-architecture/API-ARCHITECTURE.md)).

`attendance_check_in(p_gym, p_member, p_override_reason)` runs steps 3–11 with `method = manual_search`; when `p_override_reason` is given, steps 8–9 failures are bypassed (permission `attendance.override` required).

`attendance_check_out(p_gym, p_session, p_source)`: permission; the session must be `open` and belong to `p_gym`; sets `check_out_at = now()`, source, `checked_out_by`, status `completed`; returns duration. A session already closed returns `MH:SESSION_NOT_OPEN` with the current state (handles a double tap or two devices).

## 8. Validation

| Input | Rule |
|---|---|
| token | Matches `^mh1_[A-Za-z0-9_-]{43}$` client-side before sending; server re-checks |
| override reason | 5–300 chars |
| correction times | `check_in_at` within the gym day; `check_out_at > check_in_at`; ≤ now; no overlap with the member's other sessions that day |
| correction date | ≤ today; > today − 90 days (older needs a database-level owner procedure) |
| settings | `duplicate_scan_seconds` 10–600; `checkin_early_minutes` 0–120; hours `closes_at > opens_at` |

## 9. Error states (UI)

| Situation | Message (staff) |
|---|---|
| Camera unavailable | "Camera not available. Use search to check members in." |
| Network offline | Scanner pauses: "Offline. Check-ins need a connection." No offline check-in (validity must be server-checked). Manual paper fallback note shown. |
| Timeout > 5 s | "Still checking…" then "Couldn't reach the server. Try again." Retry re-sends the same request id; the server is idempotent per duplicate window. |
| Non-MuscleHub QR | "This isn't a MuscleHub member QR." (client-side, not logged as a scan) |
| `forbidden` | "Your account can't check members in." |

## 10. Edge cases

| Case | Behaviour |
|---|---|
| Same QR scanned by two tablets simultaneously | Advisory lock; the second sees `duplicate_ignored` (within 60 s) |
| Scan at 61 s after check-in | `already_inside` card (not a duplicate), explicit Check out needed |
| Member checks out then returns the same day | New session; no new credit; history shows both |
| Member forgets to check out | Auto-closed at closing time; counts as an auto-closed session, credit unaffected |
| Job down for 2 days | Next run closes each stale session at its own day's closing time; the member's next scan also self-heals |
| Owner changes today's closing time earlier than now with people inside | Next job run closes them at the new closing time (if `check_in_at` < it), else at 23:59:59 |
| Override admits a member after closing | Session closes at 23:59:59 that day |
| Membership expires today | Valid through `effective_end_date` inclusive; tomorrow rejected unless grace |
| Membership starts tomorrow (renewed early, current expired yesterday) | Today `membership_expired` (or grace); override possible |
| Frozen today | Rejected `membership_frozen`, shows freeze end date; override possible |
| QR regenerated while member's phone shows old QR | `qr_revoked`; member app refreshes via realtime or on focus |
| Screenshot of someone else's QR | Photo on the result card lets staff spot the mismatch; staff can regenerate. Rotating QR is Future (kiosk phase). |
| Member deactivated while inside | Session stays; staff or job closes it |
| Daylight saving | Not applicable to `Asia/Kolkata`; code still uses tz-aware conversion for future gyms |
| Gym day boundary | Opening hours never cross midnight [C-04], so no session spans two gym days in v1 |
| Clock skew on tablet | Irrelevant: the server's `now()` is authoritative |

## 11. Security considerations

- The scanner endpoint requires an authenticated staff session; a leaked token alone can't be used to check in without staff access.
- Tokens are never listed or logged in plain text in app logs; `scan_events` stores `credential_id`, not the token.
- Realtime broadcasts session rows only (no tokens).
- Rate limit: more than 60 scans/minute from one user triggers a soft lock (possible scripted abuse) and an owner notification.
- Camera access: `Permissions-Policy: camera=(self)`; the stream is released on page hide.
- Overrides and corrections are fully audited and listed in an owner report ("Overrides this month").

## 12. Acceptance criteria

- [ ] AC-ATT-01: Scanning a valid member's QR creates one open session and one `daily_attendance` row, and shows a green card within 1 s p95 on 4G.
- [ ] AC-ATT-02: Scanning the same QR again within 60 s returns `duplicate_ignored` and creates no session.
- [ ] AC-ATT-03: Scanning again after 60 s while inside shows `already_inside` with a Check out button; no session is created or closed until Check out is pressed.
- [ ] AC-ATT-04: Check out records `check_out_source = scanner_staff` and the duration; the member's app session is unaffected (they remain signed in).
- [ ] AC-ATT-05: A second visit the same day creates a second session and **no** second credit (`daily_attendance` count stays 1). A concurrent double insert test proves the constraint.
- [ ] AC-ATT-06: An expired member (grace 0) is rejected with reason and an Override button for permitted roles; override creates a flagged session and an audit row with reason.
- [ ] AC-ATT-07: With grace = 3, a member 2 days past expiry is admitted with an amber grace notice; 4 days past is rejected.
- [ ] AC-ATT-08: A frozen member is rejected `membership_frozen` and shows the freeze end date.
- [ ] AC-ATT-09: A revoked QR returns `qr_revoked`; the newly generated QR works immediately.
- [ ] AC-ATT-10: Open sessions are closed by the scheduler within 5 minutes after closing time with `check_out_at = closing time`, `check_out_source = system_auto`, `auto_closed_at` set; re-running the job changes nothing.
- [ ] AC-ATT-11: With the job disabled for 2 simulated days, re-enabling closes all stale sessions at their own days' closing times.
- [ ] AC-ATT-12: Receptionist can correct today's session but receives `MH:FORBIDDEN` for yesterday's; owner can do both; each correction writes `attendance_adjustments` with before/after and reason.
- [ ] AC-ATT-13: Voiding the only session of a day removes the credit; voiding one of two keeps it.
- [ ] AC-ATT-14: The live "Inside now" list updates on other devices within 2 s of a check-in/out (realtime).
- [ ] AC-ATT-15: History filters (today, yesterday, week, month, custom, member, inside, checked out, auto-closed) return correct rows; CSV export matches the filtered set.
- [ ] AC-ATT-16: A member sees only their own sessions (RLS test); a member cannot call any `attendance_*` command.
- [ ] AC-ATT-17: The six metrics in §5 compute independently and match a seeded fixture with known answers.
- [ ] AC-ATT-18: Manual search check-in follows the same rules and outcomes as QR.
- [ ] AC-ATT-19: Scanner remains usable via keyboard only, and results are announced by screen readers.

## 13. Rotating QR codes and trainer shift attendance (2026-12-11)

Rule confirmed [C-76]; mechanism [Proposed] (SA-05, [ADR-006](../06-architecture/adr/ADR-006-rotating-qr-attendance.md)).

**What changes from §6:** the static `mh1_` token shown or printed for a member is **no longer accepted as proof of presence**. The scanner accepts only rotating codes (`MH2.m…` for members, `MH2.t…` for trainers): a new code every 20 s, each valid 30 s by server time (which also absorbs small clock skew), single use, signed with a per-credential secret held by the signed-in app. `regenerate_member_qr` becomes "rotate secret" (all future codes from the old secret fail). The no-PII principle, the server-side validity decision, duplicate suppression (C-05), the explicit Check Out (no toggling) and all §5 rules stay.

| # | Rule | Status |
|---|---|---|
| QR-R1 | A static QR is never proof. Printed cards are retired as check-in proof; members without a phone are checked in by **manual search with photo match** (`manual_search`) | Confirmed / printed card Q-21 |
| QR-R2 | A code from the trainer kind is rejected in member mode and the reverse (`wrong_qr_kind`) | Confirmed |
| QR-R3 | A code is accepted at most once (`qr_code_uses` unique); a replay returns `qr_replayed` and is logged | Confirmed / Proposed mechanism |
| QR-R4 | Timing: a new code every 20 s, each valid for 30 s by server time (ADR-006). Expired step → `qr_expired` ("Code expired, ask them to refresh"); the app shows a countdown and refreshes itself | Proposed |
| QR-R5 | One open attendance session per person per gym (members: existing partial unique; trainers: `trainer_attendance_sessions`) | Confirmed |
| QR-R6 | Repeated scans within 60 s return the existing result without a second write (idempotent) | Confirmed (C-05) |
| QR-R7 | Trainer shift: the desk scanner has a "Staff shift" mode; check-in and check-out are explicit; open shifts auto-close at the gym's closing time with `system_auto`; the trainer can request a correction (owner reviews; receptionist only for today, A-11) | Proposed |
| QR-R8 | Gym-local time (`gyms.timezone`) for `gym_date`, display and auto-close | Confirmed |

Trainer attendance never gives an attendance credit, never counts in member visit metrics and never needs a gym membership.
