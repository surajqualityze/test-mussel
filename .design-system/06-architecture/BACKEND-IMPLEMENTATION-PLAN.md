# Backend implementation plan (Supabase / PostgreSQL)

Written 2026-12-23. **Plan only.** No Supabase project, package, migration or key exists [C-31], and none may be added until the owner starts Phase 1B. It gives the build order and the points the older documents don't settle. The designs stay in [DATABASE-SCHEMA](DATABASE-SCHEMA.md), [AUTHORIZATION-AND-PERMISSIONS](AUTHORIZATION-AND-PERMISSIONS.md), [API-ARCHITECTURE](API-ARCHITECTURE.md) and [IMPLEMENTATION-ARCHITECTURE](IMPLEMENTATION-ARCHITECTURE.md).

## 1. What the owner provides first

| Needed | Why | Where it goes |
|---|---|---|
| Go-ahead to end C-31 and start the backend | The repository check blocks Supabase packages today | Decision log |
| Answers to SA-01…SA-16 and Q-18, Q-20, Q-22, Q-23, Q-28 | They change tables and rules | Decision log |
| Two Supabase projects in `ap-south-1`: staging, and production on the Pro plan | Real data never shares a project with tests | Owner's Supabase account |
| Domain (Q-03) and an email provider account with DNS access | Reset links and invitations need a verified sender | Provider and DNS |
| A Vercel project linked to the repository, previews protected | Hosting | Owner's Vercel account |
| Privacy text, retention, age rule (Q-04, Q-05) | Health data and consent | Legal pages, consent versions |

The owner creates the accounts and enters the keys in the Vercel and Supabase settings. Keys are never sent in chat or committed.

| Variable | Visible in the browser | Environments |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes | All |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes. Safe only while every table has RLS | All, one project each |
| `SUPABASE_SERVICE_ROLE_KEY` | **Never** | Server only |
| `RESEND_API_KEY` (or the chosen provider's) | **Never** | Server only |
| `DATA_SOURCE` | No | `supabase` on every hosted environment |
| `DEMO_DATA` | No | Never set on a host (C-107) |

## 2. Migrations

One migration per row, in `supabase/migrations`, each with its pgTAP tests. A table is created with RLS enabled **and forced** in the same migration, so there is never an open table between two steps.

| # | Contents | Source | Must be proved before the next |
|---|---|---|---|
| 1 | Extensions, enums, `gyms`, settings, hours, counters | §2, §3 | No table without RLS |
| 2 | `user_profiles`, usernames, `gym_staff`, `permissions`, `role_permissions`, helper functions | §3, §15.3, AUTHORIZATION §2 | The SQL matrix equals `src/lib/permissions/matrix.ts` (generated test) |
| 3 | `audit_logs`, audit trigger, `job_runs`, `email_outbox` | §11 | Nobody can update or delete an audit row |
| 4 | `temporary_credentials`, `account_invitations` | §17 | Section 3 below |
| 5 | `members`, QR credentials, `leads` | §4, §10 | A member reads only their own row |
| 6 | Plans, memberships, adjustments, `membership_requests` | §5, §17 | Date rules pass the same examples as the demo rules |
| 7 | `payments`, receipts, `cash_reconciliations`, `export_log`, `expenses` | §6, §10, §17 | No role can change a payment; two receipts never share a number |
| 8 | Attendance, scans, auto check-out job | §7 | One open visit per member when two scans race |
| 9 | `trainers`, clients, availability, shifts, time off, corrections, trainer attendance | §15.4, §17 | A trainer who isn't active gets zero rows everywhere |
| 10 | PT categories, templates, prices, requests, packages, session ledger | §15.5 | One credit per booking and person, also under retry |
| 11 | `bookings`, participants, history, session records | §15.6 | Two confirmations for one slot: exactly one succeeds |
| 12 | Workouts, progress, recommendations, log sharing | §8, §9, §15.7 | Unshared logs return nothing to the trainer |
| 13 | Notifications, mutes, announcements, support, deletion requests, storage buckets | §10, §17, STORAGE-STRATEGY | A signed URL for someone else's file is refused |

Migrations only go forward. Production runs them by manual approval, before the matching frontend ([DEPLOYMENT](../08-engineering/DEPLOYMENT.md)).

## 3. Sign-in

Three different checks. Each fails closed.

1. **Who is it?** Supabase Auth: email and password, HTTP-only cookies, leaked-password check, rate limits.
2. **Is the account usable?** `account_ready(p_gym)` in SQL. True only when the staff, member or trainer row is active **and** there is no open temporary credential **and**, for an owner, the session is at MFA level `aal2`. `has_perm()`, `my_member_id()` and `my_trainer_id()` all call it.
3. **May they do this?** The permission or ownership check of the operation.

Point 2 matters because Supabase passwords don't expire by themselves. Someone could send an expired temporary password straight to the Auth API and get a session. With `account_ready()` inside the helpers, that session reads nothing.

| Flow | Server steps |
|---|---|
| Desk creates a member | Server Action: `members.create` → create the Auth user with the service role → database function writes member, membership, payment and `temporary_credentials` in one transaction → on failure, delete the Auth user. No email is sent |
| First sign-in | A valid open credential reaches only "Set your own password". Success updates the password, sets `replaced_at`, stores consent and version, and ends other sessions |
| Expired temporary password | The sign-in action checks `temporary_credentials` first, signs out and returns the usual generic error (C-94) |
| Desk reissues a password | Revoke the old row, set the new password, insert the new row, end all sessions. If a step fails the member must not keep two valid passwords |
| Staff or trainer invitation | 256-bit random token, only its hash stored, checked and used up in one `update … returning`. A trainer then sets a username and profile and waits for the owner's approval |
| Password reset | Supabase recovery link, 1 hour, same answer whether or not the email exists |
| Suspend or deactivate | Change the row and end all sessions. The next request fails even if the access token is still valid |
| Owner MFA | Authenticator app, required before any `/admin` data. **Its screens aren't designed**: Figma has only a settings row, "Two-step sign-in" |

## 4. Row-level security

The patterns are in AUTHORIZATION §4 and §8. What each role can select:

| Data | Owner | Receptionist | Trainer (active) | Member |
|---|---|---|---|---|
| Members | All | All | Assigned only, limited columns, through a function | Own |
| Staff notes | Yes | Yes | No | Never |
| Payments table | All | None: one member at a time through a function | None | Own, without notes |
| Expenses, revenue, audit, exports | Yes | No | No | No |
| Memberships | All | All | Assigned: plan name and end date | Own |
| Attendance | All | All | Assigned: dates and times | Own |
| Trainer record, hours, time off | All | Directory only | Own | Public profile |
| Bookings, PT packages, ledger | All | Without notes | Own | Own |
| Trainer notes | Shared with staff only | No | Own | Only those marked visible |
| Workout logs | Needs a decision¹ | No | Assigned **and** shared | Own |
| Progress photos | No | No | Only when shared | Own |

¹ The matrix gives the owner `workouts.view`. No screen uses it and members aren't told. Confirm with Q-04.

Writes: no insert, update or delete policy on business tables. Every write is a function that checks the permission first, checks that every referenced row belongs to the same gym, applies the rule, and writes the audit row in the same transaction.

## 5. From demo data to real data

Screens don't change. They already talk to `src/features/*/data.ts`, which talks to the contracts in `src/services/contracts`.

| Step | Change |
|---|---|
| 1 | Remove the C-31 block from `scripts/check-lockfiles.ts` and lint, in the change that adds the packages |
| 2 | Make `resolveDataSource()` read `DATA_SOURCE`. Anything missing or unknown stops the build. It never falls back to `mock` |
| 3 | Add `src/services/supabase/<service>.ts` per contract. Reads use the signed-in user's client, so RLS applies |
| 4 | Run the existing contract and rule tests against both implementations |
| 5 | Point the feature's `data.ts` at Server Actions and server reads. Order: Gym, Auth and permissions, Members, Memberships, Payments, Attendance, Trainers and PT, Workouts and progress, Leads, expenses, notifications, Reports and audit |
| 6 | Protect routes on the server: `src/proxy.ts` for quick redirects, `getSession()` in every layout, page and action |
| 7 | Build check: fail if `MH_MOCK_RUNTIME` or a demo password appears in the output |

**Don't launch halfway.** Until every service a role uses has moved, that role's real data would sit beside demo data. Staging can run mixed; production can't.

These demo contracts don't fit a server as they are:
- `coaching` and `trainer` keep one large record per trainer. They become the tables of §15 and §17.
- `subscribeLive` uses browser events. Use Supabase Realtime, or poll every few seconds.
- Photos and attachments are stored as text in the record. They become uploads to private storage, re-encoded on the server.
- Demo bookings belong to invented clients and are not shared between member, trainer and owner. They must not be migrated.

## 6. Starting data

- **Every environment:** one gym, settings, hours, permissions, expense categories. In a seed migration.
- **Local and staging:** generated from `src/services/fixtures`, with passwords created per environment. The published demo passwords must not be reused.
- **Production:** the owner's real plans and prices (Q-02), one owner account by invitation, and an import from the current register if there is one (Q-16). The import runs dry first and lists duplicates and invalid rows.
- **Browser demo data is never imported.**

## 7. Ready to launch when

- [ ] Every table: RLS forced. As each role, tests select from every table and call every function with another person's and another gym's IDs.
- [ ] Signed-out users can call only the public plans and the enquiry form.
- [ ] Suspended, pending, inactive and temporary-password sessions read nothing, also when calling the API directly.
- [ ] The service-role key and demo runtime are absent from the browser files.
- [ ] Rate limits on sign-in, reset, invitation, enquiry and scan, tested.
- [ ] Owner MFA works, including the lost-device path.
- [ ] A restore from backup was done once and timed.
- [ ] Monitoring reports a test error without personal data in it.
