# Security

> **Target architecture: deferred to Phase 1B** [C-31]. This document specifies the Supabase backend that MuscleHub will use. None of it is installed, configured or required in the current phase (Phase 1A, frontend). Until then, the UI runs on the mock service layer described in [FRONTEND-DATA-STRATEGY](FRONTEND-DATA-STRATEGY.md), whose contracts mirror this design. In Phase 1A the security controls that apply are the frontend ones (headers/CSP, input validation, dependency audit with `pnpm audit`, no secrets in the client). Mock auth provides no real security.

## 1. Threat model (summary)

| Asset | Threat | Control |
|---|---|---|
| Member personal and health data | Another member or the public reads it | RLS self-only policies; no service role in rendering paths; `noindex` on app/admin |
| Money records | Receptionist edits or deletes history; insider fraud | Append-only tables (no UPDATE/DELETE grants), reversal-only corrections, owner-only refunds, audit trail, sequential receipts (gaps would show) |
| Attendance | Fake check-ins, shared QR codes | QR is a random secret validated server-side; photo shown on scan for visual match; duplicate suppression; scan_events log; regeneration |
| QR credential | Guessing or forging | 256-bit random token; no PII; no member ID inside; per-token lookup; brute force impractical, plus scanner is staff-authenticated |
| Accounts | Credential stuffing, weak passwords | Supabase Auth rate limits, leaked-password protection (HIBP) on, min length 10, CAPTCHA on login after failures [Proposed: Turnstile via Supabase Auth captcha] |
| Staff accounts | Takeover gives financial access | Owner MFA (TOTP) **required**; receptionist MFA recommended; 12 h idle re-auth for staff [A-24] |
| Public lead form | Spam, abuse | Honeypot, server-side rate limit per IP hash (5/hour), Zod validation, BotID [Proposed] |
| Tenancy (future) | Cross-gym data access | Every policy and function keyed by `gym_id`; functions verify target rows belong to `p_gym` |

## 2. Supabase configuration checklist

- RLS **enabled and forced** on every table in `public`. CI check: a pgTAP test lists tables without RLS and fails.
- `anon` role: only `submit_lead` and `public_plans` executable; no table SELECT.
- `SECURITY DEFINER` functions: `set search_path = ''`, `revoke execute from public, anon`, explicit permission check first.
- Service-role key: server-only env var, used in `src/services/supabase/admin.ts` and the Edge Function only (Phase 1B). Lint rule forbids importing `admin.ts` from client components or from files under `src/app/(site)` and `src/app/(member)`.
- Auth: email confirmations on; invite links expire in 7 days [A-18]; redirect allow-list limited to production + preview domains; JWT expiry 1 h with refresh rotation and reuse detection.
- Database network: SSL enforced; direct DB access restricted (network restrictions) to CI/backup IPs.
- Storage buckets as in [STORAGE-STRATEGY](STORAGE-STRATEGY.md); public buckets contain nothing personal.

## 3. Column-level privacy

| Column | Who may read |
|---|---|
| `members.staff_notes` | Staff with `members.view_staff_notes` via `staff_member_detail()`; never members |
| `payments.notes` | Staff with `payments.view_member`; members read via `member_self_payments` view without notes |
| `member_qr_credentials.token` | Owner member via `get_my_qr`; staff via `staff_get_member_qr` (print); nobody by direct SELECT |
| `progress_photos.*` | Member only (+ explicitly shared trainer) |
| `leads.ip_hash` | Never returned to any client |

## 4. Application security

- **Headers** (via `next.config.ts` headers or `src/proxy.ts`): `Content-Security-Policy` with nonces for scripts (Next.js supports nonce-based CSP), `frame-ancestors 'none'`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), geolocation=(), microphone=()` (camera only for the scanner).
  **In place since 2026-12-23** (`next.config.ts`, tested in `tests/e2e/security-headers.spec.ts`), with two differences: scripts allow `unsafe-inline`, because prerendered pages can't carry a nonce, to be replaced by script hashes before launch; and HSTS leaves out subdomains and preload until the domain is decided (Q-03).
- **Server Actions:** every action re-validates input with Zod and relies on RPC permission checks. Never trust client-supplied `gym_id` without RPC verification.
- **CSRF:** Server Actions are POST with Next.js origin checks; route handlers that mutate are not used.
- **XSS:** React escaping; MDX blog is author-controlled (repo). Announcements render as plain text with line breaks; links are auto-linked with `rel="noopener noreferrer nofollow"`.
- **Exports:** CSV cells beginning with `=`, `+`, `-`, `@`, tab or CR are prefixed with `'` (CSV injection).
- **Uploads:** MIME sniffing and size limits; images re-encoded; PDFs served with `Content-Disposition: attachment` from private buckets.
- **Dependencies:** Renovate/Dependabot weekly; `pnpm audit --audit-level high` in CI (fail on high); `pnpm-lock.yaml` committed; `pnpm install --frozen-lockfile` in CI.
- **Secrets:** Vercel env vars (`vercel env`), Supabase Vault for DB-side secrets (Edge Function shared secret). No secrets in the repo; `.env*` gitignored; `.env.example` lists names only.

## 5. Privacy and compliance (DPDP Act 2023)

Pending legal review (Q-04). Built-in capabilities so compliance is configuration, not rework:
- Consent capture: `members.health_consent_at` at invite acceptance (checkbox + policy version); leads `consent_at`.
- Purpose limitation: health data (body metrics, photos) only visible to the member and explicitly permitted staff.
- Access and export: member can download their data (profile, memberships, payments, attendance, workouts, metrics) as JSON/CSV from Profile → Privacy [Proposed v1.1].
- Erasure: anonymisation [A-19] removes name, phone, email, DOB, address, photos, notes; keeps financial and attendance rows with the anonymised member id for accounting integrity.
- Breach response: owner + developer contacts documented in [DEPLOYMENT](../08-engineering/DEPLOYMENT.md) runbook.

## 6. Logging

- `audit_logs` for business changes (who, what, before/after, reason).
- `scan_events` for every scanner attempt.
- Application logs (Vercel) must not contain tokens, passwords, QR tokens or full phone numbers (mask to last 4). Sentry `beforeSend` scrubs request bodies.

## 7. Security acceptance criteria

- [ ] A member JWT cannot select another member's row in any table (automated test across all tables).
- [ ] A receptionist JWT receives `MH:FORBIDDEN` from `record_refund`, `reverse_payment`, `report_revenue`, `admin_overview` financial block, and gets zero rows from `payments` beyond `view_member` scope.
- [ ] No role can UPDATE or DELETE `payments`, `scan_events`, `audit_logs`, `membership_adjustments`, `attendance_adjustments`.
- [ ] `anon` can execute only `submit_lead` and `public_plans`.
- [ ] Revoked QR returns `qr_revoked` within one request after regeneration.
- [ ] Owner account cannot sign in without MFA once enrolled; enrolment is forced on first owner sign-in.
- [ ] CSP has no `unsafe-inline` for scripts in production.

## 8. Stage A security and business-logic design (2026-12-11) [rules confirmed C-69…C-77; mechanisms Proposed]

| Area | Threat | Control |
|---|---|---|
| **Multi-tenant isolation** | A user edits a request to another gym's ID | The server derives `gym_id` from the session and `gym_staff` / `members` / `trainers` rows [C-77]; every RPC re-checks that each referenced row belongs to `p_gym`; RLS on every table keyed by `gym_id`; pgTAP tests try cross-gym IDs for every RPC |
| **Role spoofing** | A browser claims `role=owner` | Roles are read from the database per request (cached briefly per request only); JWT custom claims are hints, never the authority for writes |
| **Usernames** | Two simultaneous claims; case tricks (`Kavya` vs `kavya`); impersonation via a freed name; username used to guess accounts | `citext` unique index (race-safe final guard); format check constraint; 30-day reservation of old names (SA-10); reserved-word list; history table; generic sign-in errors (trainer username or email, SA-09); usernames never used as foreign keys [C-69] |
| **Booking concurrency** | Two confirmations for one trainer slot; a member in two sessions at once | Exclusion constraints on confirmed bookings per trainer and per participant; advisory lock per trainer in `confirm_booking`; available-credit check under `for update` on the package [ADR-005] |
| **Credit deductions** | Double debit from retry, double tap, job and manual no-show racing | Ledger unique key per booking and participant for debits; idempotency keys on every command; balance derived, never stored; reversals only by owner with reason [ADR-004] |
| **Package pricing** | Trainer or receptionist changes a price; price changes after request | Only `packages.price` (owner) writes `package_prices`; requests snapshot the price; payment must equal the snapshot (`PRICE_MISMATCH`) |
| **Deactivated packages** | A request paid days after deactivation | `expires_at = deactivated_at + 24 h` on waiting requests; `record_package_payment` re-checks expiry inside its transaction; expiry job is idempotent [C-73] |
| **QR attendance** | Screenshot or photo reused; replay; trainer code used at member check-in; static card used as proof | Rotating HMAC codes (new every 20 s, valid 30 s), `qr_code_uses` unique (replay → `QR_REPLAYED`), kind prefix checked against scanner mode (`WRONG_QR_KIND`), one open session per person per gym, idempotent 60 s duplicate window, corrections by request with audit [C-76, ADR-006] |
| **Earnings privacy** | Trainer reads revenue | No `payments` SELECT and no report/earnings functions for trainers; pgTAP asserts `MH:FORBIDDEN` [C-72] |
| **Scanner abuse** | Scripted scanning | Staff session required; per-user rate limit (60/min soft lock) as before; scan events logged |
| **Audit** | Silent changes to bookings, packages, prices, usernames, trainer status | Audit trigger extended to `user_profiles` (username), `trainers`, `trainer_clients`, `package_templates`, `package_prices`, `package_purchase_requests`, `trainer_packages`, `bookings`, `trainer_attendance_sessions`; append-only history tables for bookings, ledger and usernames |

Security acceptance criteria added for Phase 1B:
- [ ] Two concurrent `confirm_booking` calls for overlapping slots: exactly one succeeds, the other gets `SLOT_TAKEN` (pgTAP with two sessions).
- [ ] Concurrent late-cancel and no-show on one booking produce exactly one ledger debit.
- [ ] A replayed QR code within its window is rejected; a trainer code at member check-in is rejected.
- [ ] A trainer JWT gets zero rows from `payments` and `MH:FORBIDDEN` from every revenue/earnings function.
- [ ] A payment for a request deactivated more than 24 h ago fails with `REQUEST_EXPIRED`.
- [ ] Two users claiming the same username (any case) concurrently: one gets `USERNAME_TAKEN`.
