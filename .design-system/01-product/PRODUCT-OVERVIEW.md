# Product Overview

## What MuscleHub is

MuscleHub is a gym operating system for one independent Indian gym at launch, with room to grow to several gyms and branches. It replaces three things the gym does today with paper, WhatsApp and spreadsheets:

1. **Being found and chosen.** A premium, SEO-strong website that wins local searches ("gym near me", "gym in <area>") and turns visitors into enquiries.
2. **Running the floor.** Each member gets a unique QR card. Reception scans it to check the member in and out, and the system knows who is inside, who is valid, and who owes money.
3. **Keeping members.** A mobile app where members follow workouts, log sets, watch their body metrics change and build streaks, so they renew.

Behind all three is an owner dashboard. It reports members, memberships, offline payments, expenses and attendance from real records.

## Who it serves

| Role | Experience | Core job |
|---|---|---|
| Prospect (anonymous) | Public website | Decide whether to join; send an enquiry or ask for a free trial. |
| Member | Member app (phone) | Get in fast, know what to train, see progress, stay valid. |
| Receptionist | Admin dashboard (scanner-first) | Register members, scan QR codes, record payments, answer "am I valid?". |
| Owner | Admin dashboard (analytics-first) | Know the money, the members and the trends; configure the gym. |
| Trainer | **Trainer Portal** (separate app, phone-first) [C-66] | Confirm or decline bookings, run sessions, follow clients' packages and usage, recommend plans, check in to shifts by QR. Never sees earnings or prices to edit [C-72]. |

Personas are in [USER-PERSONAS](USER-PERSONAS.md).

## Three separate products [C-74]

| Product | What it is | Who controls it |
|---|---|---|
| Gym Membership | Access to the gym, with its own validity and status | Owner (plans, prices); reception sells |
| Trainer Package | A number of PT sessions with a trainer, duration, price, balance and expiry | Owner/admin set prices; member requests; reception records the offline payment |
| Workout Plan | Exercises, sets, reps, rest and structure | The member owns it; trainers recommend [C-67] |

They are never sold or stored as one combined subscription.

## Business model constraints

- **No online payments** [C-30]. Money changes hands at the desk (cash, UPI, bank transfer). Staff record it. Membership validity is computed from membership records, and payment status from payment records. The two are **independent** [C-08].
- **Single gym first** [T-07], multi-gym ready [C-21].

## Product pillars

| Pillar | What it means in practice |
|---|---|
| **Truthful numbers** | Every metric is a SQL query over recorded rows. No demo metrics in production [C-27]. |
| **Fast at the desk** | A scan-to-result round trip under 1 s on gym Wi-Fi; manual search is always one tap away. |
| **Auditable by default** | Money, memberships, attendance corrections, QR regeneration and settings changes all write audit rows [C-26]. |
| **Premium, not generic** | Editorial website; a phone app that feels native; a calm, dense admin. See [DESIGN-PRINCIPLES](../03-design-system/DESIGN-PRINCIPLES.md). |
| **Private by default** | Members see only their own data. Progress photos are private. Permissions live in the database [C-28]. |

## Success measures (to instrument; targets to be set with the owner)

| Measure | Source |
|---|---|
| Website enquiries per month, enquiry → member conversion | `leads` |
| Median desk check-in time (scan → result shown) | `scan_events.latency_ms` |
| Share of active members who opened the app in the last 30 days | Auth `last_sign_in_at` |
| Renewal rate, churn | `memberships` (definition in [BUSINESS-ANALYTICS](../05-features/BUSINESS-ANALYTICS.md)) |
| Collected revenue vs expenses | `payments`, `expenses` |
| Core Web Vitals (p75, mobile): LCP < 2.5 s, INP < 200 ms, CLS < 0.1 | Vercel Speed Insights |

## Out of scope for this product (not just v1)

- Online payment collection or subscriptions.
- Hardware turnstiles or door locks (a kiosk/turnstile integration is Future, behind the same scan API).
- Medical advice. Exercise content is general guidance with safety notes.
