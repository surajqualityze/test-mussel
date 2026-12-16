# Design Tokens (Figma-synchronised reference)

> **Source:** Figma file `zTX6ZmzmEANsNFMHAuZK7o`, local variables, text styles and effect styles, read through the Figma Plugin API on **2026-12-16**. Every value below is copied from Figma, not measured from screenshots. **Figma is the visual source of truth [C-81].**
> **Status of the code:** `src/styles/tokens.css` still holds the pre-Figma values (teal/cyan member, lime admin). The gaps are listed in [FIGMA-IMPLEMENTATION-AUDIT](../09-development/FIGMA-IMPLEMENTATION-AUDIT.md). Do not change code from this document without a milestone that covers it.

Related: [FIGMA-DESIGN-INVENTORY](FIGMA-DESIGN-INVENTORY.md) (what exists where), [COMPONENT-LIBRARY](COMPONENT-LIBRARY.md) (component specs), [COLOR-TOKENS](COLOR-TOKENS.md) (token layers and the older mappings), [TYPOGRAPHY](TYPOGRAPHY.md).

## 0. How tokens are organised

| Layer | Figma | Code name (target) | Scope |
|---|---|---|---|
| Global scale | collection **Scale** (`radius/*`, `space/*`) | Tailwind `--radius-*`, spacing scale | All experiences |
| Member primitives | collection **Member · White glass core** (`core/*`), mode *Dark photo* | `--core-*` primitives (`core/glass` → `--core-glass`) | Member App and Trainer Portal |
| Member semantic | collection **Member** (`member/*`), mode *White glass* | semantic `--*` inside `[data-surface="member"]` (`member/fg` → `--fg`) | Member App, reused by Trainer Portal |
| Trainer additions | collection **Trainer** (`trainer/*`), mode *Dark photo* | `--trainer-*` inside a new `[data-surface="trainer"]` scope that inherits the member mapping [Proposed] | Trainer Portal only |
| Admin semantic | collection **Admin** (`admin/*`), modes *Light* / *Dark* | semantic `--*` inside `[data-surface="admin"]` + `data-theme` (`admin/fg` → `--fg`) | Admin Dashboard only |
| Website | collection **Website** (`web/*`), mode *Light* | semantic `--*` inside `[data-surface="site"]` | Public website (already matches code) |
| Prototype state | collection **Member · Prototype state** (`sel/*`, `cfg/*`, `plan/*`, `sched/*`, `dr/*`…) | **not tokens**: prototype variables that drive Figma interactions (selected exercises, plan names, schedule). Never ported to CSS. | Figma prototype only |

Naming rule: the part after the collection prefix becomes the CSS name. Components keep using semantic utilities (`bg-surface`, `text-fg-muted`), so one component renders correctly in every surface.

**Global vs experience-specific.** Only the **Scale** collection and the motion tokens are global. Colour, type and effects are per experience on purpose: Member and Trainer share the White glass language; Admin is Minimal Navy & Frosted White; the website is Editorial daylight. The one shared colour is navy `#060B22` (Member `core/photo-base` = Admin `navy-950`).

---

## 1. Global scale (collection "Scale")

| Figma variable | Value | Target token | Use |
|---|---|---|---|
| `radius/control` | 14 | `--radius-md` (code: 14 ✓) | Member controls (inputs) |
| `radius/card` | 20 | `--radius-lg` (code: 20 ✓) | Member and Admin cards |
| `radius/sheet` | 28 | `--radius-sheet` (new) | Member bottom sheets (top corners) |
| `radius/pill` | 999 | `--radius-full` | Buttons, chips, tab bars, pills |
| `space/1…8` | 4, 8, 12, 16, 20, 24, 32 | Tailwind spacing `1…8` (same 4 px base) | All |

Radii used on screens but **not** variables (measured on components, so exact): Member 16 (slot, 32 px icon circle), 18 (list row, toast), 22 (44 px icon circle), 24 (PT and trainer cards), 32 (Home hero card, drawer panel, trainer tab rail). Admin 5 (checkbox), 6 and 8 (badges, chips, per the board), 10 (buttons, inputs, nav items, icon buttons), 12 (search field, tables, lists, dropdown, toast), 20 (cards, KPI tiles, modals, drawers, sidebar).

Admin spacing scale (board text): **4 · 8 · 12 · 16 · 24 · 32 · 48**.

## 2. Member App colour (collections "Member · White glass core" and "Member")

### 2.1 Core primitives (`core/*`, mode Dark photo)
| Variable | Value | | Variable | Value |
|---|---|---|---|---|
| `core/photo-base` | `#060B22` | | `core/glass` | white 13% |
| `core/text-primary` | `#FFFFFF` | | `core/glass-small` | white 13% |
| `core/text-body` | white 82% | | `core/glass-raised` | white 16% |
| `core/text-caption` | white 60% | | `core/glass-float` | white 20% |
| `core/overline` | white 65% | | `core/glass-strong` | white 25% |
| `core/live` | `#3DFF6E` | | `core/glass-selected` | white 26% |
| `core/warm` | `#FF8A3D` | | `core/glass-prominent` | white 35% |
| `core/black` | `#0A0A0A` | | `core/glass-border-small` | white 22% |
| `core/white` | `#FFFFFF` | | `core/glass-border` | white 28% |
| `core/track` | white 20% | | `core/glass-border-selected` | white 50% |
| `core/upcoming` | white 25% | | `core/divider` | white 30% |
| `core/scrim` | `#060B22` 70% | | `core/divider-clear` | white 0% |
| `core/scrim-clear` | `#060B22` 0% | | | |

### 2.2 Semantic (`member/*`, mode White glass)
| Variable | Value (resolved) | Meaning |
|---|---|---|
| `member/bg` | → `core/photo-base` `#060B22` | Canvas under the photo |
| `member/bg-subtle` | white 8% | Sunken areas |
| `member/surface` | → `core/glass` (13%) | Card glass |
| `member/surface-raised` | → `core/glass-raised` (16%) | Raised glass |
| `member/glass` | → `core/glass-float` (20%) | Floating layers (toast) |
| `member/glass-strong` | → `core/glass-strong` (25%) | Streak capsule, list rows |
| `member/hero-start` / `hero-end` | white 18% / white 8% | Hero gradient |
| `member/accent` | → `core/white` | **Primary action is white** |
| `member/accent-hover` | white 85% | |
| `member/accent-fg` | → `core/black` `#0A0A0A` | Label on white |
| `member/accent-subtle` | white 16% | |
| `member/accent-line` | → `core/divider` (30%) | Accent rules |
| `member/fg` / `fg-muted` / `fg-subtle` | white / 82% / 60% | Text |
| `member/border` / `border-strong` | white 22% / 28% | Hairlines |
| `member/glass-border` | → `core/glass-border` (28%) | |
| `member/highlight` | white 70% | Inner highlight |
| `member/glow` | white 30% | One glow per screen max |
| `member/scrim` | `#060B22` 62% | Drawer / sheet scrim |
| `member/photo-mask` / `photo-mask-clear` | `#060B22` 85% / 0% | Photo fade |
| `member/success` | → `core/live` `#3DFF6E` | **Live states only** |
| `member/streak` | → `core/warm` `#FF8A3D` | **Streaks only** |
| `member/warning` / `danger` | `#FBBF24` / `#F87171` | |
| `member/success-tint` / `warning-tint` / `danger-tint` | `#3DFF6E` 16% / `#FBBF24` 14% / `#F87171` 14% | Tinted chips |
| `member/frozen-tint` / `streak-tint` | white 16% / `#FF8A3D` 18% | |
| `member/warning-on-tint` / `danger-on-tint` | `#FCD34D` / `#FECACA` | Text on tinted chips (contrast pass) |
| `member/white` | → `core/white` | |
| `member/blue-600` | white 50% | **Naming leftover**: value is white, not blue. Do not port under this name [FQ-05]. |

Visual rules written on the Figma board "Visual direction" (68:4691): glass 13% base, 16% raised, 20% floating, 25% strong; never below 12% or above 25% (the drawer panel and sheets use `core/glass-prominent` 35%, see [FQ-06]); one accent per region; body text only inside glass or over a scrim (≥ 4.5:1); charts white for met, faint white track for not yet, dashed for partial.

## 3. Trainer Portal additions (collection "Trainer", mode Dark photo)

The Trainer Portal uses every Member and core token above, plus:

| Variable | Value | Use |
|---|---|---|
| `trainer/info` / `info-tint` | `#C7D8FF` / `#9DBEFF` 16% | Info chips (e.g. "Nothing is booked until you confirm") |
| `trainer/ambient-blue` | `#2457C5` 42% | Radial ambient light (replaces the member photo) |
| `trainer/ambient-warm` | `#FF8A3D` 10% | Second, restrained radial light |
| `trainer/sheet` | `#0C1433` 96% | Bottom-sheet surface (near-solid, unlike member 35% glass) |
| `trainer/slot-booked` | white 6% | Booked slot fill |
| `trainer/qr-plate` | `#FFFFFF` | Plate behind the QR code |
| `trainer/cat-personal` | `#F2F4FA` | Category accents, **only on session counts and dots** |
| `trainer/cat-strength` | `#FFB27A` | |
| `trainer/cat-weight` | `#7FE3B0` | |
| `trainer/cat-muscle` | `#9DBEFF` | |
| `trainer/cat-functional` | `#C9B6FF` | |
| `trainer/cat-sports` | `#FFD36E` | |
| `trainer/cat-mobility` | `#8FE0E8` | |
| `trainer/cat-custom` | `#FF9EC2` | |

Trainer background recipe (Home, 313:39686): solid `#060B22`, radial `#2457C5` 42% → 0, radial `#FF8A3D` 10% → 0. No photo.

## 4. Admin Dashboard colour (collection "Admin", modes Light / Dark)

| Variable | Light | Dark | Notes |
|---|---|---|---|
| `admin/navy-950` | `#060B22` | `#060B22` | = Member `core/photo-base` |
| `admin/navy-900` | `#0E1733` | `#0E1733` | Primary buttons, emphasis |
| `admin/navy-700` | `#1F2C57` | `#1F2C57` | Primary hover |
| `admin/bg` | `#EEF2F8` | `#060B22` | Pale blue-grey canvas |
| `admin/bg-subtle` | `#E4EAF3` | `#0B1330` | |
| `admin/surface` | `#FFFFFF` | `#0F1838` | Cards (solid) |
| `admin/surface-raised` | `#FFFFFF` | `#141F45` | |
| `admin/fg` | `#0E1733` | `#EEF2FA` | |
| `admin/fg-muted` | `#4A5570` | `#A9B3CC` | |
| `admin/fg-subtle` | `#58637B` | `#8A95B0` | ≥ 4.5:1, usable for metadata |
| `admin/border` | `#E2E7EF` | `#22305A` | Decorative separators |
| `admin/border-strong` | `#CBD3E1` | `#33437A` | |
| `admin/border-input` | `#848FA6` | `#5B6B9A` | Input boundaries (≥ 3:1) |
| `admin/accent` | `#0E1733` | `#E6ECF8` | **Primary action = navy** (light), near-white (dark) |
| `admin/accent-hover` | `#1F2C57` | `#FFFFFF` | |
| `admin/accent-fg` | `#FFFFFF` | `#0E1733` | |
| `admin/accent-text` | `#2457C5` | `#8FB4FF` | Links, "View →" |
| `admin/accent-subtle` | `#2457C5` 8% | `#8FB4FF` 14% | Active filter chip |
| `admin/accent-soft` | `#D9E5F6` | `#24366B` | Selected nav item, selected segment |
| `admin/focus` | `#2457C5` 90% | `#8FB4FF` 80% | Focus ring colour |
| `admin/success` / `success-tint` | `#166534` / `#15803D` 12% | `#4ADE80` / 14% | |
| `admin/warning` / `warning-tint` | `#92400E` / `#B45309` 12% | `#FBBF24` / 14% | |
| `admin/danger` / `danger-tint` | `#B91C1C` / `#DC2626` 10% | `#F87171` / 14% | |
| `admin/info` / `info-tint` | `#1D4ED8` / `#2563EB` 10% | `#60A5FA` / 14% | |
| `admin/danger-solid` | `#B91C1C` | `#DC2626` | Destructive button fill |
| `admin/on-solid` | `#FFFFFF` | `#FFFFFF` | Label on solid fills |
| `admin/scrim` | `#0E1733` 32% | `#000000` 60% | Modal / drawer scrim |
| `admin/glass-subtle` | `#FFFFFF` | `#0F1838` | Opaque despite the name |
| `admin/glass-modal` | white 96% | `#111B3F` 97% | Frosted floating layers |
| `admin/glass-border` | `#E2E7EF` | `#22305A` | |
| `admin/camera` | `#0B0B0C` | `#050506` | Scanner camera well |
| `admin/shadow` / `shadow-strong` | `#0E1733` 10% / 16% | black 40% / 55% | Shadow colours |
| `admin/neu-dark` | `#0E1733` 8% | black 40% | Inset shadow colour |
| `admin/chart-1…5` | `#0E1733`, `#4A6FB5`, `#A9C0E8`, `#1A9FC0`, `#13968A` | `#C4D8FF`, `#7FA6EE`, `#3A5A9E`, `#3EC6E0`, `#2DC2B2` | Order fixed |
| `admin/chart-slate` | `#46526E` | `#6E7FAD` | Bar base series |
| `admin/chart-grid` | `#E2E7EF` | `#22305A` | Horizontal grid only |
| `admin/chart-area` | `#1A9FC0` 10% | `#3EC6E0` 14% | Line area fill |
| `admin/heat-0…5` | `#EEF2F8`, `#D3DEF2`, `#A9C0E8`, `#6F93D6`, `#3A62B5`, `#0E1733` | `#141F45`, `#1E3270`, `#2D4FA0`, `#4A78D0`, `#7FA6EE`, `#C4D8FF` | Peak-hours heatmap |
| `admin/glass-highlight`, `admin/glow`, `admin/neu-light`, `admin/ambient-1`, `admin/ambient-2` | 0% alpha | 0% alpha | **Retired** by the Minimal Navy restyle (all transparent). Do not port [FQ-07]. |

Contrast pairs measured in Figma (board 288:38141 §7): every listed text pair passes 4.5:1 and every UI pair 3:1 in both modes; e.g. `fg` on `surface` 17.66 / 15.49, `fg-subtle` on `bg-subtle` 4.98 / 6.09, `accent-text` on `bg` 5.98 / 9.40, `border-input` on `surface` 3.25 / 3.32, `chart-4` on `surface` 3.10 / 8.57.

Note: the board text says `chart-area` is `#4A6FB5` 10% / `#7FA6EE` 14%; the variable is `#1A9FC0` 10% / `#3EC6E0` 14% (cyan). The **variable** wins; the board text is stale [FQ-08].

## 5. Website (collection "Website", mode Light)

Matches `src/styles/tokens.css` §3.1 exactly: `web/bg #FFFFFF`, `bg-subtle #F6F6F4`, `bg-inverse #0B0B0C`, `fg #0B0B0C`, `fg-muted #5E5E62`, `fg-subtle #A1A1A6`, `fg-inverse #F5F5F2`, `border #E6E6E2`, `border-strong #D4D4CF`, `border-inverse #2A2A2E`, `accent #C8F230`, `accent-text #4A6600`, `accent-subtle #F2FCD0`, status `danger #DC2626`, `success #15803D`, `warning #B45309`, `info #2563EB` with `*-subtle` tints `#FDECEC`, `#E8F5EC`, `#FBF1E6`, `#EAF0FD`. (Code uses the darker F1 text steps for status text in light scopes; keep them.) The website is out of scope for this sync except the shared error pages.

## 6. Typography tokens (text styles)

### 6.1 Member App and Trainer Portal: **Plus Jakarta Sans**
| Style | Weight | Size | Line height | Tracking |
|---|---|---|---|---|
| `Member/app-hero` | SemiBold 600 | 34 | 105% | −2% |
| `Member/app-title`, `Member/glass-title` | **Light 300** | 30 | 115% | −1% |
| `Member/app-section` | SemiBold 600 | 20 | 130% | 0 |
| `Member/app-heading`, `Member/glass-card-title` | SemiBold 600 | 17 | 130% | 0 |
| `Member/app-row-title` | Medium 500 | 16 | 130% | 0 |
| `Member/app-body` | Regular 400 | 14 | 140% | 0 |
| `Member/app-body-strong` | Medium 500 | 14 | 140% | 0 |
| `Member/app-label` | Medium 500 | 14 | 130% | 0 |
| `Member/glass-label` | Regular 400 | 14 | 135% | 0 |
| `Member/app-body-sm` | Regular 400 | 13 | 140% | 0 |
| `Member/glass-label-small` | Regular 400 | 13 | 135% | 0 |
| `Member/app-eyebrow`, `Member/glass-overline` | Regular 400 | 13 | 130% | +8% (uppercase in use) |
| `Member/app-mono` | Medium 500 | 13 | 140% | +4% (codes, e.g. `MH-00042`; same family, not a mono font) |
| `Member/app-caption`, `Member/glass-caption` | Regular 400 | 12 | 130% | +4% |
| `Member/glass-tile` / `glass-tile-selected` | Regular 400 / SemiBold 600 | 12 | 130% | 0 |
| `Member/app-unit` | Regular 400 | 12 | 100% | +4% |
| `Member/app-stat-xl`, `Member/glass-metric-xl` | SemiBold 600 | 44 | 100% / 105% | −2% |
| `Member/app-stat-lg`, `Member/glass-metric` | SemiBold 600 | 36 | 100% / 105% | −2% |
| `Member/app-stat-md` | SemiBold 600 | 24 | 110% | −1% |

The `glass-*` styles duplicate `app-*` styles with near-identical values; implement one token per row above, not two [FQ-09]. Screen titles mix weights ("Your **schedule**": Light 300 + SemiBold 600 in one line).

### 6.2 Admin Dashboard: **Geist / Geist Mono**
| Style | Font | Size | LH | Tracking | Use |
|---|---|---|---|---|---|
| `Admin/admin-display` | Geist SemiBold | 32 | 115% | −1 px | Page title, KPI hero numbers |
| `Admin/admin-stat` | Geist SemiBold | 28 | 115% | −0.5 px | KPI values |
| `Admin/admin-title` | Geist SemiBold | 24 | 120% | −0.5 px | Modal / drawer titles |
| `Admin/admin-status` | Geist SemiBold | 22 | 125% | −0.3 px | Scanner status line |
| `Admin/admin-heading` | Geist SemiBold | 18 | 130% | −0.2 px | Card titles |
| `Admin/admin-body` | Geist Regular | 14 | 150% | 0 | Body, table cells |
| `Admin/admin-body-strong` | Geist Medium | 14 | 150% | 0 | Buttons (M), strong cells, tabs |
| `Admin/admin-caption` | Geist Regular | 12 | 140% | 0 | Helper text |
| `Admin/admin-label` | Geist Medium | 12 | 130% | +0.2 px | Labels, badges, buttons (S), table headers |
| `Admin/admin-mono` | Geist Mono Medium | 13 | 140% | 0 | Codes (`MH-00042`, `S-7Q2K`) |

Labels are sentence case; uppercase only for table headers and sidebar group labels.

### 6.3 Website: Geist
`Website/code-xl` 220, `code-md` 120 (error codes), `display-lg` 64, `display-md` 40, `h2` 32, `h3` 20, `h4` 17, `body-lg` 20, `body` 17, `body-sm` 15, `label` 14, `eyebrow` 12 (+8%), `caption` 13. All SemiBold for display/headings, Regular body, Medium label/eyebrow.

## 7. Effects (effect styles)

### 7.1 Member / Trainer
| Style | Recipe | Use |
|---|---|---|
| `Member/Glass small` | background blur 24 | Chips, icon buttons, list rows, small cards |
| `Member/Glass selected` | blur 24 + inner shadow 0,1 white 50% | Selected glass element |
| `Member/Glass` | blur 40 + drop 0,24 r48 black 35% + inner 0,1 white 35% | Cards, toasts, bottom bar |
| `Member/Glass strong` | blur 48 + drop 0,24 r48 black 35% + inner 0,1 white 40% | Streak capsule, hero cards |
| `Member/Elevation` | drop 0,24 r48 black 35% | Lift without blur |
| `Member/Glow` | drop 0,0 r20 white 30% | One element per screen at most |
| `Member/Live glow` | drop 0,0 r8 `#3DFF6E` 70% | "In the gym now" dot |

(A Figma background-blur radius is not guaranteed to render the same as the same number in CSS `blur()`. Calibrate against the Figma screenshot in the browser and record the CSS values when implemented [FQ-10].)

### 7.2 Admin ("compact shadows": 1 px contact + one wide, low-opacity shadow; navy 10% light, black 40% dark)
| Style | Recipe | Level |
|---|---|---|
| `Admin/Hairline` | 0,1 r1 navy 10% | 0 · inputs, lists, skeletons |
| `Admin/Card` | 0,1 r2 navy 10% + 0,8 r24 s−8 navy 10% | 1 · cards, KPI, tables (always with a 1 px border) |
| `Admin/Control` | 0,1 r2 navy 10% | 1 · icon buttons, toggles |
| `Admin/Button` | 0,1 r2 navy 10% | Primary/secondary buttons |
| `Admin/Button hover` | 0,2 r4 navy 16% | Button hover |
| `Admin/Inset` | inner 0,1 r2 navy 10% | Search field, date range, toggle off track |
| `Admin/Navigation` | 0,1 r2 navy 10% + 0,6 r20 s−8 navy 10% | 2 · sidebar, top bar |
| `Admin/Dropdown` | blur 6 + 0,6 r16 s−4 navy 16% | 3 · menus, notifications panel |
| `Admin/Overlay` | blur 8 + 0,12 r24 s−8 navy 16% | 4 · modals, drawers, sheets, toasts |
| `Admin/Focus ring` | 0,0 spread 3 `#2457C5` 90% | Focus |

Shadow colours switch with `admin/shadow`, `admin/shadow-strong` in dark mode (black 40% / 55%).

## 8. Layout dimensions and breakpoints

| Token | Value | Source |
|---|---|---|
| Phone design frame (Member, Trainer) | 393 × 852 | All member/trainer frames |
| Phone design frame (Admin, shared errors) | 390 × 844 (sheets) / 390 wide pages | Admin phone frames |
| Tablet frames | Admin 768 × 1024; Trainer 1194 × 834 and 834 × 1194; Scanner 1194 × 834 | |
| Desktop frame | 1440 × 900 (Admin, Trainer desktop, shared errors 1440 × 996) | |
| Member / Trainer gutter | 16 (content width 361) | Home, components |
| Member status bar / home indicator | 54 / 34 | Base components |
| Member bottom dock (Home) | 269 × 64 pill, glass 13%, padding 8, gap 14 | `Member/Bottom bar` |
| Member drawer | panel 361 wide, inset 16, radius 32, white 35%; dock 213 × 64 under it; scrim `#060B22` 62% | App Drawer, open |
| Member bottom sheet | full width, top radius 28 (`radius/sheet`), white 35% glass | Overlay · Log set |
| Trainer tab bar | 361 × 64 pill, inset 16 from the sides, 5 tabs | `Trainer/Tab bar` |
| Trainer tablet/desktop rail | 82 × 368, inset 16/24, radius 32 | Tablet and desktop frames |
| Trainer desktop columns | rail + day column 680 + requests column 592 (1440); 520 + 534 (1194) | 365:540, 365:139 |
| Trainer sheet | full width, `trainer/sheet` 96%, scrim `#060B22` 62% | Sheets |
| Admin sidebar | 264 expanded / 72 rail, **floating**: inset 12, radius 20, padding 20/16 | `Admin/Sidebar` |
| Admin top bar | 64 desktop (radius 12, padding 0/20), 60 phone | `Admin/Top bar` |
| Admin content | 1128 wide at 1440 (x 300 → 1428), vertical gap 24 between regions | Overview |
| Admin drawer | 440 wide, inset 12, radius 20, full height − 24 | Drawer · Record payment |
| Admin modal | 560 wide, radius 20; confirmation dialog 440 | Overlay · Renew membership |
| Admin rows | table header 40, table row 56 (board text says 52 [FQ-11]), list rows ≥ 56, touch ≥ 44 on phone | Components |
| Admin card padding | KPI 18/20; board: cards 24 (16 phone), 16 between cards, 24 between sections | Components + board §5 |

Breakpoints stay Tailwind's defaults ([SPACING-AND-LAYOUT](SPACING-AND-LAYOUT.md)); Figma frame widths are design targets, not breakpoints. Admin behaviour by width (board §8): **≥ 1280** 264 px grouped sidebar + 12-column content; **768–1279** 72 px icon rail, 2-column KPI grid, fewer table columns, 440 px drawers inside the viewport; **< 768** top bar with off-canvas menu, lists instead of tables, full-width primary action, KPI tiles without icons, drawers become bottom sheets (max height viewport − 48).

## 9. Motion tokens from Figma (Member board "Motion" 68:4642)

| Animation | Default | Reduced motion |
|---|---|---|
| Streak capsule expand | smart-animate width/content 320 ms ease-out | cross-fade 150 ms |
| Secure QR refresh (every 20 s) | ring sweeps; new code cross-fades 200 ms | text countdown, instant swap |
| Check-in confirmed | check draws 400 ms, card rises 12 px, light haptic | static check |
| Membership card flip | Y-axis 480 ms ease-in-out | cross-fade 150 ms |
| Milestone unlocked | badge 0.8 → 1, one halo pulse, sparks 600 ms | fade in 200 ms |
| Chart draw-in | bars grow 240 ms, 30 ms stagger; line draws 500 ms | final state |
| App drawer | sheet slides up 280 ms ease-out, scrim fades | fade 150 ms |
| Toast | slides down 200 ms, auto-dismiss 4 s | fade; stays until dismissed with a screen reader on |

Rules: nothing loops except the QR countdown; no full-screen confetti; motion never carries meaning alone. The durations 320, 400, 480 and 280 ms are new to [MOTION-TOKENS](../07-motion/MOTION-TOKENS.md); map them to the nearest existing token or add tokens when the screen is built.
