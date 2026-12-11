# User Personas

Personas are archetypes built from the confirmed context (an independent Indian gym, offline payments, phone-first members). They are **not** research findings. Validate them with the owner and two or three members before Phase 2.

---

## 1. Ravi — Gym owner

- **Context:** Owns one gym and is there mornings and evenings. Uses a laptop at home and a phone at the gym.
- **Today:** Tracks fees in a register and an Excel sheet. Learns who has expired only when they show up. Can't say what last month's profit was without an afternoon of reconciling.
- **Goals:** Know daily collections, who is expiring this week, how many members actually come in, and whether the gym is profitable.
- **Frustrations:** Reception forgetting to record UPI payments; members arguing about their expiry date; numbers that don't match.
- **Needs from MuscleHub:** An overview that is right; an expiring-soon list he can call down; an audit trail when numbers look odd; settings he controls (hours, grace days, plans).
- **Design implication:** Desktop dashboard, dense but calm. Every KPI drills down to the rows behind it. Financial screens are owner-only.

## 2. Priya — Receptionist

- **Context:** Works the desk during peak hours (6–10 am, 5–9 pm) on a tablet or phone mounted at the desk. Up to 40 people arrive in 15 minutes.
- **Goals:** Get people in fast; register a new member in under two minutes; take a payment and hand over a receipt.
- **Frustrations:** Slow apps; not knowing if someone is valid; members who "forgot" their card.
- **Needs:** A scanner that answers instantly in large, unmistakable colour and text; manual search by name, phone or `MH-` code; one-screen payment entry.
- **Limits:** Cannot see revenue, edit past payments or issue refunds [C-14].
- **Design implication:** Scanner-first layout, big touch targets, results readable from 1 m away, keyboard-friendly search.

## 3. Arjun — Committed member (24)

- **Context:** Trains five days a week and follows a push/pull/legs split. Always has his phone.
- **Goals:** Log sets quickly between rests, see PRs, keep his streak.
- **Frustrations:** Notes apps lose history; typing on a sweaty phone.
- **Needs:** Pre-filled set rows from last time, big steppers, a rest timer, PR celebration that doesn't get in the way.
- **Design implication:** The workout logger is the most-used screen. It must work one-handed and offline-tolerant (queued writes).

## 4. Meera — Returning beginner (38)

- **Context:** Joined to lose weight. Unsure which machines to use. Comes three times a week after work.
- **Goals:** Know what to do today; learn correct form; see the scale and waist moving.
- **Frustrations:** Feeling lost; jargon.
- **Needs:** "Today's workout" on the home screen, exercise pages with clear steps and safety notes, a simple body-metrics chart, a weekly goal rather than a punishing daily streak.
- **Design implication:** Plain language, progressive disclosure, encouraging (not gamified-to-anxiety) achievements.

## 5. Sameer — Prospect (29)

- **Context:** Just moved to the area. Searches "gym near me" on his phone and compares three gyms.
- **Goals:** See the space, the equipment, the prices and the timings; check reviews; talk to someone.
- **Needs:** Fast mobile pages, real photos (placeholders until provided [C-03]), clear plans, a one-tap call or WhatsApp link, and a short free-trial form.
- **Design implication:** The SEO-strong, image-led website; local business structured data; the enquiry form above the fold on plan pages.

## 6. Kavya — Trainer

- **Context:** Floor trainer with about 20 assigned members.
- **Goals:** Assign routines, see who skipped, adjust plans, and note injuries.
- **Needs:** A roster of assigned members only; template builder; progress view; private notes.
- **Design implication:** Trainers use the separate Trainer Portal (phone-first, Member App visual language), not admin components [C-66]. See [TRAINER-APPLICATION](../04-experiences/TRAINER-APPLICATION.md). (The Figma demo trainer is the fictional Kavya Rao; the code's owner persona is Kavya Iyer. Rename one before the trainer demo data is built to avoid confusion.)
