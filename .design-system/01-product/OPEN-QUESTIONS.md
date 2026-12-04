# Open Questions

Unresolved items. **Do not build behaviour that depends on an open question** beyond the stated safe default. When one is answered, move it into [DECISIONS-LOG](DECISIONS-LOG.md) as a confirmed decision and update the affected docs.

| ID | Question | Why it matters | Safe default until answered | Blocks | Owner |
|---|---|---|---|---|---|
| Q-01 | Gym's legal name, address, geo-coordinates, phone, WhatsApp number, Google Business Profile URL? | Local SEO, JSON-LD, footer, receipts. | Settings fields exist; values empty; JSON-LD omits missing fields. | Website launch | Owner |
| Q-02 | Actual plan catalogue and prices (incl. registration/joining fee?) | Plans page, selling flow. A joining fee would be a separate line item. | Placeholder plans flagged `is_placeholder`; not publicly visible in production. | Website launch, go-live | Owner |
| Q-03 | Production domain? | Canonical URLs, email sender domain (SPF/DKIM). | `NEXT_PUBLIC_SITE_URL` env. | Website launch | Owner |
| Q-04 | DPDP Act 2023: privacy policy wording, consent text for health data (body metrics, photos), retention period after membership ends, grievance contact. | Legal compliance for personal and health data. | Explicit consent checkbox at invite acceptance; data kept while member exists; erasure by anonymisation [A-19]. **Needs legal review before go-live.** | Go-live | Owner + legal |
| Q-05 | Are under-18 members allowed? Guardian consent? | Registration validation, consent flow. | DOB optional; no age gate. | Registration finalisation | Owner |
| Q-06 | Default freeze limits per plan? | Plan defaults. | Proposed: monthly 0 days; quarterly 7 days/1 freeze; half-yearly 15/2; annual 30/3. Editable per plan. | None (editable) | Owner |
| Q-07 | Should members see their own outstanding balance in the app? | Member membership screen. | Hidden from members; staff-only warning [C-08]. | None | Owner |
| Q-08 | Confirm the workout streak definition [A-10] (weekly goal-based vs daily). | Streak logic, UI copy. | Weekly goal-based. | None | Owner |
| Q-09 | Are personal-training packages or add-ons (locker, towel) sold separately? | Plan model may need `plan_kind = addon` and sessions counting. | Not modelled; custom plan can represent them. | Phase 2 | Owner |
| Q-10 | Is a health questionnaire (PAR-Q) or liability waiver required at registration? | Registration flow, storage of signed consent. | Not collected. | Go-live (legal) | Owner + legal |
| Q-11 | Expense category list? | Expense form and reports. | Rent, Salaries, Utilities, Equipment, Maintenance, Marketing, Supplies, Software, Taxes & Fees, Other. | None (editable) | Owner |
| Q-12 | Day passes or walk-in visitors? | Would need non-member attendance or a 1-day plan. | Use a custom 1-day plan sold to a registered member record. | None | Owner |
| Q-13 | Trainer compensation or commission tracking? | Phase 2 trainer scope. | Out of scope. | Phase 2 | Owner |
| Q-14 | How should vendor refunds/credits be recorded in expenses? | Expenses don't allow negative amounts. | Void and re-enter the corrected expense. | None | Owner |
| Q-15 | Which licensed food-composition dataset for Phase 2 nutrition (e.g., NIN IFCT 2017 licensing)? | Legal use of nutrient data. | Not built until answered. | Phase 2 nutrition | Owner + dev |
| Q-16 | Is there existing member/payment data to import at launch (register, Excel)? | One-off import tool in L1. | Assume yes; build a CSV import with dry run. | L1 | Owner |
| Q-17 | Which website claims are true for this gym? (a) “Certified coaches”: which certifications, and on the floor when? (b) “Your first session is on us”: is the first session free, and on what terms (one day, booking needed, ID)? (c) Which training formats exist: strength training, personal coaching, group training, beginner start? (d) Floor plan, zones, equipment and amenities (lockers, showers, Wi-Fi, parking, body composition check). (e) Community copy (“More than a gym”) and first-visit steps. (f) How coaching works (technique-first teaching, written plans, progress check-ins) for home §11. (g) Which programs run (strength, fat loss, beginners, functional), their sample weeks and exercises (coach review). | Home §7–11, §12b, §15 and the footer; F3.3 programs/trainers pages. | Shown as examples with a visible “Placeholder.” note beside each (`data-placeholder`); contact/socials show “To be confirmed”/“Soon”. Not final copy. | Website launch | Owner |
