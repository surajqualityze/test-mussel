# Authentication

Phase: **v1** · R-AUTH-01…06 · C-12, C-23 · A-18, A-24

## 1. Purpose
Let members and staff sign in securely with email and password; onboard members through staff-sent invitations; route each user to the right experience. Authentication is **entirely separate** from gym attendance [C-23].

## 2. User roles
Anonymous (sign-in pages), Member, Receptionist, Owner, Trainer (P2). Owner manages staff accounts; staff invite members.

## 3. User flows
### Member invitation [C-12]
> **Superseded for members by C-86 (2026-12-16):** staff set a temporary password at creation; the member replaces it and gives Q-04 consent at first sign-in, then may complete their profile (skippable). See [member first-login design](../../docs/superpowers/specs/2026-12-16-member-first-login-design.md). The invite steps below remain for staff accounts until revisited. **Temporary-password lifecycle (C-94, C-99):** Issued → Expired (7 days if unused) / Replaced (reset) / Revoked (deactivation); shown once on the staff credentials screen, never stored in plaintext; reset by owner or receptionist (`members.reset_password`). See the [Milestone 2 design](../../docs/superpowers/specs/2026-12-16-owner-member-registration-design.md) §5.

1. Staff create the member (email required for an invite) → **Send invite** (default on).
2. Server action checks `members.invite`, calls Supabase Auth admin `inviteUserByEmail(email, { data: { gym_id, member_id }, redirectTo: /auth/accept-invite })`, sets `members.user_id`, `invite_status = invited`.
3. Member opens the email (Resend-delivered, MuscleHub branded) → `/auth/accept-invite` → sets password (min 10 chars, strength meter, HIBP leaked check) → accepts privacy terms and health-data consent (Q-04) → `invite_status = accepted`, `health_consent_at` set → lands on `/app` with a 3-card welcome (QR card, today's workout, install app).
4. Invite expiry 7 days [A-18]; **Resend invite** issues a new link (old invalid).

### Sign in
Each role has its own screen [C-84]: `/login` (members, Figma 22:408), `/trainer/login` (trainers, 311:38226) and `/admin/login` (owner and reception, 200:7724). An account used on another role's screen is refused before any session starts, with a note linking to its own screen (Figma 311:38321); a protected page sends a signed-out visitor to the sign-in screen of that surface. Each screen: email, password, "Forgot password?" → on success:
- Owner/reception → `/admin` (reception `/admin/scanner`); trainer → `/trainer`; member → `/app`; both (e.g., owner who also trains) → chooser remembered in a cookie, switchable from the profile menu.
- **Phase 1A (C-84):** sign-in is the mock `AuthService` in the browser with public demo credentials (`src/services/fixtures/README.md`). It is **not security-grade authentication**: values are in client code and the session can be edited in dev tools. Never reuse them; Phase 1B swaps in Supabase Auth behind the same contract.
- Next-path preservation (`?next=/admin/scanner`), validated as a same-origin relative path.

### Password reset
`/forgot-password` → email → always the same response ("If an account exists, we've sent a link") → `/auth/reset` → new password. A reset link works once and expires 1 hour after it is sent; requesting a new link invalidates every earlier unused link for that account [C-54, C-55]. The 1 hour is an approved, configurable assumption (the hosted auth's email-link lifetime setting), to confirm in Phase 1B. Phase 1A emulates this on the demo clock.

### Staff onboarding
Owner → Staff → **Invite staff** (name, email, roles) → same invite mechanism with `data: { gym_id, staff_roles }` → `gym_staff` rows activated on acceptance → owner MFA enrolment forced for `owner` role ([SECURITY](../06-architecture/SECURITY.md)).

### Sign out
Profile → Sign out (current device) / Sign out everywhere. **Never** triggered by gym check-out.

## 4. UI requirements
- Login page uses the website's surface (white, editorial): left a photo panel (desktop), right the form. Mobile: form only with the logo.
- Labels visible; `autocomplete="email"` / `current-password` / `new-password`; show/hide password toggle; caps-lock hint.
- Errors are generic for credentials ("Email or password is incorrect"); rate-limit message after repeated failures ("Too many attempts. Try again in 5 minutes.").
- Accept-invite page shows the gym name and the member's first name (from invite metadata) to build trust.

## 5. Business rules
| # | Rule |
|---|---|
| AU-1 | Self sign-up is disabled. Accounts exist only by invitation [C-12]. |
| AU-2 | Email is the login identifier; unique across Auth. A person with the same email at two gyms (future) has one user with two member rows. |
| AU-3 | Members whose `status = inactive` can sign in only to see "Your membership account is inactive. Contact reception." (no data access beyond their profile) [Proposed]. |
| AU-4 | Member sessions: persistent until sign-out or 30 days idle; staff: re-auth after 12 h idle [A-24], enforced in `src/proxy.ts` via a `last_active` cookie because Supabase inactivity timeouts are project-wide. |
| AU-5 | Owner role requires TOTP MFA (AAL2) for `/admin` routes; enforced by checking `aal` in the JWT in `src/proxy.ts` and in `has_perm` for financial permissions. |
| AU-6 | Changing a member's email (staff) updates Auth email via admin API with re-verification. |
| AU-7 | Gym check-in/out never creates, refreshes or ends an Auth session. |

## 6. Data requirements
`auth.users` (Supabase), `profiles`, `members.user_id`, `members.invite_status`, `members.health_consent_at`, `gym_staff`. Auth hook: on `auth.users` insert → create `profiles`.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

- `@supabase/ssr` server client in Server Components/Actions; cookie-based sessions refreshed in `src/proxy.ts`. Used only inside `src/services/supabase/` (`SupabaseAuthService`).
- `src/proxy.ts`: refresh the session; for `/admin/*` require any active `gym_staff` row (cached in a short-lived signed cookie, re-validated every 5 min), for `/app/*` require a member row; otherwise redirect to `/login?next=`.
- Supabase Auth config: custom SMTP (Resend), site URL and redirect allow-list, email templates customised (invite, reset, email change), password min length 10, leaked password protection on, rate limits default or tighter.

### 7a. Phase 1A: mock authentication (current, not production)
- All auth screens are built for real: login, forgot password, reset, accept invite, and the signed-out, expired and invalid-link states. They post to `AuthService` ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)).
- `MockAuthService` accepts the documented demo personas (Owner, Receptionist, Member A, Member B). The demo session is stored in `localStorage` (`musclehub:demo:v1:session`) [C-35].
- Invite and reset emails are not sent. The link appears in the dev outbox viewer so the accept-invite and reset screens can be exercised.
- Coarse routing (`/admin/*` staff, `/app/*` members) is done client-side by a `SessionGate` in each surface layout, after mount (hydration-safe). `src/proxy.ts` can't read `localStorage`, so it does no auth work in Phase 1A. Local development has no sign-in barrier beyond picking a demo persona [C-36].
- MFA (AU-5) and idle timeouts (AU-4) are shown as UI states only.
- **Mock auth provides no security.** It must not protect real data, and production builds are blocked while it is active. After Phase 1B, mock auth is excluded from production builds entirely [C-37]. AC-AUTH criteria that depend on Supabase Auth (tokens, email delivery, rate limits, MFA enforcement) are verified in Phase 1B.

## 8. Validation
Email RFC-valid, ≤ 254; password 10–72 chars (bcrypt limit), not in HIBP; invite email must not already be linked to another member of the same gym.

## 9. Error states
Expired invite link → "This invite has expired. Ask reception to resend it." · Already accepted → redirect to login · Email in use by another member → staff-side `DUPLICATE_EMAIL` with a link to that member.

## 10. Edge cases
| Case | Behaviour |
|---|---|
| Member without email | No app access until an email is added; QR printable card works for entry |
| Shared family email | Not supported (one login per member); staff must use distinct emails |
| Member also becomes a receptionist | One user, both roles; chooser at login |
| Owner loses MFA device | Recovery codes issued at enrolment; otherwise a second owner or the developer resets via Supabase dashboard (documented runbook) |
| Invite email bounced | Outbox/Resend webhook marks bounce; staff see "Invite failed: email bounced" |

## 11. Security considerations
No self sign-up; generic auth errors; rate limits; HIBP; MFA for owners; session cookies `HttpOnly; Secure; SameSite=Lax`; redirect allow-list; service-role usage confined to invite/admin actions; staff idle timeout.

## 12. Acceptance criteria
- [ ] AC-AUTH-01: Visiting `/signup` or calling Auth sign-up from the client fails (sign-up disabled).
- [ ] AC-AUTH-02: Invite → set password → land on `/app` showing the correct member's data.
- [ ] AC-AUTH-03: An expired invite shows the expiry message; resend works and invalidates the old link.
- [ ] AC-AUTH-04: Staff go to `/admin`, members to `/app`, dual-role users get the chooser.
- [ ] AC-AUTH-05: Checking out at the gym leaves the member's app session active (e2e).
- [ ] AC-AUTH-06: The owner cannot open financial pages without completing MFA.
- [ ] AC-AUTH-07: A staff session idle for 12 h is redirected to re-authenticate; a member session is not.

## 13. Usernames, display names and trainer sign-in (2026-12-11)

Rules confirmed by the owner [C-69]; details [Proposed] (SA-09, SA-10). Mechanism: [ADR-003](../06-architecture/adr/ADR-003-identity-and-usernames.md).

| # | Rule | Status |
|---|---|---|
| UN-1 | Every member and trainer account has a **username**, unique **globally** across members, trainers and every gym. | Confirmed |
| UN-2 | 3–30 characters: lowercase letters, numbers, `.` and `_`. Unique ignoring case; stored lowercase; input is trimmed and lowercased before checking. | Confirmed |
| UN-3 | Extra format rules: starts with a letter; no `..`; no `.` or `_` at the end; reserved words blocked. | Proposed (SA-10) |
| UN-4 | Members can request a username change (immediate after validation unless the owner wants approval, Q-19). Trainer changes need owner/admin approval. | Confirmed / Q-19 |
| UN-5 | An old username is held for 30 days before anyone else can take it; every change is in `username_history`. | Proposed (SA-10) |
| UN-6 | The username is never a primary or foreign key; relationships use immutable IDs. | Confirmed |
| UN-7 | Display name and username are separate; the UI shows "Display Name @username". | Confirmed |
| UN-8 | Member sign-in identifier stays **email** (AU-2). Trainer sign-in accepts **username or email** (Figma); the server resolves the username to the account's email, with the same generic error for both. | Proposed (SA-09) |
| UN-9 | Usernames are chosen at first sign-in (trainers, Figma "Choose username") or accepted invite (members); a placeholder is never generated from the person's name without their confirmation [Proposed]. | Proposed |

Errors: `USERNAME_TAKEN`, `USERNAME_INVALID`, `USERNAME_RESERVED`, `USERNAME_CHANGE_NEEDS_APPROVAL`, `USERNAME_CHANGE_PENDING`. Trainer account states (pending approval, suspended, inactive) show their own screens after sign-in and give no data access [TRAINER-MANAGEMENT §3]. A member account signing in to the Trainer Portal is refused with a pointer to the Member App, and the reverse.
