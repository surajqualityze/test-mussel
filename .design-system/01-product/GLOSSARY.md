# Glossary

Exact meanings. Code identifiers are in `code`. When a document uses one of these words, it means this and nothing looser.

| Term | Definition |
|---|---|
| **Gym** (`gyms`) | A physical location and the tenant boundary. Every tenant row has `gym_id`. A future "organisation" groups gyms; see [APPLICATION-ARCHITECTURE](../06-architecture/APPLICATION-ARCHITECTURE.md). |
| **Gym day** (`gym_date`) | The calendar date in the gym's time zone (`Asia/Kolkata`) at the moment of check-in. Opening hours never cross midnight in v1 [C-04], so a session belongs to exactly one gym day. |
| **Opening hours** | Per-weekday `opens_at` / `closes_at` local times, or "closed" [C-04]. Special-date overrides (holidays) are supported. |
| **Member** (`members`) | A person registered at a gym, identified by `member_code` (`MH-00001`) [C-13]. A member may exist before they have an app login (`user_id` null until they accept the invite). |
| **User** | An authenticated identity (Supabase `auth.users` from Phase 1B; a mock demo persona in Phase 1A). One user can hold roles at several gyms (future). |
| **Staff** | A user with role `owner`, `receptionist` or (Phase 2) `trainer` at a gym. |
| **Membership plan** (`membership_plans`) | A sellable product: name, duration (months, or days for custom), price, freeze limits, preset discounts. |
| **Membership** (`memberships`) | One purchased period for one member. It is never overwritten; renewals create new rows [C-26]. |
| **Effective end date** | `end_date` + freeze days + extension days. This date drives validity. |
| **Membership status** (derived) | `upcoming` (starts later) · `active` · `grace` (past effective end, within grace days) · `frozen` (today inside a freeze) · `expired` · `cancelled`. Computed, never typed in by hand. |
| **Member validity** | Whether the member may enter today: they hold a membership whose status is `active` or `grace`. |
| **Payment status** (derived, per membership) | `unpaid` · `partial` · `paid` · `overpaid`, from `final_price` minus net payments. Independent of membership status [C-08]. |
| **Outstanding balance** | `final_price − Σ payments + Σ refunds` for a membership, never negative in display (overpaid shows separately). |
| **Transaction** (`payments`) | An immutable money record: `payment`, `refund`, or `adjustment`, with method, date and reference. Corrections reverse; they never edit. |
| **Receipt** | Printable proof of a `payment` transaction with a sequential number [A-15]. |
| **QR credential** (`member_qr_credentials`) | A random 256-bit secret encoded in a member's QR code. It contains no personal data [A-21]. |
| **Scan event** (`scan_events`) | Every scan attempt and its result, accepted or not. This is the raw audit trail of the scanner. |
| **Attendance session** (`attendance_sessions`) | One physical visit: check-in time, optional check-out time, sources, status. A member can have several per day. |
| **Open session** | A session with no `check_out_at`. A member has at most one open session at a time. "Currently inside" means members with an open session. |
| **Attendance credit** (`daily_attendance`) | At most one row per (gym, member, gym day) [C-22]. Created by the first accepted check-in of the day. Streaks and "visits" count credits. |
| **Completed visit** | A session closed by staff (`scanner_staff` or `manual_staff`) or by a correction. |
| **Auto-closed session** | A session closed by the scheduler at closing time (`checkout_source = system_auto`) [C-25]. |
| **Checkout source** | `scanner_staff` (Check Out pressed on the scanner result) · `manual_staff` (from the attendance list) · `system_auto` (scheduler) · `correction` (attendance adjustment). |
| **Override** | A staff decision to admit a member the rules would reject. It requires a reason and creates an audit row [C-07]. |
| **Workout template** | A reusable ordered list of exercises with target sets, reps and rest. |
| **Workout plan assignment** | A template (or set of day templates) assigned to a member. |
| **Workout session** | A member performing a workout: started, then completed or abandoned. It is distinct from an attendance session. |
| **Set log** | One performed set: weight, reps, completed flag, optional RPE. |
| **Personal record (PR)** | Defined in [A-23]. |
| **Attendance streak** | Defined in [A-09]. |
| **Workout streak** | Defined in [A-10]. |
| **Lead** | A website enquiry or manually added prospect, tracked to conversion. |
| **Expense** | Money the gym spends, recorded by the owner. |
| **Audit log** | An append-only record of who changed what, when, before and after. |
