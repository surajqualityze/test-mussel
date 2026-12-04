# Acceptance Criteria: Release Gate

Module-level criteria live in each feature and experience document (IDs `AC-<MODULE>-nn`). This document lists the **cross-cutting release gate** for v1 and indexes the module criteria.

## Index of module criteria
| Module | IDs | Doc |
|---|---|---|
| Authentication | AC-AUTH-01…07 | [AUTHENTICATION](../05-features/AUTHENTICATION.md) |
| Members | AC-MEM-01…06 | [MEMBER-MANAGEMENT](../05-features/MEMBER-MANAGEMENT.md) |
| Memberships | AC-MSH-01…11 | [MEMBERSHIPS](../05-features/MEMBERSHIPS.md) |
| Payments | AC-PAY-01…09 | [OFFLINE-PAYMENTS](../05-features/OFFLINE-PAYMENTS.md) |
| Attendance | AC-ATT-01…19 | [QR-ATTENDANCE](../05-features/QR-ATTENDANCE.md) |
| Library | AC-WL-01…05 | [WORKOUT-LIBRARY](../05-features/WORKOUT-LIBRARY.md) |
| Workout tracking | AC-WT-01…07 | [WORKOUT-TRACKING](../05-features/WORKOUT-TRACKING.md) |
| Progress | AC-FP-01…04 | [FITNESS-PROGRESS](../05-features/FITNESS-PROGRESS.md) |
| Streaks | AC-SA-01…05 | [STREAKS-AND-ACHIEVEMENTS](../05-features/STREAKS-AND-ACHIEVEMENTS.md) |
| Leads | AC-LD-01…04 | [LEADS-AND-ENQUIRIES](../05-features/LEADS-AND-ENQUIRIES.md) |
| Notifications | AC-NT-01…03 | [NOTIFICATIONS](../05-features/NOTIFICATIONS.md) |
| Expenses | AC-EX-01…03 | [EXPENSES](../05-features/EXPENSES.md) |
| Settings | AC-GS-01…03 | [GYM-SETTINGS](../05-features/GYM-SETTINGS.md) |
| Audit | AC-AL-01…03 | [AUDIT-LOGS](../05-features/AUDIT-LOGS.md) |
| Analytics | AC-AN-01…04 | [BUSINESS-ANALYTICS](../05-features/BUSINESS-ANALYTICS.md) |
| Website | AC-WEB-01…07, AC-SEO-01…04, AC-SCR-01…04 | [PUBLIC-WEBSITE](../04-experiences/PUBLIC-WEBSITE.md), [SEO](../08-engineering/SEO.md), [SCROLL-ANIMATIONS](../07-motion/SCROLL-ANIMATIONS.md) |
| Member app | AC-APP-01…06 | [MEMBER-APPLICATION](../04-experiences/MEMBER-APPLICATION.md) |
| Admin | AC-ADM-01…06 | [ADMIN-DASHBOARD](../04-experiences/ADMIN-DASHBOARD.md) |
| Frontend data strategy | AC-FDS-01…10 | [FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md) |
| Security | Security checklist | [SECURITY §7](../06-architecture/SECURITY.md) |
| Phase 2 | AC-TR-*, AC-TRX-*, AC-NU-*, AC-FP-03 | Trainer, Nutrition, Progress photos |

## Phase 1A exit gate (frontend, mock data)

Supabase is deferred [C-31], so Phase 1A verifies module criteria at the **UI level** against the mock service layer:
- **Verified in Phase 1A:** screens, states (loading, empty, error, offline, permission-denied), copy, flows, validation messages, responsive layouts, motion and reduced-motion, accessibility, SEO markup, and the business-rule *examples* via the mock rules (e.g. A-01 date table, duplicate window, one credit per day).
- **Verified only in Phase 1B:** anything a database, real auth or a scheduler must guarantee. That includes RLS and RPC permission enforcement, constraints and concurrency, append-only guarantees, receipt sequences, scheduled jobs (auto-checkout, reminders, streaks), email delivery, persistence, and the analytics answer sheet on SQL fixtures.

Phase 1A gate:
- [ ] FE-01: AC-FDS-01…10 pass (incl. no hydration errors and demo-only notices on public forms).
- [ ] FE-02: UI-level parts of every v1 module criterion pass in Playwright against the mock.
- [ ] FE-03: axe clean on all routes in each surface/theme; visual regression approved (light/dark admin).
- [ ] FE-04: CWV budgets met on preview deployments (website routes).
- [ ] FE-05: Owner walkthrough on a private/password-protected preview deployment [C-36]; UI approved.

Passing the Phase 1A gate does **not** permit a production launch, including the public website [C-34].

## v1 release gate (all must pass, after Phase 1B)

### Business integrity
- [ ] RG-01: One attendance credit per member per gym day is enforced by the database under concurrent scans (test evidence).
- [ ] RG-02: Auto-checkout runs on schedule in production for 7 consecutive days with zero errors in `job_runs`.
- [ ] RG-03: Every checkout has a non-null `check_out_source`; auto-closed sessions are distinguishable in UI, exports and reports.
- [ ] RG-04: Payments, adjustments, scan events and audit logs are append-only for every role (DB test).
- [ ] RG-05: Every dashboard and report number equals the analytics answer sheet on the fixture dataset.
- [ ] RG-06: No hardcoded metric values in UI code (grep + review sign-off).
- [ ] RG-07: Gym check-out never affects app authentication (e2e).

### Security and privacy
- [ ] RG-08: RLS matrix test passes for all tables and roles; no table without RLS.
- [ ] RG-09: Owner MFA enforced; CSP and security headers present; service role key absent from client bundles (bundle scan).
- [ ] RG-10: Privacy policy, consent texts and retention decisions approved (Q-04, Q-10).

### Quality
- [ ] RG-11: WCAG 2.2 AA: axe clean on all routes; manual keyboard and screen-reader passes done for J-2, J-3, J-6.
- [ ] RG-12: CWV budgets met on staging with production-like data; Lighthouse CI budgets green.
- [ ] RG-13: Admin renders correctly in light and dark (visual regression approved).
- [ ] RG-14: Reduced motion and reduced transparency verified on all three surfaces.
- [ ] RG-15: Anti-generic UI review completed for Home, member Home, admin Overview and Scanner, with findings resolved.

### Operations
- [ ] RG-16: Backups verified by a restore drill; off-site dump job green.
- [ ] RG-17: Monitoring alerts for job failures and email failures tested.
- [ ] RG-18: Placeholders replaced or hidden in production (placeholder check passes).
- [ ] RG-19: Owner and receptionists trained; desk guide printed.
- [ ] RG-20: Q-01, Q-02, Q-03 answered and reflected in settings/content.
- [ ] RG-21: Production runs on the Supabase data source; no mock runtime, mock auth, mock permissions, demo data or dev tool is reachable in the production build (build guard + bundle marker scan) [C-31, C-37]. Service contracts and fixtures remain in the repository.
