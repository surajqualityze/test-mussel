# ADR-009: Background work in Postgres, no Redis or queue at first

**Status:** Proposed (SA-06) · 2026-12-11 · Extends BACKGROUND-JOBS

## Decision
All scheduled business work runs as idempotent SQL functions under `pg_cron` (auto-checkout, booking request expiry, purchase-request expiry, package expiry, no-show sweep, trainer shift auto-close, reminders). Outbound email and notifications use the transactional outbox and the dispatcher job. No Redis, BullMQ, Vercel Queues or other broker in the first release.

## When to revisit
Load tests show outbox lag above 2 minutes at peak, rate-limit counters contending in Postgres, or work needing long CPU time. The likely next step is Vercel Queues or Upstash Redis behind the existing outbox interface, not a rewrite.
