# ADR-008: Server Actions, Route Handlers and the data access layer

**Status:** Proposed (SA-07) · 2026-12-11 · Extends API-ARCHITECTURE

## Decision
- **Reads:** Server Components call the feature data layer (`src/features/<f>/data.ts`) → `src/services/supabase/*` (server-only). Session-derived reads use `'use cache: private'` or a plain `'use cache'` function keyed by an id resolved inside the exported getter (Next.js 16.5 "Authentication with Cache Components"). Never put personal data in cache keys or tags.
- **Mutations:** Server Actions (`'use server'`) that re-read the session, validate with the shared Zod schema, call one RPC, map `MH:<CODE>` errors, then `updateTag()` for read-your-own-writes. Idempotency keys are generated client-side per submit.
- **Route Handlers only where a URL is needed:** `POST /api/scan` (scanner devices; low latency, JSON), CSV exports, printable receipts, `/auth/callback`, webhooks (email bounces), PWA manifest.
- **Realtime:** Supabase Realtime on `attendance_sessions` (desk live view) and `bookings` (trainer requests, member status), filtered by `gym_id`; RLS applies.
- **Files:** Supabase Storage private buckets with signed URLs (avatars, certifications, exercise media).
- **Errors and logging:** one error catalogue (`src/lib/errors.ts`); structured server logs without tokens or full phone numbers; Sentry [Proposed] with PII scrubbing.

## Alternatives
A separate REST/GraphQL API server: more moving parts and a second auth path. Not needed while all clients are this web app.
