# Leads and Enquiries

Phase: **v1** · R-WEB-04 · A-25

## 1. Purpose
Capture website and walk-in enquiries, follow up, and measure conversion to members.

## 2. User roles
Anonymous visitor (submit), Owner and Receptionist (manage), Owner (export, conversion reports).

## 3. User flows
- **Website forms:** `/contact` (enquiry) and `/free-trial` (free trial) + compact enquiry on `/plans`. Fields: name*, phone*, email, interested plan, preferred time (Morning / Afternoon / Evening), message, consent checkbox* ("I agree to be contacted by Mussel Hub about my enquiry"). Success state replaces the form inline: "Thanks, {first name}. We'll call you within one working day." + WhatsApp link if configured.
- **Manual lead:** admin → Leads → New (walk-in, phone, WhatsApp, referral, social).
- **Pipeline:** board or list views by status: New → Contacted → Trial scheduled → Trial done → Converted / Lost. Drag or a select changes status (logs activity). Follow-up date; overdue follow-ups highlighted.
- **Activity:** notes and call logs on the lead timeline.
- **Convert:** opens the member form pre-filled; on save the lead becomes Converted with `converted_member_id`.

## 4. UI requirements
Leads list: name, phone (tap to call/WhatsApp), source, type, interested plan, status pill, follow-up date, age ("2 d"). Board view (kanban) on desktop; list on mobile. Admin overview tile "New leads (7 d)" and a follow-up reminder list.

## 5. Business rules
| # | Rule |
|---|---|
| LD-1 | A website submission with a phone matching an open (not converted or lost) lead within 7 days updates that lead (appends an activity) instead of creating a duplicate. The activity is an automatic note with no author, starting "Automatic note:" and quoting what the visitor sent [C-54]. A submitted plan that isn't offered is not linked; the message is kept as sent and an automatic note records the submitted id, labelled as an internal reference and never presented as a plan name [C-54, C-55]. |
| LD-2 | Consent required for website leads (`consent_at`). |
| LD-3 | Status changes and notes are append-only activities. |
| LD-4 | Conversion requires creating or linking a member. |
| LD-5 | Lost requires a reason (Price, Location, Timing, Joined elsewhere, No response, Other). |
| LD-6 | Conversion rate (period) = leads created in period now converted ÷ leads created in period. |

## 6. Data requirements
`leads`, `lead_activities`, `membership_plans` (interested plan), `members` (conversion). UTM parameters captured from the landing URL into `utm`.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`submit_lead(p_gym_slug, payload)` (anon): Zod-equivalent checks in SQL, LD-1 dedupe, insert, notify staff (in-app notification + optional email), enqueue confirmation email to the lead if email given. Server action layer adds: honeypot field check, per-IP-hash rate limit (5/hour, 20/day), BotID verification [Proposed]. The IP is stored only as a salted hash. **Phase 1A:** the demo has no real abuse protection: only the honeypot is emulated; there is no rate limit, BotID or IP hashing, and enquiries stay in the visitor's browser, never reaching the gym [C-34, C-54].

### Phase 1A behaviour [C-34]
Public enquiry and free-trial forms are built in full but store submissions only as browser demo data (or not at all without JS), with a demo-only success message. See [PUBLIC-WEBSITE §6](../04-experiences/PUBLIC-WEBSITE.md).

## 8. Validation
Name 2–80; Indian mobile `^[6-9]\d{9}$` (with optional +91); email optional valid; message ≤ 1000; preferred time enum; consent true.

## 9. Error states
Rate limited → "You've already sent a few requests. We'll be in touch soon." Server error → keep the form data, retry button, and show the phone number as a fallback.

## 10. Edge cases
Existing member submits the form → still a lead (source website), flagged "Existing member: MH-00042" for staff. Spam bursts → honeypot plus rate limits; lead list filter "Hide likely spam" for empty-message, link-heavy entries.

## 11. Security considerations
Anon can only execute `submit_lead` (returns `{ok}` only, never data). No lead data exposed publicly. Consent and IP hash for audit. Personal data deleted on request.

## 12. Acceptance criteria
- [ ] AC-LD-01: Submitting the free-trial form creates a `free_trial` lead with UTM data and notifies staff within 1 minute.
- [ ] AC-LD-02: Re-submitting with the same phone within 7 days does not create a second lead.
- [ ] AC-LD-03: Converting a lead creates a member pre-filled from the lead and sets status converted.
- [ ] AC-LD-04: The honeypot-filled submission is silently discarded (the success UI still shows).
