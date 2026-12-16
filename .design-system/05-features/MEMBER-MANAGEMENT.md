# Member Management

Phase: **v1** · R-MEM-01…05 · C-12, C-13 · A-19, A-21

## 1. Purpose
Register and maintain member records, issue member IDs and QR credentials, and give staff one place to see everything about a member.

## 2. User roles
Owner (all incl. deactivate, anonymise, export), Receptionist (create, edit, invite, QR print/regenerate), Member (view/edit limited own fields), Trainer P2 (view assigned).

## 3. User flows
> **Milestone 2 (C-91…C-99, 2026-12-17):** Add member creates the **account first**: full name*, email*, phone (optional) and an **App access** temporary password; other details sit under "More details (optional)"; the one-time credentials screen follows. The profile gains a **Security** tab (password state, reset, owner deactivate/reactivate). See the [Milestone 2 design](../../docs/superpowers/specs/2026-12-16-owner-member-registration-design.md) §5–§11; it supersedes the Create form sections below.

- **Create:** [USER-JOURNEYS J-2](../01-product/USER-JOURNEYS.md). Form sections: Identity (full name*, phone*, email, DOB, gender), Emergency contact, Address, Photo (camera capture on tablets via `<input type="file" accept="image/*" capture="user">`), Notes (staff). Duplicate check runs as you type phone/email and shows "Possible duplicate: Arjun Mehta MH-00042 (same phone)".
- **Search:** global ⌘K and the Members page search (name, phone, `MH-` code, email); results within 200 ms of typing stop.
- **Filter:** status (active/inactive), membership status (active, grace, expiring, expired, frozen, none), plan, balance due, joined date range, last visit (> 14 days = "at risk").
- **Detail:** header (photo, name, code, validity pill, quick actions: Record payment, Renew, Check in, Show QR) + tabs: Overview · Memberships · Payments · Attendance · Workouts · Progress · Notes · Audit (owner).
- **QR:** "QR card" panel: preview, **Print card**, **Download PNG**, **Regenerate** (reason) [A-21].
- **Deactivate / Reactivate** (owner): reason; blocks sign-in data access and scanning.
- **Anonymise** (owner): two-step confirmation; irreversible; for erasure requests [A-19].
- **Export** (owner): CSV of the filtered list.

## 4. UI requirements
DataTable (server-side), columns: member (avatar + name + code), phone, plan, validity pill, ends on, outstanding (staff with payments view), last visit, joined. Row click → detail page (deep-linkable); row hover quick actions. Mobile: stacked list. Overview tab cards: Membership summary, Balance, Attendance (last 30 days mini heat strip + streak), Recent workouts, Body weight sparkline, Upcoming expiry.

## 5. Business rules
| # | Rule |
|---|---|
| MM-1 | `member_code` = `MH-` + 5-digit zero-padded sequence per gym; generated in-transaction; never reused; immutable [C-13]. |
| MM-2 | QR credential created with the member. |
| MM-3 | ~~Phone required; email optional.~~ **Superseded by C-87:** full name, email and temporary password required; phone optional (E.164 +91 default). |
| MM-4 | Members are never hard-deleted [A-19]. |
| MM-5 | ~~Member self-edit limited to phone, emergency contact, photo.~~ **Superseded by C-88:** members edit photo, gender, DOB, phone, address, emergency contact; name and email read-only for members. |
| MM-6 | Staff notes never visible to the member. |
| MM-7 | Anonymisation: requires no open attendance session; replaces name with "Anonymised member", nulls PII (phone included, never a placeholder number [C-54]) and photo, revokes QR, deletes Auth user, keeps financial/attendance rows. |

## 6. Data requirements
`members`, `member_qr_credentials`, `gym_counters`, `profiles`; reads from memberships, payments, attendance, workouts, metrics.

## 7. Backend behaviour

> **Phase note** [C-31]: this section describes the **target** backend (Supabase, Phase 1B). In the current frontend phase the same behaviour is emulated for the UI by the mock service layer ([FRONTEND-DATA-STRATEGY](../06-architecture/FRONTEND-DATA-STRATEGY.md)). The mock is not production functionality, and database-enforced guarantees (RLS, constraints, concurrency, scheduled jobs, email) are verified only in Phase 1B.

`create_member` (counter lock → insert → QR → audit → optional invite via server action). `update_member` enforces field-level permissions (self vs staff). Search via `search_members` (trigram + tsvector, returns validity summary in one round trip).

## 8. Validation
Name 2–120; phone `^\+91[6-9]\d{9}$` for Indian mobiles (other countries allowed with `+` and 8–15 digits); email RFC; DOB in the past and ≥ 1920 (age gate per Q-05 when decided); photo ≤ 10 MB image.

## 9. Error states
`DUPLICATE_EMAIL` (blocking), duplicate phone (warning, can proceed), `HAS_OPEN_SESSION` (anonymise), upload failure (retry; member saved without photo).

## 10. Edge cases
Sequence beyond 99,999 → `MH-100000` (6 digits, still unique and sortable by `member_seq`). Re-joining member after a long gap → reactivate and renew, never a new record. Two members sharing a phone (parent and child) → allowed with warning. Lead conversion pre-fills from the lead and links `lead_id`.

## 11. Security considerations
RLS by permission; avatars private with signed URLs; exports owner-only and logged; anonymisation audited; search endpoint returns only fields needed for the result list.

## 12. Acceptance criteria
- [ ] AC-MEM-01: 50 concurrent creates produce `MH-00001…MH-00050` with no gaps or duplicates.
- [ ] AC-MEM-02: Every new member has exactly one active QR credential.
- [ ] AC-MEM-03: Search finds members by partial name, last 4 phone digits and code.
- [ ] AC-MEM-04: A member can edit their phone but not their name; staff notes never appear in member responses.
- [ ] AC-MEM-05: Anonymise removes PII and photo, keeps payments and attendance totals unchanged.
- [ ] AC-MEM-06: A deactivated member is rejected at the scanner with `member_inactive`.
