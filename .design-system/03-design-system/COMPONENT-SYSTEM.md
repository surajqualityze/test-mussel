# Component System

> **Figma sync (2026-12-16, C-81):** what each component looks like per experience (anatomy, sizes, variants, states, tokens) is now specified from Figma in [COMPONENT-LIBRARY](COMPONENT-LIBRARY.md). This document keeps the engineering rules (shadcn base, states, focus ring, touch targets, locations). Where a visual value below (button radius and heights, member bottom nav + QR FAB, admin slide-over) differs from COMPONENT-LIBRARY, COMPONENT-LIBRARY wins once the surface is migrated.

**Foundation:** shadcn/ui (Radix primitives, copied into the repo) restyled with our semantic tokens. We do **not** install other UI kits. A shadcn component is added only when a screen needs it (Ponytail).

Every component:
- Uses semantic tokens only ([COLOR-TOKENS](COLOR-TOKENS.md)), so it works in all surface scopes and both admin themes.
- Has documented states: default, hover, focus-visible, active/pressed, disabled, loading, error (where relevant).
- Has a visible focus ring: 2 px `--ring`, 2 px offset, never removed.
- Meets touch target rules ([SPACING-AND-LAYOUT](SPACING-AND-LAYOUT.md)).

Location conventions are in [COMPONENT-ARCHITECTURE](../08-engineering/COMPONENT-ARCHITECTURE.md).

---

## 1. Primitives (shadcn-based)

### Button
| Variant | Look | Use |
|---|---|---|
| `primary` | `--accent` fill, `--accent-fg` text, radius full | One per view region. "Try for free", "Record payment", "Start workout" |
| `secondary` | `--surface` (or translucent on photos) + `--border-strong` | Second action |
| `ghost` | Transparent, `--fg`, hover `--bg-subtle` | Toolbar actions |
| `outline` | 1 px `--fg` border (website chips like ref 1 "Sport center") | Website tags/secondary |
| `destructive` | `--status-danger-fg` text on `--status-danger-bg`; solid red only in confirmation dialogs | Delete/revoke/refund |
| `icon` | Circular, 40 px (admin) / 44 px (app) | Arrows, close, more |
| `arrow-pill` | Primary pill with trailing 28 px circle containing `ArrowUpRight` (ref 1) | Website CTAs only |

Sizes: `sm` 32 px, `md` 40 px, `lg` 48 px (website/app primary 52 px). Pressed: `scale(0.97)` 100 ms ease-out, applied on pointer-down. Loading: label stays, spinner replaces the leading icon, width locked, `aria-busy`.

### Input, Textarea, Select, Combobox, DatePicker
- Height 40 (admin) / 48 (app, scanner). Font size 16 px minimum on touch devices.
- Label always visible above (no placeholder-as-label). Helper text below; error replaces helper with icon + message and sets `aria-invalid` + `aria-describedby`.
- Validation on blur, then live after the first error (modern-web-guidance `:user-invalid` pattern; React Hook Form `mode: "onTouched"`).
- Currency input: `₹` prefix, numeric keypad (`inputmode="decimal"`), formatted on blur.
- Phone input: `+91` default, 10-digit validation, `inputmode="tel"`.
- Date picker: shadcn Calendar in Popover; dates shown `3 Dec 2026`; keyboard entry allowed.
- Combobox (member search): debounced 200 ms, shows avatar, name, `MH-` code, status badge.

### Dialog / AlertDialog
- Dialog for forms that need focus; AlertDialog for destructive confirmation (type-to-confirm for refunds > ₹10,000 and QR regeneration).
- Max width 480 (confirm) / 640 (form). Overlay `--overlay` with no blur in admin (blur reserved for glass layers).
- Focus trapped; Escape closes (unless dirty, then a confirm-discard); focus returns to the trigger.

### Drawer / Sheet
- Admin **slide-over** (Sheet, right, 440 px) for detail and quick-edit without losing list context (ref 9).
- Member **bottom sheet** (Vaul-style drawer through shadcn Drawer) for set editing, filters, QR enlarge. Drag to dismiss with velocity handoff.
- Member **app drawer**: see §3.

### Tabs / Segmented control
- Tabs (underline) for page sections in admin.
- Segmented control (pill track with sliding thumb, ref 6 Week/Month/Year) for time ranges and small mode switches. Thumb moves with a Motion `layoutId` spring.

### Badge / Status pill
- `status` variant: icon + label, tinted bg (ref 9 "On Track" style). Never colour-only.
- `count` variant: numeric, tabular.
- `tag` variant: neutral outline.
- Membership statuses map: active→success, grace→warning, expiring (≤ 7 d)→warning, frozen→info + snowflake, upcoming→info, expired→danger, cancelled→neutral.

### Tooltip, Popover, DropdownMenu, ContextMenu
- Tooltip: 500 ms delay, 0 ms when moving between tooltips; never holds essential info (touch has no hover).
- Dropdown: anchored with `transform-origin` at the trigger; scale 0.96→1 + opacity, 150 ms.

### Toast
- **Sonner** (shadcn's toast). Bottom-right (admin), top-centre (app, clears the bottom nav). Auto-dismiss 4 s, errors persist until dismissed. Max 3 visible.
- Scanner results are **not** toasts; they are the result card (§4).

### Table / DataTable
- TanStack Table via shadcn DataTable pattern.
- Sticky header with edge blur; row height 52 (comfortable) / 40 (compact toggle).
- Server-side pagination, sort and filter (URL-synced search params). Never load all rows.
- Columns: numbers right-aligned with tabular numerals; dates left; status pill; row actions in a trailing `MoreHorizontal` menu.
- Empty state inside the table frame with an action.
- Bulk select only where a bulk action exists (export, notify).
- Below `md`: table becomes a stacked list (each row a compact card) via a column-priority config.

### Skeleton, Spinner, Progress
- Skeletons match final layout dimensions (no CLS). Shimmer disabled under reduced motion.
- Spinner only inside buttons and for < 1 s waits.

---

## 2. Composite components

### StatCard / KPI tile (admin)
Label (`adm-caption`, muted), value (`adm-kpi`), delta vs previous period (arrow + %, success/danger with icon), optional sparkline (single series, no legend), whole tile is a link to the underlying list. Loading skeleton; error shows "—" with retry icon and tooltip. Container-query layout: below 260 px wide the sparkline drops.

### MetricRow (member app, ref 7)
Leading icon in a 40 px circle, label + source line, big value + unit, delta chip. Tap opens the metric's history.

### ProgressRing / SegmentedBar / CapsuleMeter (member app)
- ProgressRing: SVG, 6 px stroke, round caps, `--accent-gradient`, animated with stroke-dashoffset on mount only.
- SegmentedBar (ref 5 workout progress): N segments with 3 px gaps; filled segments use the gradient.
- CapsuleMeter (ref 5 hydration): vertical capsules for discrete counts (water glasses, weekly workouts).
All expose `role="progressbar"` with `aria-valuenow/min/max` and a text equivalent.

### Gauge (member app, ref 7)
Radial tick arc for a single score (e.g., weekly consistency). Ticks are static; the marker animates once.

### Charts
See [DATA-VISUALIZATION](DATA-VISUALIZATION.md). Recharts wrappers: `LineChartCard`, `BarChartCard`, `AreaChartCard`, `Heatmap` (peak hours), each with title, range control, legend rules, tooltip, a table-view toggle, and empty/error states.

### QR components
- **QRCode**: rendered client-side as SVG from the credential token (library: `qrcode`), error correction level **M**, quiet zone 4 modules, dark modules `#0B0B0C` on white **always** (even in the dark app; scanners need contrast). Minimum rendered size 220 px in app.
- **MembershipCard**: the digital card. A teal gradient card with the brand monogram, member name, `MH-` code, plan, valid-until, a white rounded panel holding the QR, and a status badge. Variants: `screen`, `print` (85.6 × 54 mm CR80 card, CSS `@page`), `download` (PNG 1080 × 1350 via canvas).
- **QR brightness boost:** when the QR is shown full-screen, the UI raises to a white sheet and requests a Screen Wake Lock (`navigator.wakeLock`, where supported).
- **ScannerViewport** (admin): camera preview with a rounded square reticle, torch toggle (if supported), camera switcher, pause/resume, permission-denied state with instructions, and a manual-search field always visible.
- **ScanResultCard** (admin): see [QR-ATTENDANCE §UI](../05-features/QR-ATTENDANCE.md).

### Navigation
- **SiteNav:** logo left, 5 links centre, "Log in" text link + primary "Try for free" right (ref 1). Mobile: menu button → full-screen sheet with large links (heading-lg), CTA at bottom.
- **AdminSidebar:** grouped nav (Overview · Front desk: Scanner, Attendance · People: Members, Leads · Business: Memberships & Plans, Payments, Expenses, Reports · Content: Exercises, Announcements · System: Settings, Staff, Audit log). Items hidden *and* routes protected by role. Collapsible rail. Gym switcher slot at top (multi-gym future).
- **AdminTopBar:** page title/breadcrumb, ⌘K command palette trigger (pill search, ref 9), theme toggle, notifications bell, profile menu.
- **CommandPalette:** shadcn Command in a glass dialog. Jump to member by name/code, pages, actions ("Record payment", "Open scanner").
- **MemberBottomNav** and **AppDrawer**: §3.

### Forms
React Hook Form + Zod resolver; the **same Zod schema** validates on the server action ([API-ARCHITECTURE](../06-architecture/API-ARCHITECTURE.md)). Field components: `FormField` → `Label`, control, `FormMessage`. Submit buttons disable only while submitting; inputs never lock.

### Empty, error, offline states
- Empty: an illustration-free composition: icon in a 48 px circle, one-sentence title, one-sentence explanation, one action.
- Error: what failed + retry; technical detail behind "Details" for staff.
- Offline (app): a slim banner under the top bar; queued writes counted ("2 sets waiting to sync").

---

## 3. Member navigation

### MemberBottomNav
- Floating pill: height 64, radius full, inset 12 px from sides, `bottom: max(12px, env(safe-area-inset-bottom))`.
- Material: `--surface-glass` + `backdrop-filter: blur(20px) saturate(180%)` + 1 px `--border` + `--shadow-md` ([GLASSMORPHISM](GLASSMORPHISM.md)).
- Five items: Home (`House`), Workout (`Dumbbell`), Progress (`ChartSpline`), Attendance (`CalendarCheck`), Profile (`CircleUser`). Icon 24 px, label 11 px/500 under the icon **only on the active item** (keeps it calm, like ref 5). Inactive labels are present for screen readers.
- Active indicator: a pill behind the active icon (`--accent-subtle` fill, cyan icon) that slides between items with Motion `layoutId`, spring `{ type: "spring", bounce: 0, duration: 0.35 }`.
- A separate 56 px circular **QR button** (cyan fill) sits to the right of the pill (ref 5 FAB), opening the full-screen QR card. It is the fastest path at the desk.
- Hides on scroll down within workout logging only (to maximise space), reappears on scroll up; never hides elsewhere.
- `<nav aria-label="Primary">`, items are links with `aria-current="page"`.

### AppDrawer (glass)
- Trigger: the menu button in the top bar (`Menu` icon, top-left, ref 5).
- Content: Membership & card · Workout library · Workout history · Personal records · Body metrics · Achievements · Notifications · Announcements · Goals · Settings · Help · Sign out. Phase 2 items (Nutrition, Progress photos, Challenges, My trainer) appear only when enabled.
- Presentation: sheet from the left on phones covering 86% width, max 360 px; glass material over a dimmed, slightly scaled-back app (`scale(0.96)`, `opacity 0.6` on the main content, blur 8 px). Opening/closing: spring `bounce 0, duration 0.4`; blur and scale animate together (Apple skill).
- Grouped list with section headers; current page indicated.
- Accessibility: Radix Dialog semantics (`role="dialog"`, `aria-modal`), focus moves to the first item, Escape and swipe-left close, focus returns to the trigger; background `inert`.
- Reduced motion: cross-fade only; reduced transparency: solid `--surface-raised`.

---

## 4. Component inventory by experience

| Component | Site | App | Admin |
|---|---|---|---|
| Button, Input, Select, Dialog, Tabs, Badge, Tooltip, Toast | ✓ | ✓ | ✓ |
| SiteNav, Hero, FloatingInfoCard, FacilityCard, BentoGrid, MarqueeBand, PlanCard, TrainerCard, BlogCard, Footer, EnquiryForm | ✓ | | |
| MemberBottomNav, AppDrawer, HeroCard, MetricRow, ProgressRing, SegmentedBar, CapsuleMeter, Gauge, SetLogger, RestTimer, ExerciseCard, MembershipCard | | ✓ | |
| AdminSidebar, TopBar, CommandPalette, StatCard, DataTable, SlideOver, ScannerViewport, ScanResultCard, ReceiptView, FilterBar, DateRangePicker | | | ✓ |
| Charts | | ✓ | ✓ |
| QRCode | | ✓ | ✓ (print) |
