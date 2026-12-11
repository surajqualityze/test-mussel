# Architecture Decision Records

One file per significant technical decision. Format: Context · Decision · Alternatives · Consequences · Status. A record is never rewritten after acceptance; a later ADR supersedes it.

| ADR | Title | Status |
|---|---|---|
| [ADR-001](ADR-001-one-app-four-experiences.md) | One Next.js app, four experiences, role route groups | Proposed (SA-02) |
| [ADR-002](ADR-002-database-platform.md) | Database platform: Supabase managed Postgres | Proposed (SA-01) |
| [ADR-003](ADR-003-identity-and-usernames.md) | Identity: immutable IDs, global case-insensitive usernames | Accepted rules C-69; details Proposed (SA-09, SA-10) |
| [ADR-004](ADR-004-session-credit-ledger.md) | Session credits as an append-only ledger | Proposed (SA-03) |
| [ADR-005](ADR-005-booking-concurrency.md) | Booking state machine and overlap prevention | Accepted rules C-70, C-71; mechanism Proposed (SA-04, SA-11) |
| [ADR-006](ADR-006-rotating-qr-attendance.md) | Rotating signed QR codes for members and trainers | Accepted rule C-76; mechanism Proposed (SA-05) |
| [ADR-007](ADR-007-permission-enforcement.md) | Permission enforcement in the server and in Postgres | Accepted rules C-72, C-77; matrix Proposed |
| [ADR-008](ADR-008-server-actions-and-route-handlers.md) | Server Actions, Route Handlers and the data access layer | Proposed (SA-07) |
| [ADR-009](ADR-009-background-work-without-redis.md) | Background work in Postgres, no Redis or queue at first | Proposed (SA-06) |
| [ADR-010](ADR-010-product-separation.md) | Membership, trainer package and workout plan are separate | Accepted rule C-74 |

All ADRs dated 2026-12-11 (Stage A). "Accepted rules" are owner-confirmed product rules; the technical mechanism in the same record still needs approval.
