# Notifications

Phase: in-app + email **v1**; Web Push optional v1.1; WhatsApp **Future** [C-17] · A-17

## 1. Purpose
Tell members and staff what they need to know, through the least intrusive channel that works.

## 2. User roles
Members (receive, read, manage preferences), Staff (receive operational alerts), Owner (create announcements, configure reminder templates).

## 3. User flows
- **Bell** (app top bar and admin top bar): unread count; panel lists notifications newest first; tap → deep link; "Mark all read".
- **Announcements:** owner composes (title, body, audience, publish at, expires at, pin) → members see a pinned card on Home and an item in Announcements (drawer); optional email blast (opt-in members only).
- **Preferences** (member Settings): email for reminders on/off, announcements email on/off. Transactional emails (invite, receipts, password) can't be turned off.

## 4. UI requirements
Notification rows: icon by kind, title, one-line body, relative time ("2 h"), unread dot. Announcement card: teal surface, megaphone icon, title, 3-line clamp, "Read more". Admin announcement editor shows a live phone preview.

## 5. Catalogue (v1)
| Kind | Recipient | Channel | Trigger |
|---|---|---|---|
| `invite` | Member/staff | Email (Auth) | Account invited |
| `membership_confirmed` | Member | In-app + email | Sell/renew |
| `payment_receipt` | Member | Email (+ in-app) | Payment/refund recorded |
| `expiry_reminder_7/3/1` | Member | In-app + email | Daily job |
| `membership_expired` | Member | In-app + email | Daily job |
| `membership_frozen` / `unfrozen` | Member | In-app | Freeze actions |
| `qr_regenerated` | Member | In-app + email | QR regenerated (security notice) |
| `pr_achieved`, `badge_earned` | Member | In-app | Workout completion, daily job |
| `announcement` | Audience | In-app (+ email opt-in) | Owner publishes |
| `lead_new` | Staff (leads.view) | In-app | Lead submitted |
| `lead_follow_up_due` | Staff | In-app | Daily digest |
| `expiring_digest` | Staff (dashboard.operational) | In-app | Daily job |
| `job_failure` | Owner + developer | Email | Monitoring |
| `booking_requested` | Trainer | In-app (+ email opt-in) | Member requests a session [Proposed, C-70] |
| `booking_confirmed` / `booking_declined` / `booking_expired` | Member | In-app + email | Trainer decision or expiry job |
| `booking_cancelled` | Trainer (member cancelled) / Member (trainer or gym cancelled) | In-app + email | Cancellation, with credit outcome [C-71] |
| `booking_reminder` | Member, trainer | In-app | 2 h before start [Proposed] |
| `package_request_received` | Member; desk list | In-app | Request created [C-68] |
| `package_activated` | Member, trainer | In-app + email (receipt) | Payment recorded |
| `package_request_expiring` / `package_request_expired` | Member | In-app + email | Template deactivated (24 h window) or expiry [C-73] |
| `package_expiring` | Member, trainer | In-app | 14 days before expiry or 3 sessions left [Proposed] |
| `recommendation_received` / `recommendation_answered` | Member / trainer | In-app | Trainer recommends; member accepts or declines [C-67] |
| `trainer_account_status` | Trainer | Email | Approved, suspended, reactivated |
| `username_change_decided` | Trainer, member | In-app | Owner decision [C-69] |

Preferences are stored per user in `notification_preferences` (Stage A, DATABASE-SCHEMA §15.8), replacing `members.notification_prefs`, because trainers need them too. Booking decisions, receipts and security notices can't be switched off in-app.

## 6. Data requirements
`notifications`, `announcements`, `announcement_reads`, `email_outbox`, member preferences in `members.notification_prefs` (jsonb).

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

Notifications are rows created by domain functions and jobs; realtime pushes them to the bell. Emails go through the outbox ([BACKGROUND-JOBS](../06-architecture/BACKGROUND-JOBS.md)) with `dedupe_key` preventing duplicates. Email templates: React Email components rendered in the Edge Function [Proposed], plain-text alternative always included, sender `MuscleHub <hello@{domain}>` (Q-03), SPF/DKIM/DMARC configured.

## 8. Validation
Announcement title 3–80, body ≤ 2000, publish_at ≥ now − 5 min, expires_at > publish_at.

## 9. Error states
Email failures retried up to 5 times, then visible in System → Email log (owner). Bell fetch failure → silent retry; never blocks the page.

## 10. Edge cases
Member without email → in-app only. Member without app login → reminders via email only. Duplicate job run → dedupe keys prevent double sends. Announcement edited after publishing → updates in place (no re-notify unless "Notify again").

## 11. Security considerations
Notifications RLS by `recipient_user_id`; no sensitive data (no amounts beyond receipts to the owner of the payment; no health data) in email subjects; unsubscribe link for non-transactional emails.

## 12. Acceptance criteria
- [ ] AC-NT-01: A membership ending in 7 days triggers exactly one 7-day reminder (in-app + email) even if the job runs twice.
- [ ] AC-NT-02: An announcement published for all members appears on Home and in the bell within 5 s for online members.
- [ ] AC-NT-03: Turning off reminder emails stops reminder emails but not receipts.
