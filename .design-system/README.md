# MuscleHub — Design System & Product Specification

> **Status (2026-12-11):** Phase 1A, Frontend (demo data), in progress: F1, F2, F3, F4.1, F4.2.1 and F4.2.2a approved; F4.2.2b built and awaiting review ([PROGRESS-TRACKER](09-development/PROGRESS-TRACKER.md)). *Superseded line, kept for history: "Phase 0 (documentation). No application code exists yet."*
> **Stage B (2026-12-11): architecture blueprint, documentation and Figma only, awaiting owner approval.** Start with [DECISION-SUMMARY](01-product/DECISION-SUMMARY.md) (what is confirmed, what is recommended, what needs the owner, plus the approval checklist). Then [IMPLEMENTATION-ARCHITECTURE](06-architecture/IMPLEMENTATION-ARCHITECTURE.md), [DATABASE-COMPARISON](06-architecture/DATABASE-COMPARISON.md) ("Why PostgreSQL?"), the schema relationship review in [DATABASE-SCHEMA §16](06-architecture/DATABASE-SCHEMA.md), and the Figma page **Architecture** (frames 01–10 plus 05b) in the design file. QR timing is now a 20 s step with each code valid 30 s, matching the approved screens (ADR-006, SA-05). Implementation has not started.
> **Architecture (C-31…C-33):** Supabase is the confirmed *future* backend but is **deferred**. The current phase has no Supabase packages, clients, migrations or env vars, and the app must run without it ([FRONTEND-DATA-STRATEGY](06-architecture/FRONTEND-DATA-STRATEGY.md)); demo data lives in browser `localStorage`, and nothing (website included) launches to production before Phase 1B. Next.js lives at the **repository root** with code in `src/` ([PROJECT-STRUCTURE](08-engineering/PROJECT-STRUCTURE.md)). **pnpm only** (pnpm 10, Node.js 22 LTS): never npm or yarn. Decisions C-31…C-39.
> **Spelling (C-79, 2026-12-11):** the brand is **MuscleHub** (it replaces "Mussel Hub", C-01). Domain `musclehub.com`. Code, spec and Figma were renamed on 2026-12-11. Only the GitHub repository (`test-mussel`) and the local folder (`mussel-hub`) keep the old name. Any other "Mussel Hub" you find is a leftover; rename it.
> **Stage A (2026-12-11):** the owner confirmed the Trainer Portal as a fourth experience and the rules C-66…C-77 (usernames, booking confirmation, 12-hour cancellation, earnings visibility, deactivated packages, product separation, QR security, server-side authority). Architecture proposals SA-01…SA-12 (database, app shape, ledger, booking constraints, rotating QR, no Redis) **await owner approval**; no implementation starts before it. See [DATABASE-COMPARISON](06-architecture/DATABASE-COMPARISON.md), [ADRs](06-architecture/adr/README.md), [IMPLEMENTATION-ROADMAP](09-development/IMPLEMENTATION-ROADMAP.md).
> **Last updated:** 2026-12-11

This directory is the **single source of truth** for building MuscleHub, a gym management and fitness tracking platform with **four** connected experiences sharing one backend, one identity system and one data model [C-75]:

| Experience | Primary device | Visual direction | Doc |
|---|---|---|---|
| Public marketing website | All, SEO-critical | White editorial, black contrast bands, lime accent | [PUBLIC-WEBSITE](04-experiences/PUBLIC-WEBSITE.md) |
| Member fitness application | Phone (mobile-first PWA) | Dark black/deep-teal, cyan highlights, glass nav | [MEMBER-APPLICATION](04-experiences/MEMBER-APPLICATION.md) |
| Trainer Portal [C-66] | Phone-first, tablet and desktop layouts | Member App's dark photo language: navy base, blue/warm ambient light, white glass cards, floating tab bar; dark only | [TRAINER-APPLICATION](04-experiences/TRAINER-APPLICATION.md) |
| Owner / staff admin dashboard | Desktop-first, works on tablet/phone | Neutral SaaS surfaces, lime accent, light + dark | [ADMIN-DASHBOARD](04-experiences/ADMIN-DASHBOARD.md) |

> **Known visual-direction gap (not changed here):** the Figma Member App uses "White Glass" over dark photos and the Figma Admin was restyled to "Minimal Navy & Frosted White" (pending owner review). The rows above still describe the earlier tokens (C-20). Reconciling them is a design decision for the owner, logged as a Stage A risk; tokens are not changed in this update.

## How to read this

1. Start with [DECISIONS-LOG](01-product/DECISIONS-LOG.md): every confirmed decision, every assumption and every open question in one place. **If a document and the decisions log disagree, the decisions log wins**, and the document is a bug.
2. Read [PRODUCT-OVERVIEW](01-product/PRODUCT-OVERVIEW.md) and [PRODUCT-REQUIREMENTS](01-product/PRODUCT-REQUIREMENTS.md).
3. Before touching data access, read [FRONTEND-DATA-STRATEGY](06-architecture/FRONTEND-DATA-STRATEGY.md) (current phase). Before backend work (Phase 1B), read [DATABASE-SCHEMA](06-architecture/DATABASE-SCHEMA.md) and [AUTHORIZATION-AND-PERMISSIONS](06-architecture/AUTHORIZATION-AND-PERMISSIONS.md).
4. Before touching the UI, read [DESIGN-PRINCIPLES](03-design-system/DESIGN-PRINCIPLES.md), [COLOR-TOKENS](03-design-system/COLOR-TOKENS.md) and [TYPOGRAPHY](03-design-system/TYPOGRAPHY.md).
5. Follow [IMPLEMENTATION-PLAN](09-development/IMPLEMENTATION-PLAN.md) and update [PROGRESS-TRACKER](09-development/PROGRESS-TRACKER.md) as work lands.

## Labels used in every document

| Label | Meaning |
|---|---|
| **[Confirmed]** | Decided by the product owner. Do not change without a new decision in the log. |
| **[Proposed]** | A recommendation from this specification. Safe to build; can be revised. |
| **[Assumption]** | A gap filled to keep work moving. Must be validated (each has an ID `A-xx` in the decisions log). |
| **[Open]** | Unresolved. Do not build behaviour that depends on it (each has an ID `Q-xx`). |
| **v1 / Phase 2 / Future** | Delivery phase, defined in [FEATURE-ROADMAP](01-product/FEATURE-ROADMAP.md). |

## Directory map

```
.design-system/
├── README.md                      ← you are here
├── 01-product/                    what we are building and why
│   ├── PRODUCT-OVERVIEW.md
│   ├── PRODUCT-REQUIREMENTS.md
│   ├── USER-PERSONAS.md
│   ├── USER-JOURNEYS.md
│   ├── FEATURE-ROADMAP.md
│   ├── DECISIONS-LOG.md           confirmed / assumptions / constraints
│   ├── OPEN-QUESTIONS.md
│   └── GLOSSARY.md                exact meaning of every business term
├── 02-brand/
│   ├── BRAND-IDENTITY.md
│   ├── VISUAL-DIRECTION.md
│   ├── DESIGN-REFERENCES.md       what we take from each of the 10 references
│   └── CONTENT-PLACEHOLDERS.md    placeholder assets and copy rules
├── 03-design-system/
│   ├── DESIGN-PRINCIPLES.md
│   ├── COLOR-TOKENS.md
│   ├── TYPOGRAPHY.md
│   ├── SPACING-AND-LAYOUT.md
│   ├── COMPONENT-SYSTEM.md
│   ├── ICONOGRAPHY.md
│   ├── GLASSMORPHISM.md           glass + restrained neumorphism
│   ├── THEMING.md
│   ├── DATA-VISUALIZATION.md      validated chart palettes and chart rules
│   └── RESPONSIVE-DESIGN.md
├── 04-experiences/
│   ├── PUBLIC-WEBSITE.md
│   ├── MEMBER-APPLICATION.md
│   ├── ADMIN-DASHBOARD.md
│   └── TRAINER-APPLICATION.md     Trainer Portal (fourth experience, C-66)
├── 05-features/                   one file per module, 12-part structure
│   ├── AUTHENTICATION.md
│   ├── MEMBER-MANAGEMENT.md
│   ├── MEMBERSHIPS.md
│   ├── OFFLINE-PAYMENTS.md
│   ├── QR-ATTENDANCE.md           critical module
│   ├── WORKOUT-LIBRARY.md
│   ├── EXERCISE-STARTER-CATALOG.md
│   ├── WORKOUT-TRACKING.md
│   ├── FITNESS-PROGRESS.md
│   ├── STREAKS-AND-ACHIEVEMENTS.md
│   ├── TRAINER-MANAGEMENT.md
│   ├── TRAINER-PACKAGES.md        packages, pricing, session-credit ledger
│   ├── BOOKINGS.md                booking lifecycle, cancellation policy
│   ├── NUTRITION.md
│   ├── LEADS-AND-ENQUIRIES.md
│   ├── NOTIFICATIONS.md
│   ├── EXPENSES.md
│   ├── GYM-SETTINGS.md
│   ├── AUDIT-LOGS.md
│   └── BUSINESS-ANALYTICS.md
├── 06-architecture/
│   ├── TECH-STACK.md              includes Supabase vs PocketBase reasoning
│   ├── DATABASE-COMPARISON.md     Why PostgreSQL: Supabase, MongoDB, Firestore, Neon, MySQL (Stage B)
│   ├── IMPLEMENTATION-ARCHITECTURE.md  target Next.js + Supabase build plan (Stage B, proposed)
│   ├── adr/                       architecture decision records ADR-001…ADR-010
│   ├── FRONTEND-DATA-STRATEGY.md  service contracts + mock data (current phase)
│   ├── APPLICATION-ARCHITECTURE.md  current (mock) and target (Supabase)
│   ├── DATABASE-SCHEMA.md         target; deferred to Phase 1B
│   ├── API-ARCHITECTURE.md
│   ├── AUTHORIZATION-AND-PERMISSIONS.md
│   ├── STORAGE-STRATEGY.md
│   ├── BACKGROUND-JOBS.md
│   └── SECURITY.md
├── 07-motion/
│   ├── ANIMATION-PRINCIPLES.md
│   ├── MOTION-TOKENS.md
│   ├── MOTION-GUIDELINES.md       Motion (Framer Motion) responsibilities
│   ├── GSAP-GUIDELINES.md
│   └── SCROLL-ANIMATIONS.md
├── 08-engineering/
│   ├── PROJECT-STRUCTURE.md       repo root + src/ layout, pnpm
│   ├── CODING-STANDARDS.md
│   ├── COMPONENT-ARCHITECTURE.md
│   ├── PERFORMANCE.md
│   ├── ACCESSIBILITY.md
│   ├── SEO.md
│   ├── TESTING.md
│   └── DEPLOYMENT.md
└── 09-development/
    ├── IMPLEMENTATION-PLAN.md
    ├── IMPLEMENTATION-ROADMAP.md  Stage B phases 0–7 (proposed)
    ├── DEVELOPMENT-PHASES.md      1A frontend → 1B backend → launch
    ├── ACCEPTANCE-CRITERIA.md     cross-module release gate
    └── PROGRESS-TRACKER.md
```

## Non-negotiable rules (summary)

Rules 1, 3, 4, 5 and 6 describe the **production** system. They are enforced by the database from Phase 1B. In Phase 1A the mock service layer reproduces them for the UI but doesn't enforce them, and it is never presented as production functionality.

1. **Attendance:** many sessions per member per gym-day, **at most one attendance credit** per member per gym-day, enforced by a database unique constraint. See [QR-ATTENDANCE](05-features/QR-ATTENDANCE.md).
2. **App login ≠ gym attendance.** Checking out of the gym never signs a member out of the app, and the reverse.
3. **Automatic checkout** runs in the database scheduler (`pg_cron`), never in a browser. Every checkout records its source: `scanner_staff`, `manual_staff`, `system_auto` or `correction`.
4. **Money is append-only.** Payments are never edited or deleted. Corrections are new reversal or adjustment records. Every figure comes from recorded transactions, never from frontend counters or hardcoded numbers.
5. **Membership history is append-only.** Renewals create new membership rows. Freezes and extensions are adjustment rows.
6. **Permissions are enforced in Postgres** (RLS + `SECURITY DEFINER` functions), not by hiding navigation.
7. **Every tenant row carries `gym_id`** so multi-gym support is additive, not a rewrite.
8. **No placeholder may ship as if it were real.** Placeholder prices, photos and bios are flagged in [CONTENT-PLACEHOLDERS](02-brand/CONTENT-PLACEHOLDERS.md).
9. **The UI reaches data only through `src/services`.** No backend SDK is imported by pages or components, so the mock → Supabase swap needs no rewrite [C-31].
10. **pnpm only, Next.js at the repo root with `src/`** [C-32, C-33].

## Skills and references used

| Reference | How it is used |
|---|---|
| Ponytail (`dietrichgebert/ponytail`) | It is a "smallest complete change" engineering ruleset, **not** a questionnaire. Its rules govern implementation ([CODING-STANDARDS](08-engineering/CODING-STANDARDS.md)). The question-first discipline is kept through the decisions log and open-questions list. |
| Emil Kowalski `apple-design` skill | Motion physics, interaction feedback, glass materials, reduced-motion/transparency/contrast handling ([ANIMATION-PRINCIPLES](07-motion/ANIMATION-PRINCIPLES.md)). |
| Benji Taylor `stageshow` skill | Its review checklist (framing, hierarchy, density, motion, polish) is adapted into the anti-generic UI review in [DESIGN-PRINCIPLES](03-design-system/DESIGN-PRINCIPLES.md). Stageshow itself is for building faux product UI demos; we use it only for marketing demos of the app, if any. |
| GoogleChrome `modern-web-guidance` | Baseline browser policy, CWV, forms, images, fonts ([PERFORMANCE](08-engineering/PERFORMANCE.md), [ACCESSIBILITY](08-engineering/ACCESSIBILITY.md)). |
| Family.co / Apple product pages | Editorial typography and whitespace ([TYPOGRAPHY](03-design-system/TYPOGRAPHY.md)). |
