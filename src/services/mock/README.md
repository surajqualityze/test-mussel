# Mock runtime (Phase 1A demo only)

These services emulate the backend so the website, staff app and member portal can be built and shown
before Supabase (Phase 1B, C-31). **Nothing here is authoritative or secure.** All data and the
session live in the visitor's own browser (`localStorage`, C-35); anyone can read or change them in
the browser's dev tools. Errors carry `origin: "mock"` and `isAuthoritative: false`.

Entry points: `createMockServices(options)` (tests, devtools) and `getBrowserMockServices()` (the
browser). The website and app reach them only through `src/features/<feature>/data.ts`; lint stops
any other import (`dataLayerBan`).

## No real abuse protection (C-54)

The demo has **no real protection against spam, bots or abuse.** In particular:

- **Public enquiry form** (`leads.submit`): no rate limit, no CAPTCHA or BotID, no IP hashing. The
  honeypot field is checked (a filled one "succeeds" and stores nothing), but that only shows the
  behaviour. An enquiry is saved in the visitor's own browser and is **never sent to the gym**
  (C-34). The real limits (per-IP-hash 5/hour and 20/day, BotID) arrive with the server in Phase 1B
  (LEADS-AND-ENQUIRIES §5).
- **Sign-in**: one documented demo password for every persona; the 5-failures-in-5-minutes limit and
  the idle expiry run on the demo clock in this browser only, and clearing storage resets them.
- **Links** (invite, password reset): shown in the dev outbox, never emailed. A reset link works
  once, for 1 hour of demo-clock time, and a new request invalidates earlier unused links for that
  account (C-54, C-55); an invite works for 7 days. The 1 hour is a configurable assumption
  (`RESET_LINK_MS` in `services/auth.ts`) to confirm in Phase 1B against the hosted auth's
  email-link lifetime setting.
- **Permissions**: checked so the UI behaves like the real app, not to protect anything.

Never put real member data into the demo.

**Automatic lead notes** (C-54, C-55) have no author and start "Automatic note:". When an enquiry
names a plan that isn't offered, no plan is linked, the message is kept as sent, and the note gives
the submitted id on its own line as `Internal reference (not a plan name): unresolved-plan-id …`.
Screens should show it as a reference, never as a plan's name.

## QR scans: the 60-second duplicate window (BR-5)

A scan within 60 s of the member's previous **non-duplicate** outcome is `duplicate_ignored`
(exactly 60 s is not a duplicate, C-52). Every outcome counts toward the window except
`duplicate_ignored` itself, **including rejections** such as `qr_revoked`, `membership_expired` or
`outside_hours`. So if a member shows an old QR (rejected) and then their current QR within the
minute, the second scan is `duplicate_ignored`. Manual check-in follows the same rule; only an
**Override** on a red card (where the role may override) is exempt, as the explicit follow-up to
that outcome. Otherwise staff wait out the minute and scan again. The scanner UI (F6) should make
the neutral toast say the scan was ignored as a repeat and when to try again, so reception staff
aren't confused. This follows the spec as written; changing it (for example, letting a different
token restart the window) needs an owner decision.

## Service inputs and their defaults (review for UI integration)

Service inputs are typed as the schema's **output** (`z.output<typeof schema>`, approved in F2a,
C-50). Fields with a default are therefore **required** in the TypeScript type, even though the
service accepts them missing at runtime (it parses every input). Examples:

| Input | Defaulted fields |
| --- | --- |
| `MemberListFilter` | `includeTest` (false) |
| `MemberSearchInput` | `limit` (20) |
| `PageRequest` | `limit` (25), typed as the schema input, so optional |
| `FreezeMembershipInput` | `overrideLimits` (false) |
| `PreviewMembershipInput` | `discount`, `startDate` (null) |
| `SellMembershipInput` | `discount`, `initialPayment` (null); `startDate` is required |
| `SessionFilter` | `overrideOnly` (false) |
| `CreateMemberInput` | `healthConsent` (false) and nullable optional fields (null) |
| Attendance scan and check-in | `deviceId`, `overrideReason` (null) |
| `LeadSubmission` | `preferredTime`, `interestedPlanId`, `message` (null) |

For the screens (F4 onwards), **build inputs with the exported schema**, not hand-written object
literals: a form validated with the same schema (for example `schema.parse(values)` or a Zod form
resolver) produces the output type with every default filled in, and the field errors match the
service's own. Tests cast partial literals (`as never`) because they call services directly.

Changing the signatures to `z.input` would let callers omit defaulted fields; it touches every
contract, so it is listed as an open question for the owner rather than changed here.
