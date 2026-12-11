# Database Comparison: Why PostgreSQL for MuscleHub?

> **Status: [Proposed], SA-01, awaiting owner approval.** This is a desk evaluation against MuscleHub's written requirements, not a validated result. No database has been provisioned, load-tested or security-tested for MuscleHub, and nothing here claims production readiness. Vendor prices were read from the official pricing pages on **2026-12-11** (§8); they change often and must be re-checked before any purchase. Estimates and assumptions are labelled.

Decision record: [ADR-002](adr/ADR-002-database-platform.md). Schema: [DATABASE-SCHEMA](DATABASE-SCHEMA.md). Earlier reasoning (Supabase vs PocketBase): [TECH-STACK](TECH-STACK.md). Summary for the owner: [DECISION-SUMMARY](../01-product/DECISION-SUMMARY.md).

## 1. The short answer

MuscleHub is mostly **connected records with strict rules**. Members belong to a gym, buy memberships and trainer packages, pay at the desk, book trainers and check in. Several of those rules must hold **even when two requests arrive at the same moment**: no two confirmed sessions overlap for a trainer, a session credit is deducted only once, a username is taken only once, a package activates only when its payment is recorded.

A relational database (PostgreSQL) can enforce each of those rules **inside the database**, so a bug or a double tap in the app cannot break them. Document databases (MongoDB, Firestore) can support the same features, but more of the guarantees move into application code that we would have to write, test and keep race-free ourselves.

**Recommendation: PostgreSQL, hosted on Supabase in the Mumbai region** (§9). Fallback: Neon PostgreSQL with a separate sign-in provider.

## 2. Concepts, explained for MuscleHub

| Concept | Plain meaning | Why it matters here |
|---|---|---|
| **Relational vs document database** | Relational: data in tables, linked by IDs. Document: each record is a self-contained JSON-like document, often with copies of related data inside | Our data is a web of links (gym → member → membership → payment; trainer ↔ member; package → bookings → credits). Tables with links keep one copy of each fact |
| **SQL vs NoSQL** | SQL is the standard query language for relational databases. "NoSQL" covers databases with their own query styles | A monthly revenue-and-attendance report is one SQL query; in a document store it is usually a pipeline or precomputed totals |
| **Tables, rows, foreign keys** | A table is a list of one kind of thing; a row is one item; a foreign key says "this row points to that row, and that row must exist" | A payment cannot point to a membership that doesn't exist; a booking cannot point to a deleted package |
| **One-to-many** | One parent, many children | One gym has many members; one trainer package has many bookings |
| **Many-to-many** | Both sides have many, joined by a link table | One trainer coaches many members and one member can have several trainers: `trainer_clients` is the link table, with dates and status (history) |
| **Transaction** | Several changes that succeed or fail together | Recording a package payment = insert payment + create package + add credits + link trainer and client. Half of that must never be saved |
| **ACID** | Atomic (all or nothing), Consistent (rules always hold), Isolated (simultaneous requests don't corrupt each other), Durable (saved means saved) | The desk records money; a power cut or double tap must not leave a paid member without a membership |
| **Index** | A sorted lookup, like a book index | "Today's check-ins at this gym" and "this trainer's schedule" stay fast as data grows |
| **Constraint** | A rule the database refuses to break | Unique usernames ignoring case; no overlapping confirmed bookings for a trainer; one debit per booking |
| **Row Level Security (RLS)** | Rules inside the database that decide which rows a signed-in user may see or change | A trainer at gym A cannot read a member of gym B, even if an app screen has a bug |
| **Migration** | A versioned script that changes the database structure | Every environment (development, staging, production) gets the same structure, reviewed like code |

## 3. Requirements that drive the choice

| Requirement | Source | What the database must do |
|---|---|---|
| No overlapping confirmed sessions per trainer (and per member) | C-70 | Exclusion constraint on time ranges, or an equivalent lock |
| One credit deduction per booking outcome, never twice | C-71, C-73 | Unique key on the ledger, inside a transaction |
| Payment + activation together | C-14, C-68 | Multi-row transaction with idempotency |
| Globally unique usernames, ignoring case | C-69 | Case-insensitive unique index |
| Gym-level isolation; gym and role from the server | C-72, C-77 | Row Level Security keyed by `gym_id`, server-derived context |
| One open attendance or shift session per person; QR replay blocked | C-76 | Partial unique index; unique used-code table |
| Reports by month in the gym's time zone | Reports spec | SQL aggregation, time-zone-aware dates, indexes |
| India hosting (latency, data residency) | A-02 / Q-04 | Mumbai region available |

## 4. Options compared

Scores: ●●● strong · ●● adequate, with extra work · ● weak, significant extra work. "Fit" means fit for MuscleHub, not general quality. MySQL is included as the other common relational choice.

| Criterion | **PostgreSQL on Supabase** | **MongoDB Atlas** | **Firebase Firestore** | **Neon PostgreSQL** | **MySQL** (e.g. AWS RDS, PlanetScale) |
|---|---|---|---|---|---|
| Relational data (members, trainers, gyms, packages, bookings) | ●●● Tables and joins | ●● Documents; references or embedded copies; `$lookup` for joins | ● No joins; data duplicated across documents | ●●● Same Postgres | ●●● Tables and joins |
| Relationships (trainer–client, gym–user) | ●●● Foreign keys, link tables with history | ●● References without enforced foreign keys; app keeps them valid | ● App keeps references valid; no cascades | ●●● | ●●● Foreign keys (not on PlanetScale's sharded setups) |
| Transactions (payment + activation) | ●●● Full ACID | ●● Multi-document ACID transactions on replica sets; retry logic in code | ●● Transactions with limits (document count, contention retries) | ●●● | ●●● |
| Booking conflicts (no overlap) | ●●● Exclusion constraint on `tstzrange` | ●● Lock document per trainer or slot buckets + transaction; designed by us | ●● Slot documents + transaction; designed by us | ●●● Exclusion constraint | ●● No exclusion constraints; lock row per trainer + overlap check in a transaction |
| Session credits (no duplicate deduction) | ●●● Unique key on the ledger | ●●● Unique index works | ●● No unique index; use the deduction key as document ID inside a transaction | ●●● | ●●● Unique key |
| Data integrity (FKs, checks, unique usernames) | ●●● FKs, checks, `citext` unique | ●● Unique indexes and schema validation; no FKs | ● Security Rules validation only; uniqueness via "claim" documents | ●●● | ●●● FKs, checks; case-insensitive collation |
| Multi-tenancy (gym isolation) | ●●● RLS policies on `gym_id` using the signed-in user's token | ●● Filter by `gym_id` in every query in the server; no row-level policies for app users | ●● Security Rules per document path | ●● RLS works, but we must pass the user identity from a separate auth provider | ●● Filter in every query; no RLS |
| Security (roles, permissions, database policies) | ●●● RLS + `security definer` functions + grants | ●● Database roles for services; app-level checks for users | ●● Security Rules (powerful, separate language, easy to misconfigure) | ●● Same Postgres; auth integration is ours | ●● Grants; app-level checks |
| Authentication with Next.js | ●●● Supabase Auth (invites, password, MFA), tokens used directly by RLS | ● Bring your own (Auth.js, Clerk…) | ●●● Firebase Auth | ● Bring your own (Neon Auth or another provider) | ● Bring your own |
| Reporting (revenue, attendance, growth, retention) | ●●● SQL, window functions, time-zone dates | ●● Aggregation pipelines | ● Precomputed counters or export to BigQuery | ●●● SQL | ●●● SQL |
| Scalability (planning scenario, §6) | ●●● One instance with pooling; bigger compute or replicas later | ●●● Scales out well | ●●● Automatic | ●●● Autoscaling compute | ●●● |
| Performance (query efficiency, indexing) | ●●● Composite, partial, GIN, GiST indexes | ●●● Good indexes; joins cost more | ●● Every query needs an index; no ad-hoc queries | ●●● (cold start after scale-to-zero) | ●●● |
| Developer experience (TypeScript, Next.js) | ●●● Generated types, `@supabase/ssr`, SQL migrations via CLI | ●● Good drivers; schema lives in code | ●● Client SDK; no schema; types by hand | ●●● Any Postgres tooling; Vercel integration | ●● Good drivers; fewer Supabase-like extras |
| Cost | ●● From ~US$25/month (Pro) + add-ons | ●● Free M0 for tests; dedicated from ~US$57/month | ●●● Low at small scale; read-heavy dashboards get expensive | ●●● Usage-based, low at small scale | ●● Instance-based |
| Maintenance (backups, migrations, operations) | ●●● One vendor for database, auth, files, jobs; daily backups on Pro | ●● Managed; backups not on the free tier | ●●● Managed; no schema migrations, but data migrations are manual | ●●● Managed; branching and instant restore | ●● Managed instance; more pieces to assemble |
| India region | ●●● `ap-south-1` Mumbai | Not stated on the pricing page (verify) | ●●● Mumbai available | Not stated on the pricing page (verify) | ●●● Mumbai on AWS |

## 5. The eight MuscleHub scenarios

| # | Scenario | PostgreSQL | MongoDB / Firestore: extra work |
|---|---|---|---|
| 1 | A gym has **500 members and 8 trainers** | Tiny for Postgres: tens of thousands of rows a year. Indexes starting with `gym_id` keep lists fast | Also tiny. The data volume does not decide this; the rules below do |
| 2 | **One trainer works with many members** | Link table `trainer_clients (trainer_id, member_id, status, started_on, ended_on)`; a partial unique index allows only one active link per pair; history kept | Store links as separate documents (or arrays on the trainer). Keep both sides in step in code; no database check that the member exists |
| 3 | A member buys a **12-session package** | `record_package_payment()` in one transaction: payment row, `trainer_packages` row, ledger `grant +12`, trainer–client link. Fails as a whole or succeeds as a whole | MongoDB: a multi-document transaction with retry handling. Firestore: a transaction touching several documents, within its limits. Both work; we write and test the rollback paths |
| 4 | A booking **uses a session credit** | Ledger row `debit_*` with `unique (booking_id, member_id)`; a retry or the no-show job hitting the same booking is rejected by the database | MongoDB: unique index on the same key works well. Firestore: no unique indexes, so the debit's document ID must be the booking key and written inside a transaction |
| 5 | **Two booking requests for the same trainer and time arrive together** | Both can be Pending. On confirm, an advisory lock per trainer serialises confirmations and the exclusion constraint rejects any overlap. The second confirmation gets "slot taken" | Neither has range-overlap constraints. Typical design: a lock document per trainer (or per 15-minute slot) updated in a transaction, so the second one conflicts and retries. Works, but slot-size and edge cases (sessions of different lengths) are ours to get right |
| 6 | **A payment is recorded and a membership activated** | One transaction; idempotency key unique per gym; append-only payments; membership dates checked against an exclusion constraint (no overlapping memberships) | Transaction across documents plus app-level overlap checks for membership dates |
| 7 | The owner asks for **revenue and attendance for one month** | One SQL query over `payments` and `daily_attendance`, grouped by day in `Asia/Kolkata`, served by `(gym_id, paid_on)` and `(gym_id, gym_date)` indexes | MongoDB: an aggregation pipeline (fine). Firestore: no server-side grouping, so maintain counters on every write or export to BigQuery; reading every document is slow and costly |
| 8 | **A trainer tries to open a member from another gym** | RLS denies it in the database: the policy checks `gym_id` and `is_trainer_of(member)` using the signed-in user's token. The server also checks first | MongoDB: every server query must include the gym and trainer filter; one missed filter leaks data. Firestore: Security Rules on the document path can enforce it; rules must be tested as carefully as RLS |

## 6. Planning scenario (assumption, not a measurement)

1,000 concurrent signed-in users across several gyms at the busiest hour: about 35–70 requests/s (mostly reads), 5–10 writes/s, up to about 10 QR scans/s at the opening rush, low-volume but contended booking confirmations, and a few heavy dashboard queries per minute (cacheable for 30–60 s). A single small managed Postgres instance normally handles far more **if** connections are pooled and queries are indexed. The likely bottlenecks are serverless connection counts, a few hot rows (counters, one trainer's slots) and unindexed RLS policies. **None of this is proven until the load tests in [DEPLOYMENT](../08-engineering/DEPLOYMENT.md) run.**

## 7. Is Redis or a queue needed for the first release?

**No [Proposed, SA-06].**

| Need | First-release answer | Add Redis/queue when |
|---|---|---|
| Rate limiting (sign-in, lead form, scanner) | Supabase Auth limits, Vercel Firewall rules, a small Postgres counter table | Firewall rules are too coarse and Postgres counters show contention in load tests |
| Background jobs (expiry, no-show marking, reminders) | `pg_cron` calling idempotent SQL functions | Jobs need minutes of CPU or external fan-out beyond `pg_net`/Edge Functions |
| Email/notification fan-out | Outbox table + dispatcher job | Volume makes the per-minute dispatcher fall behind |
| Caching dashboards | Next.js cache with short lifetimes and tags; materialised views if needed | Measured p95 over target after indexing |
| QR replay prevention | Unique used-code table in Postgres | Unlikely at gym scale |

## 8. Pricing and features (read from official pages on 2026-12-11)

All figures in US dollars, as published. **Snapshot only; re-check before buying.** Taxes and currency conversion not included.

| Vendor | Free tier | Paid entry point | Notable add-ons and limits | Source |
|---|---|---|---|---|
| **Supabase** | 500 MB database, 50,000 monthly active users, 1 GB files, 5 GB egress, 2 active projects; **paused after 1 week of inactivity**; **no automatic backups**; 1-day logs | **Pro from $25/month**: 8 GB disk (then $0.125/GB), 100,000 MAU (then $0.00325/MAU), 100 GB files, 250 GB egress, daily backups kept 7 days, 7-day logs, $10/month compute credit (covers one Micro instance), not paused, spend cap on by default | Compute: Micro $10, Small $15, Medium $60, Large $110, XL $210 per month. **Point-in-time recovery: $100/month per 7 days of retention.** Realtime on Free (200 connections) and Pro (500). Basic MFA and custom SMTP on both. `pg_cron` not stated on the pricing page (verify in the Phase 0 spike) | supabase.com/pricing; supabase.com/docs/guides/platform/compute-and-disk |
| **MongoDB Atlas** | M0: 512 MB, shared, up to ~100 operations/s, **no backups** | Flex: up to $30/month (5 GB). Dedicated: from about $57/month | Multi-document transactions and India region not stated on the pricing page | mongodb.com/pricing |
| **Firebase** | Firestore: 1 GiB stored, 50,000 reads, 20,000 writes, 20,000 deletes per day; 10 GiB egress/month. Auth: 50,000 MAU free | Blaze: pay per operation at Google Cloud rates (not listed on the Firebase page) | Phone sign-in billed per SMS | firebase.google.com/pricing |
| **Neon** | 100 CU-hours/project, 1 GB storage/project, 6-hour history, scale to zero after 5 min, not paused for inactivity, auth up to 60,000 MAU | Launch: $0.106 per CU-hour, $0.35/GB-month, history up to 7 days. Scale: $0.222 per CU-hour, history up to 30 days, SLA | Instant restore $0.20/GB-month; regions not stated on the pricing page | neon.com/pricing |
| **AWS RDS MySQL** | 750 instance-hours/month for 12 months on new accounts | Mumbai price for the smallest instance not readable from the page (use the AWS calculator) | Burst CPU credits $0.075 per vCPU-hour | aws.amazon.com/rds/mysql/pricing |

### Estimated monthly cost for MuscleHub (assumption)

Single gym, under 500 members, one staging and one production project. **Estimate, not a quote.**

| Line | Supabase route | Notes |
|---|---|---|
| Production project | ~$25 (Pro, includes Micro compute credit) | Upgrade compute to Small (+~$5 net) only if load tests ask for it |
| Staging project | ~$10 (second project's Micro compute on the same Pro organisation) | Assumption: the Pro plan bills each extra project's compute; verify |
| Point-in-time recovery | $0 at launch, or $100 for 7 days | Decision for the owner before go-live; daily backups (7 days) are included |
| Hosting (Vercel) | Per the existing deployment plan | Not part of this comparison |
| **Database total** | **~$35/month at launch** (without PITR) | Grows mainly with compute size, not with member count |

**Free vs paid on Supabase:** the free tier is fine for development and demos but pauses after a week of inactivity and has no backups, so **production must be on Pro**.

## 9. Recommendation [Proposed, SA-01]

**Use PostgreSQL on Supabase in the Mumbai region (`ap-south-1`).**

Why it fits:
- Every rule in §3 is enforced by the database itself: exclusion constraints (bookings, memberships), unique keys (credits, usernames, receipts), foreign keys, check constraints, transactions.
- Supabase Auth issues the tokens RLS reads, so gym isolation is enforced in the database without extra integration code.
- One vendor for database, sign-in, file storage and scheduled jobs suits a small team.
- It is plain PostgreSQL underneath: the schema, functions and migrations move to Neon, AWS or any Postgres host if needed.

Disadvantages:
- RLS is powerful but easy to get wrong; it needs a pgTAP test matrix (planned).
- Auth, Storage and Realtime are Supabase-specific APIs (the database is not).
- Serverless functions need the transaction pooler; direct connections run out quickly.
- PITR is an expensive add-on relative to the base plan.

What to use initially: Pro plan, Micro compute, daily backups, Supavisor transaction pooling, `pg_cron`, Auth (email and password, invites, TOTP MFA for owners), private Storage buckets. **Not** Realtime, read replicas or PITR at launch unless the owner chooses PITR.

What can be added later: larger compute, PITR, read replicas, Realtime for live schedules, materialised views for reports.

When another database would be better:
- **Neon** if Supabase Auth or pricing stops fitting, or if database branching per pull request becomes important (keeps the same schema).
- **AWS RDS/Aurora** at dozens of gyms, when a dedicated operations team exists and fine control over cost and networking matters more than convenience.
- **MongoDB or Firestore** only if the product became mostly unstructured, document-shaped content (for example a large content library) with few cross-record rules. That is not MuscleHub today.

Conditions before calling it production-ready (none met yet):
1. **Phase 0 spike** on a staging project: exclusion constraints, `citext`, `pg_cron`, transaction pooling, RLS helper performance, Auth invite and MFA, all confirmed on the chosen plan.
2. **Load tests** for §6 (scan rush, booking contention, dashboards) with p95 targets recorded.
3. **pgTAP** suite for the role-permission matrix and every constraint in §3.
4. Backup/PITR decision made and a **restore drill** completed.

## 10. Which operations need what

| Operation | Transaction | Constraint(s) | Key index(es) | Server-side validation |
|---|---|---|---|---|
| Username claim/change | ✓ | `unique (username)` on `citext`; check regex; history row | username | Format, reserved words, change permission (trainer → owner/admin) |
| Create/confirm booking | ✓ + advisory lock per trainer | Exclusion on `(trainer_id, tstzrange)` and `(member_id, tstzrange)` where status = confirmed | `(gym_id, trainer_id, starts_at)`, `(gym_id, member_id, starts_at)` | Trainer of the client, package active with available credit, inside availability and booking window |
| Cancel / no-show / complete | ✓ | Ledger `unique (booking_id, member_id)` for debits; status transition check | `(booking_id)`, `(trainer_package_id, occurred_at)` | Policy evaluated at server time; 12 h rule in the gym time zone |
| Record package payment | ✓ | Idempotency `unique (gym_id, idempotency_key)`; request status transition; `trainer_packages.purchase_request_id` unique | `(gym_id, status)` | Amount equals the price snapshot; request not expired |
| Deactivate package template | ✓ | — | `(gym_id, is_active)` | Owner/admin only; waiting requests get `expires_at = now() + 24 h` |
| QR scan | ✓ | `qr_code_uses` PK `(credential_id, time_step)`; partial unique open session per person per gym | `(gym_id, status) where open` | HMAC, kind matches scanner mode, code step within the 30 s window, scanner is staff |
| Membership payment | ✓ | Append-only, receipt counter, idempotency key | `(gym_id, paid_on)` | Permissions per C-14 |
| Dashboards | Read-only | — | Composite indexes starting with `gym_id` | `dashboard.financial` for money; never for trainers (C-72) |
