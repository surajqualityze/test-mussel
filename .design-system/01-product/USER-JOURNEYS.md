# User Journeys

Each journey lists the steps, the system's behaviour, and the failure branches. Detailed rules live in the linked feature docs.

---

## J-1 Prospect → enquiry → member

1. Sameer searches "gym in <area>" and lands on Home (or on Plans from a search result).
2. Scrolls the hero → facilities → plans. Prices come from the database (R-WEB-03).
3. Taps **Try for free** → `/free-trial`: name, phone, email (optional), preferred time, interested plan, consent checkbox.
4. Submit → `leads` row (`source = website`, `type = free_trial`); a confirmation email if an email was given; a notification to staff.
5. Reception calls and books the trial. The lead status moves `new → contacted → trial_scheduled → trial_done`.
6. He joins: staff **Convert to member** pre-fills the member form from the lead. Lead becomes `converted` with `member_id`.

**Failures:** a duplicate enquiry (same phone within 7 days) updates the existing lead instead of creating another; spam is rejected silently (honeypot) or with a rate-limit message. See [LEADS-AND-ENQUIRIES](../05-features/LEADS-AND-ENQUIRIES.md).

## J-2 Registration at the desk (receptionist)

1. Admin → Members → **New member**: name, phone, email, DOB, gender, emergency contact, optional photo.
2. Save → the server assigns `MH-000NN` atomically and creates the QR credential.
3. **Sell membership**: pick a plan → start date (default today) → computed end date shown → preset discount → final price.
4. **Record payment**: amount (default = final price; can be partial), method, reference → receipt number issued → **Print receipt**.
5. **Send invite** (default on when an email exists) → the member gets an email to set a password.
6. The member can be scanned immediately; app access is not required to enter.

**Failures:** a duplicate phone or email warns and links the existing member; an email-less member gets no invite (the QR can be printed instead); a network failure during save shows a retry, and the server makes the operation idempotent with a request key.

## J-3 Daily check-in (critical path)

1. The member opens the app → Home → **Show QR** (one tap; also reachable from the lock-screen-friendly PWA shortcut) or shows a printed card.
2. Reception scans → `scan_member_qr(token)`.
3. Results:
   - **Accepted** → green card: photo, name, `MH-` code, plan, days left, balance warning if any → session opened → the credit is created if it is the first of the day.
   - **Already inside** → neutral card showing check-in time and duration with a **Check Out** button [C-05].
   - **Duplicate within 60 s** → no change; the toast reads "Already scanned just now" [C-05].
   - **Rejected** (expired / frozen / inactive / revoked QR / outside hours / closed day) → red card with reason and **Override** (permission-gated, reason required) [C-07].
4. The member's app updates (realtime) to "Checked in at 07:42".

## J-4 Leaving the gym

- **Normal:** the member shows the QR again → "Already inside" card → staff tap **Check Out** → session completed (`scanner_staff`), duration shown.
- **Forgot to scan out:** at closing time `pg_cron` closes the session at the configured closing time (`system_auto`) [C-24, A-06].
- **Staff closes manually** from the live list (`manual_staff`).
- The member's app login is untouched in every case [C-23].

## J-5 Renewal

1. Expiring-soon list (owner/reception) or the member's app banner at 7 days [A-12].
2. Staff → member → **Renew**: if current membership still runs, the start is the day after its effective end [C-10]; if lapsed, start defaults to today [A-02].
3. Payment recorded (full or partial) → receipt.
4. The new membership appears as `upcoming` until its start date.

## J-6 Member workout

1. Home → **Today's workout** (from the assigned plan, or the last-used template, or "Choose a workout").
2. **Start** → workout session created → the exercise list with targets.
3. For each set: weight and reps pre-filled from the last session → adjust → **✓** → rest timer starts.
4. A PR detected on set completion shows a subtle badge, not a modal.
5. **Finish** → summary (duration, volume, PRs) → the weekly goal ring updates.
6. Offline mid-workout: set logs queue locally and sync later. See [WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md).

## J-7 Owner's morning review

1. Admin overview: today's unique visitors, currently inside, collections today/month, expiring this week, new leads.
2. Drill into **Expiring soon** → call members → renew.
3. Reports → month revenue vs expenses → export CSV for the accountant.
4. If a number looks wrong → audit log filtered by entity.

## J-8 Correction

1. A member says they came yesterday but weren't scanned.
2. The owner (past day [A-11]) → Attendance → **Add session** → picks the member, date and times, reason required.
3. Session created with `check_in_source = correction`. The credit is created if none existed. An `attendance_adjustments` and an audit row are written.
4. Streaks recalculate.

## J-9 Lost phone / leaked QR

1. The member reports it → staff → member → QR → **Regenerate** (reason required).
2. The old credential is revoked instantly; scanning it returns "QR revoked".
3. The member's app fetches the new QR next time it opens (the cached QR is invalidated via realtime or on focus).
