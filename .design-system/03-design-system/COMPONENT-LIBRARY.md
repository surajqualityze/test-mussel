# Component Library (from Figma, 2026-12-16)

Specs read from the Figma components (sizes, padding, radius, variables, styles are exact). Token names refer to [DESIGN-TOKENS](DESIGN-TOKENS.md). The engineering rules (shadcn base, semantic tokens only, focus ring, touch targets) stay in [COMPONENT-SYSTEM](COMPONENT-SYSTEM.md); this file says what each component **looks like**. Only components that exist in Figma are listed.

Notation: `p T,R,B,L` padding, `g` gap, `r` radius. "Glass small" etc. are effect styles.

## 1. Inventory

| Component | Member | Trainer | Admin | Shared states (web/admin) | Figma |
|---|---|---|---|---|---|
| Button | ✓ | reuses Member | ✓ (own) | Web/Button | 19:29 · 96:4910 · 239:10383 |
| Icon button / icon circle | ✓ | reuses | ✓ | | 19:43 · 96:4901 · 239:10407 |
| Chip / filter chip | ✓ | reuses | ✓ Filter chip | | 19:49 · 96:4909 · 240:10317 |
| Segmented control / segment item | ✓ | Duration selector | ✓ | | 19:89 · 318:39458 · 239:10448 |
| Tabs | | | ✓ Tab | | 239:10455 |
| Status pill / badge | ✓ (black pill) | tinted status labels | ✓ Badge (6 tones) | | 19:62 · 239:10430 |
| Text field / form field | ✓ | reuses | ✓ (input, select, textarea) | Web/Field | 19:88 · 240:10386 |
| Search field | | | ✓ | | 240:10304 |
| Toggle / checkbox | ✓ Toggle | reuses | ✓ Toggle, Checkbox | | 27:1859 · 239:10460 · 239:10465 |
| List row | ✓ | Client card | Table cell, Person cell | | 19:63 · 318:39457 · 240:10402/3 |
| Card | glass cards (no component) | Package card, Client card, Slot | KPI card, Card header | State/Skeleton card | 318:39346 · 240:10499 |
| Avatar | initials in glass circles | same | ✓ (S 28, M 36, L 72) | | 239:10440 |
| Toast | ✓ | reuses | ✓ | | 19:106 · 240:10453 |
| Dialog / modal | overlays (sheet style) | Dialog · Sign out | Confirmation dialog, Modal header/footer | | 240:10591 · 240:10592/602 |
| Drawer / sheet | App Drawer, bottom sheets | bottom sheets | Drawer header (440 drawer), phone sheets | | 20:1161 · 240:10614 |
| Dropdown menu | | | ✓ | | 240:10624 |
| Navigation | Bottom bar dock + App Drawer | Tab bar / rail | Sidebar, Nav item, Top bar | Web/Header | 96:4916 · 309:38300 · 241:10955 · 239:10513 · 241:11005 |
| Pagination, date range | | | ✓ | | 240:10409 · 240:10637 |
| Page header | | | ✓ | | 240:10505 |
| Empty / loading / error | state screens (07 States) | state screens | Empty state, Loading skeleton (row/card/chart), Error state | State/Message (block/banner × 5 tones), State/Skeleton card | 240:10515/43/44 · 193:7479/80 |
| Domain components | Membership card, Streak capsule, Milestone badge, PT package summary | Slot, Package card, Client card | KPI card | | 60:3602 · 64:4208 · 64:4257 · 358:49447 |
| Tooltip | — not in Figma | — | — | — | Do not build until designed |

## 2. Member App components (also used by the Trainer Portal)

### Button (19:29, 96:4910)
- **Anatomy:** label (`app-body-strong`, Medium 14; standalone primary uses SemiBold 16) + optional trailing 44 px black circle with an arrow (Primary).
- **Size:** 56 high, radius pill. Primary padding 6/6/6/24, gap 16 (label left, circle right). Other styles padding 0/24, gap 8.
- **Variants:** Primary (`core/white` fill, black label, trailing circle) · White (white fill, `accent-fg` label, no circle) · Secondary (`glass-raised` 16% + 1 px `glass-border-small` 22% + Glass small blur, white label) · Ghost (no fill, white label) · Danger (no fill, `member/danger` label).
- **States:** Figma draws no hover, pressed, disabled or loading. Use COMPONENT-SYSTEM rules: pressed `scale(0.97)`, disabled lowered opacity, loading keeps width.

### Icon button / icon circle (19:43, 96:4901)
44 × 44 r22 or 32 × 32 r16. Styles: Glass (13% + 22% border + Glass small), Selected / Accent (white fill), Black (`core/black` + 22% border). Icons 24 px.

### Chip (19:49, 96:4909)
Height 36 (or 35–37 in the overview), padding 0/16 (9/16), radius pill, gap 6. Off: 13% glass + 22% border, label `app-label` white 82%. On: white fill, SemiBold black label.

### Status pill (19:62)
Height 28, padding 6/12/6/10, gap 6, radius pill, **black** fill (`core/black`), white `app-caption` text, leading 7 px status dot. Variants Active, Expiring, Expired, Frozen (dot colour carries the status; text always says it).

### List row (19:63)
361 × 64, padding 12/16/12/14, gap 14, radius 18, `glass-strong` 25% + 22% border + Glass small. Title `app-body-strong`, subtitle `app-body-sm` at 82%.

### Text field (19:88)
Label (`app-label`, 82%) above a 361 × 54 field, gap 8. States Default, Focused, Error (adds `app-caption` in `member/danger`). Field radius `radius/control` 14. Input text 14 px in Figma: code must still render inputs at ≥ 16 px on touch devices to stop iOS zoom (accessibility rule wins).

### Segmented control (19:89)
361 × 40, padding 4, gap 4, radius pill, 13% glass track; selected segment white with SemiBold 14 black label; others `app-label` 82%.

### Toggle (27:1859)
52 × 32 r16. Off: 13% glass + 22% border. On: `glass-selected` 26% + `glass-border-selected` 50%.

### Toast (19:106)
Height 46, padding 12/18/12/14, gap 10, radius 18, `member/glass` 20% + 28% border + Glass effect, `app-label` white. Types Success, Error (icon differs). Motion: slide down 200 ms, auto-dismiss 4 s.

### Bottom bar dock (96:4916)
269 × 64 pill, padding 8, gap 14, glass 13% + 28% border + Glass effect. Children: Launcher (opens App Drawer), Current (white pill with the current section name, SemiBold 14), QR (opens the secure pass).

### App Drawer (20:1161)
**Built (C-85):** `DockBar` and `MemberDock` in `src/app/(member)/app/_components/MemberDock.tsx`; the open state is `MemberMenu.tsx` (Radix Dialog, loaded on the launcher's first press). Destinations and links: `nav.ts`. Panel tint 20 % instead of 35 % for label contrast (D-F5-3); a Sign out row is added (D-F5-2).
Variants State (Closed, Open) × Active (Home, Workouts, Progress, Attendance, Membership, Profile). Open: navy scrim 62%; panel 361 wide, inset 16, radius 32, `core/glass-prominent` 35%; header with member name, code and status pill; tile grid for the six primary destinations (active tile white); rows for Personal training, Exercise library, Workout history, Streaks & milestones, Settings; dock stays visible under the panel. Motion: slide up 280 ms ease-out.

### Bottom sheet (overlays 157:5326…)
Full width, top radius 28, white 35% glass over a navy scrim. Used for configure exercise, log set, rest timer, exercise options, finish workout, workout paused, sign out, request package, cancel booking.

### Domain components
**Member Home building blocks (built, C-85),** in `src/app/(member)/app/_components/home/`: `GlassCard` (strong 13 % or prominent 35 %), `SectionHeading` (title, subtitle, link), `IconCircle`, `Ring` (progress ring) and `Loaded` (skeleton → content → retryable error) in `glass.tsx`; `HomeTopRow` and `StreakCapsule`, `HomeGreeting` (`HomeHeader.tsx`); `TodayCard`; `AtAGlance`; `ThisWeek`, `WorkoutsPerWeek`, `FitnessProgress`, `AttendanceSummary`, `Shortcuts` (`HomeSections.tsx`); `HomeBackdrop` (server, `next/image`).
- **Membership card** (60:3602): Tier Plus / Pro / Elite × Front / Back; flips on the Y axis (480 ms).
- **Streak capsule** (64:4208): Collapsed 46 high pill (glass-strong 25%, Glass strong effect, flame + count), Expanded 361 × 82 r20, Zero state.
- **Milestone badge** (64:4257): Level White, Yellow, Orange, Green, Brown, Black (belt colours).
- **PT package summary** (358:49447): 361 wide, padding 18, gap 12, r24, glass-strong 25%. States Active, Expiring soon, No sessions left, Expired, Waiting for payment, None.

## 3. Trainer Portal components

- **Tab bar** (309:38300): 361 × 64 pill, padding 6, gap 2, `glass-strong` 25% + 28% border + Glass effect. Active tab: white pill, `glass-tile-selected` black label; others `glass-tile` white 82%. Variants Active = Home, Clients, Schedule, Workouts, Profile.
- **Slot** (309:38331): 104 × 60, r16, label (`app-body-strong`) + meta (`glass-tile`), gap 3. Available (16% glass + 22% border), Selected (white, black text), Booked (`trainer/slot-booked` 6%, caption text), Unavailable (border only, caption text), Pending (`member/warning-tint` + 1 px `member/warning`, `warning-on-tint` text).
- **Package card** (318:39346): 361 wide, padding 16/18, gap 12, r24, glass 13% + 28% border + Glass small. Session count `app-stat-xl` in the category colour (`trainer/cat-*`), price `app-stat-md`; "Price not configured" variant replaces the price with a muted label.
- **Client card** (318:39457): 361 wide, padding 14/16, gap 10, r24, glass 13%. Status label colour: Active `member/success`, Expiring `warning-on-tint`, No sessions `danger-on-tint`, Completed / Inactive 82% white.
- **Duration selector** (318:39458): row of chips (All + 1–12 months), gap 8, selected chip white.
- **Rail** (tablet/desktop frames): 82 × 368, r32, same five destinations stacked, active item white.

## 4. Admin components

### Button (239:10383)
- **Sizes:** M 40–41 high, padding 10/18, label `admin-body-strong`; S 28 high, padding 6/12, label `admin-label`. Radius 10. Gap 8 (icon + label).
- **Kinds × states:** Primary (`accent` navy; hover `accent-hover` + Button hover shadow) · Secondary (`surface` + 1 px `border-strong`, `fg` label; hover `bg-subtle`) · Ghost (no fill; hover `bg-subtle`) · Destructive (`danger-solid`, `on-solid` label) · Disabled for all (`bg-subtle` + `border`, `fg-subtle` label, no shadow, no hover). Shadow: Button effect on Primary, Secondary, Destructive.
- Reserve Primary for the one main action per view. Dark mode Primary is `#E6ECF8` with navy text.

### Icon button (239:10407)
40 × 40 r10. Default `surface` + `border` + Control shadow; Hover `bg-subtle` + `border`; Selected `bg-subtle`.

### Badge (239:10430)
Height 22, padding 3/10/3/8, gap 6, radius pill, tone tint fill + tone text (`admin-label`). Tones Success, Warning, Danger, Info, Neutral, Accent.

### Avatar (239:10440)
S 28, M 36, L 72; `accent-subtle` fill, 1.5 px `glass-border`, initials in `accent-text` (caption / label / title).

### Segment item (239:10448) and Tab (239:10455)
Segment: 28 high, padding 6/14, pill; selected `accent-soft` + `fg`, unselected `fg-muted`. Tab: padding 10/4/0/4, label `admin-body-strong`; selected `fg` with a 2 px indicator bar under the label, unselected `fg-muted` (indicator hidden).

### Toggle (239:10460) and Checkbox (239:10465)
Toggle 44 × 24, padding 3, pill; On `accent` + Button shadow, Off `bg-subtle` + Inset. Checkbox 18 × 18 r5; checked `accent`, unchecked `glass-subtle` + 1.5 px `border-strong`.

### Nav item (239:10513)
232 × 40 (rail 48 × 40), padding 0/12, gap 12, r10, `admin-body`. Default `fg-muted`; Hover `bg-subtle` + `fg`; Active `accent-soft` + `fg`.

### Search field (240:10304)
320 × 40, padding 0/14, gap 10, r12. Default `bg-subtle` + Inset, placeholder `fg-subtle`, trailing `⌘K` hint in `admin-mono`. Focus `surface-raised` + 1 px `accent` + Focus ring.

### Filter chip (240:10317)
Height 32, padding 7/10/7/12, gap 6, pill. Default `glass-subtle` + `border-strong`; Active and Open `accent-subtle` + 1 px `accent`, label `accent-text`.

### Form field (240:10386)
Label (`admin-label`, `fg-muted`) + control + helper (`admin-caption`), gap 6, 320 wide. Types Input, Select, Textarea; states Default, Focus, Error (helper in `danger`), Disabled (value `fg-subtle`). Control boundary uses `border-input` (3:1).

### Table (240:10402, 240:10403, 240:10409)
Header cell 40 high, `admin-label` `fg-subtle` (uppercase allowed). Body cells 56 high, padding 0/12: Text, Strong, Muted, Mono (`admin-mono`), Amount (right-aligned, tabular). Person cell: avatar + name + code, gap 12. Pagination 40 high: range caption + page buttons.

### KPI card (240:10499)
264 × 140, padding 18/20, gap 8, r20, `surface` + 1 px `border` + Card shadow. Label `admin-label` `fg-muted`, value `admin-stat`, delta badge (`success` / `danger` / neutral), link "View →" in `accent-text`. Variants Delta Up, Down, Neutral.

### Card header (240:10500) and Page header (240:10505)
Card header: `admin-heading` title + `admin-caption` subtitle + right link (`accent-text`). Page header: `admin-display` title, breadcrumb/eyebrow `admin-label` `accent-text`, description `admin-body` `fg-muted`, gap 6.

### Overlays
- **Confirmation dialog** (240:10591): 440 wide, padding 24, gap 16, r20, `glass-modal` + `glass-border` + Overlay. Tone Danger (destructive button) or Primary.
- **Modal** (e.g. 255:16840): 560 wide, r20, header 64 (`admin-title` + caption, bottom border) and footer 72 (caption + secondary + primary).
- **Drawer** (e.g. 256:18399): 440 wide, inset 12 from top/right/bottom, r20; header 72 (`admin-title` + caption + close). Below 768 it becomes a bottom sheet (390 × 844 frames).
- **Dropdown menu** (240:10624): 220 wide, padding 6, gap 2, r12, `glass-modal` + Overlay (board says Dropdown effect).
- **Toast** (240:10453): 476 × 54, padding 12/16, gap 12, r12, `surface-raised` + `glass-border` + Overlay; tones Success, Info, Danger.

### States (240:10515, 240:10543, 240:10544)
Empty state: padding 32, gap 10, heading + body + one action. Loading skeleton: Row (520 × 58), Card (260 × 110), Chart (260 × 186), r20, `glass-subtle` + Hairline. Error state: padding 28, title + caption + retry.

### Shell (241:10955, 241:11005)
Sidebar: 264 expanded / 72 rail, floating (inset 12), r20, padding 20/16, gap 4, Navigation shadow; owner and receptionist variants. Top bar: desktop 64 high r12 padding 0/20 gap 12 (breadcrumb, search, theme, bell, account); phone 60 high, no radius.

## 5. Shared state components (website and admin light)

- **State/Message** (193:7479): Layout Block or Banner × Tone Neutral, Info, Warning, Danger, Success.
- **State/Skeleton card** (193:7480): 400 × 302.
- **Error pages** (192:7147…): 401, 403, 404, 500, 503, Offline, Session expired; desktop 1440 and mobile 390; large Geist code numerals (`Website/code-xl` 220, `code-md` 120).

Member and Trainer render their own glass versions of these states (Member · 07 States, Trainer loading/error frames), not the website components.
