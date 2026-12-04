# Mock runtime (Phase 1A demo only)

These services emulate the backend so the website, staff app and member portal can be built and shown
before Supabase (Phase 1B, C-31). **Nothing here is authoritative or secure.** All data and the
session live in the visitor's own browser (`localStorage`, C-35); anyone can read or change them in
the browser's dev tools. Errors carry `origin: "mock"` and `isAuthoritative: false`.

Entry points: `createMockServices(options)` (tests, devtools) and `getBrowserMockServices()` (the
browser). The app reaches them only through `src/features/<feature>/data.ts`; lint stops any other
import (`dataLayerBan`).

The website has its own, smaller entry: `getWebsiteMock()` in `website.ts` (C-57 E7). It holds the
leads service alone (no sign-in, demo password, dev tools or other services) and is loaded with
`import()` by `submitWebsiteEnquiry()` (`src/features/leads/data.ts`) only when a visitor submits, so
no public page loads mock code up front. Both entries carry the `MH_MOCK_RUNTIME` marker
(`marker.ts`). `tests/unit/website-boundary.test.ts` checks the import graph and the lint rules;
`tests/e2e/site-boundary.spec.ts` checks the scripts public pages really load.

## Dev-tools commands (F2e, C-57)

`createMockServices()` returns `{ marker, services, devtools, clockStore }`. `devtools`
(`runtime/devtools.ts`) is for the `/admin/_dev` pages only and is never part of the contracts:

- **Reset** (E2): a fresh seed, an empty outbox, and every tab signed out (failed sign-ins are
  forgotten too). The demo clock setting is kept.
- **Import** (E3): the file is checked in full first (`store/validate-import.ts`: size ≤ 2 MB, JSON,
  exact schema and seed version, strict records, integrity, the F2c business rules). A refused file
  changes nothing. An accepted one is saved in one write, then the outbox is cleared and every tab
  signed out. Nothing is ever repaired. The clock is kept.
- **Clock**: real time or pinned to an instant, shared by every tab (`store/clock-store.ts`; other
  tabs follow through the `storage` event on the clock key). Steps, "after closing" (closing time
  + 5 min) and "Run auto-checkout now" (the Phase 1B 5-minute job, on demand). Jumping ahead can
  sign people out through idle expiry (AU-4, C-53 D3).
- **Simulated failures and latency** (E6): this tab only, in memory. Also from the address bar
  when the tab's services start: `?mockError=MH:FORBIDDEN`, `?mockOffline=1`,
  `?mockLatency=none|normal|slow` (unknown values are ignored and listed).
- **"Inside now"** (E9): lists who is inside and checks in the next admissible member (by member
  code) through the real `attendance.checkIn`, so it needs a staff sign-in.
- **Diagnostics** and **Check data now** (the import checks run on this tab's data).

**Revisions never go backwards.** Every write, reset, import and reseed takes one more than the
highest revision saved or seen in the tab.

**Saved data gone from under a tab** (cleared or overwritten with garbage in another tab): a write
saves nothing and fails with `UNAVAILABLE`; the tab reloads a fresh seed with a notice
(`replaced-in-other-tab`, or `reset-unreadable` with the old text kept for download). It never
writes quietly onto a new seed.

**The build marker.** `marker` is always `"MH_MOCK_RUNTIME"`. Because it is a property of the
returned object, minification keeps it in any bundle that includes the demo services, so build
checks can find the mock runtime by searching for it (C-37).

**Where the dev tools are served** (`src/lib/env/dev-tools.ts`): locally only for now. Production
deployments: never (not-found). Vercel previews: only once Deployment Protection for previews is
confirmed (`PREVIEW_PROTECTION_VERIFIED`, false until then; see DEPLOYMENT.md).

## Two tabs writing at the same moment (C-57 E8)

`localStorage` has no locking between tabs. If two tabs save demo data at almost exactly the same
moment, **one of the two updates can occasionally be lost** (the later save replaces the copy the
earlier one wrote). This is accepted for Phase 1A; the demo claims **no concurrency safety**.
Normal use is safe: every write re-reads what is saved first, so a tab that hasn't reloaded still
keeps the other tab's earlier changes.

What is guaranteed is that nothing is corrupted: every save is one whole copy of the data that
passes every import check, including the business rules, and the revision only moves forward.
`tests/unit/demo/concurrent-writes.test.ts` forces the race (same member checked in twice, two new
members, two payments competing for one receipt number, an import racing a write) and checks
exactly that. Phase 1B moves writes to the database, where transactions make this safe.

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
