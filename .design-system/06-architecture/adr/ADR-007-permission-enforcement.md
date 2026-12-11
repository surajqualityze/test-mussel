# ADR-007: Permission enforcement in the server and in Postgres

**Status:** Rules accepted (C-72, C-77); matrix Proposed · 2026-12-11

## Decision
Three layers, each sufficient on its own for its scope:
1. **Server (data access layer):** every Server Action, Route Handler and server read resolves the session from the cookie, loads `gym_id` and roles from the database (never from the request body or URL), checks `can(permission)`, then calls the database. `import 'server-only'` on the layer.
2. **Database functions:** `SECURITY DEFINER` RPCs check `has_perm(p_gym, key)` first and verify every referenced row belongs to `p_gym`.
3. **RLS:** default deny on every tenant table; policies by role, by self (`my_member_id`), by trainer relationship (`is_trainer_of(member, gym)`), and column privacy through views/functions (no earnings or revenue columns reachable by a trainer).

UI hiding is cosmetic. The matrix is in [AUTHORIZATION-AND-PERMISSIONS](../AUTHORIZATION-AND-PERMISSIONS.md); pgTAP tests call every RPC and select every table as each role.

## Consequences
A bug in one layer does not expose data on its own. The TypeScript matrix (`src/lib/permissions/matrix.ts`) remains the seed source for `role_permissions` so the UI and database stay in step.
