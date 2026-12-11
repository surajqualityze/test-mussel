# ADR-002: Database platform — Supabase managed Postgres

**Status:** Proposed (SA-01) · 2026-12-11 · Keeps C-15; detail in [DATABASE-COMPARISON](../DATABASE-COMPARISON.md)

## Context
Bookings, credit deductions, package payments, QR scans and username claims all need transactions and database constraints that hold under concurrency (exclusion constraints, partial unique indexes, case-insensitive unique keys). The team is small and the gym is in India.

## Decision
Supabase (Postgres 15+, `ap-south-1`) for database, Auth, Storage, Realtime and `pg_cron`; Pro plan for production; separate staging and production projects; Supavisor transaction pooling for serverless functions. Production readiness is claimed only after the Phase 0 spike, pgTAP suite, load tests and a restore drill.

## Alternatives
Neon + separate auth (documented fallback; plain Postgres ports unchanged). Self-managed RDS/Cloud SQL (more operations work). Firestore (rejected: no relational or exclusion constraints).

## Consequences
- Business rules live in Postgres functions and constraints; the mock rules in `src/services/mock/rules/` are retired per service [C-37].
- RLS must be tested exhaustively (pgTAP) because a wrong policy fails open.
- Vendor-specific pieces (Auth, Storage, Realtime) are wrapped behind `src/services/supabase/*` so a move to the fallback changes those modules only.
