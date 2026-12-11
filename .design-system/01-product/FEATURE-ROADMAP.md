# Feature Roadmap

Phase scope follows [C-18]. Phase boundaries are about *shipping*. The **data model for Phase 2 is designed now** ([DATABASE-SCHEMA](../06-architecture/DATABASE-SCHEMA.md)) so nothing needs reshaping later, but Phase 2 tables are created only when their phase starts. No empty tables ship early (Ponytail: don't build what isn't needed yet).

## v1 — Launch

| Area | Scope |
|---|---|
| Website | All 10 pages, full homepage, SEO, enquiry and free-trial forms, MDX blog [A-26] |
| Auth | Email/password, staff-created members, email invites, reset, role routing |
| Members | CRUD, `MH-` codes, QR credentials, deactivate, detail tabs |
| Memberships | Plans, sell, renew, freeze, extend, cancel, grace, discounts, history |
| Payments | Record, partial, outstanding, refunds/adjustments (owner), receipts |
| Attendance | Scanner, manual search, duplicate suppression, explicit check-out, auto-checkout job, live view, history, corrections, exports |
| Member app | Home, QR card, membership, attendance history, workout library, workout tracking, PRs, body metrics, streaks, weekly goal, badges, notifications, profile |
| Admin | Overview, all v1 modules, reports, expenses, leads, settings, staff, audit log, light/dark |
| Notifications | In-app + email (invite, receipt, expiry reminders, announcements) |

## Phase 2 — Engagement and trainers

| Area | Scope |
|---|---|
| Trainer module | **Moved (2026-12-11):** now a fourth experience, the Trainer Portal [C-66], with packages, bookings and shift attendance, planned in [IMPLEMENTATION-ROADMAP](../09-development/IMPLEMENTATION-ROADMAP.md) phases 4–7. Whether it ships in v1 is Q-25. |
| Progress photos | Private storage, signed URLs, compare view |
| Nutrition | Food log, macros, water, diet plans ([NUTRITION](../05-features/NUTRITION.md)) |
| Challenges | Monthly challenges and leaderboards (opt-in) |
| Blog CMS | Database-backed editor in admin |
| Workout calendar | Planned vs completed calendar |

## Future

| Area | Scope |
|---|---|
| Multi-gym / branches | `organizations`, branch switcher, cross-branch access rules, consolidated reports |
| Self-service kiosk | Member scans a rotating gym QR or a fixed kiosk scans member QRs unattended |
| WhatsApp notifications | Via an approved BSP [C-17] |
| GST invoices | Invoice series, GSTIN, HSN/SAC, tax lines [C-16] |
| Phone OTP login | If SMS budget allows |
| Turnstile/door integration | Same scan API |
| Online payments | Explicitly not planned [C-30]. Revisit only by owner decision. |

## Sequencing rationale

The v1 scope above is unchanged. Delivery is **frontend first** [C-31]: Phase 1A builds every v1 screen against a mock service layer, and Phase 1B integrates Supabase. v1 launches only after Phase 1B. Within each phase the order below holds.

1. Data and permissions first: service contracts and the permission matrix in Phase 1A; the schema and RLS in Phase 1B. Everything else depends on them.
2. Admin members → memberships → payments: the gym can operate on paper-replacement day one.
3. Attendance next: highest daily value, depends on memberships for validity.
4. Member app after attendance: the QR card and attendance history are the reason to install.
5. Website can run in parallel from the start (static content first; plans and lead forms on the mock service, then on the real backend in Phase 1B).

Detailed milestones: [DEVELOPMENT-PHASES](../09-development/DEVELOPMENT-PHASES.md).
