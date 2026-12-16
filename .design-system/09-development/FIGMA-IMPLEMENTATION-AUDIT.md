# Figma ↔ Implementation Compatibility Audit (2026-12-16)

Compares the Figma design system ([DESIGN-TOKENS](../03-design-system/DESIGN-TOKENS.md), [COMPONENT-LIBRARY](../03-design-system/COMPONENT-LIBRARY.md)) with the code at commit `8ed1dcb`. **Documentation only: no code, style or component was changed.** Each gap becomes work inside the milestone that builds the affected screen; nothing here is a standalone task.

Files inspected: `src/styles/tokens.css`, `src/styles/shadcn-aliases.css`, `src/styles/app-surfaces.css`, `src/styles/site.css` (website only), `src/app/globals.css`, `src/app/layout.tsx` (fonts), `src/components/ui/*`, member shell (`src/app/(member)/app/_components/*`), admin shell (`src/app/(admin)/admin/_components/*`), `src/lib/motion/*`. There is **no `tailwind.config.*`**: Tailwind v4 is configured in `globals.css` (`@theme`).

## 1. Summary

| Area | Website | Member | Trainer | Admin |
|---|---|---|---|---|
| Colour tokens | ✅ match | ❌ different system (teal/cyan vs white glass) | ❌ no surface yet | ❌ different system (neutral/lime vs navy) |
| Font | ✅ Geist | ❌ Geist loaded; Figma uses Plus Jakarta Sans | ❌ same as Member | ✅ Geist / Geist Mono |
| Type scale | ✅ close | ❌ sizes and weights differ | ❌ | ⚠️ names and sizes differ |
| Radius scale | ✅ | ⚠️ values exist (14, 20, 24, 32), sheet 28 missing | ⚠️ | ⚠️ 10 and 12 exist; usage differs |
| Shadows / glass | ✅ | ❌ blur and opacities differ | ❌ | ❌ shadows differ; glass policy differs |
| Navigation shell | ✅ | ✅ Figma dock + menu built (C-85, §10) | ❌ not built | ⚠️ sidebar groups/labels differ, sidebar not floating |
| Motion | ✅ | ⚠️ new durations (280, 320, 400, 480 ms) | — | ✅ |

The token **architecture** (primitives → semantic → `[data-surface]` scopes, Tailwind `@theme inline`, shadcn alias file, no raw colours) already fits Figma: Figma's collections map one-to-one onto surface scopes. The work is to change **values** per surface and add a `trainer` scope, not to restructure.

## 2. Tokens that already match Figma

- Website: every `web/*` variable equals `[data-surface="site"]` (status text uses the darker F1 steps, which is intentional).
- Admin light status text: `admin/success #166534`, `warning #92400E`, `danger #B91C1C`, `info #1D4ED8` = code `--green-800`, `--amber-800`, `--red-700`, `--blue-700`. Admin dark status = code 400 steps.
- Radius values `--radius-md` 14, `--radius-lg` 20, `--radius-xl` 24, `--radius-2xl` 32, `--radius-sm` 10, `--radius-xs` 6, `--radius-full`.
- Spacing: Tailwind's 4 px scale = Figma `space/*`.
- Fonts for Admin and Website: Geist + Geist Mono via `geist` / `next/font`.
- Reduced-motion and reduced-transparency fallbacks in `@utility glass` match the Figma motion board's intent.

## 3. Tokens that need updating (when the owning milestone starts)

### 3.1 Member surface (`[data-surface="member"]`)
| Semantic | Code now | Figma |
|---|---|---|
| `--bg` | `--teal-1000 #050B0C` | `#060B22` + photo + lower scrim (30% → 70% navy) |
| `--surface` / `--surface-raised` | solid `#0D1A1C` / `#10252A` | white 13% / 16% glass |
| `--surface-glass` | `rgba(16,37,42,.62)` | white 20% (`member/glass`), strong 25% |
| `--fg` / `--fg-muted` / `--fg-subtle` | `#E6F2F1` / `#8FA3A5` / `#5F7577` | white / 82% / 60% |
| `--border` / `--border-strong` | white 6% / 16% | white 22% / 28% |
| `--accent` / `--accent-fg` | cyan `#4FD8D0` / `#04201F` | white / `#0A0A0A` |
| `--accent-subtle` | cyan 12% | white 16% |
| `--ring` | `--cyan-300` | not drawn in Figma; use white (≥ 3:1 on glass) [Proposed] |
| `--status-success-fg` | `#4ADE80` | `#3DFF6E` (live only) |
| `--surface-hero`, `--accent-gradient`, `--canvas-glow` | teal gradients | `member/hero-start/end` white 18% → 8%; no teal |
| new | — | `--streak #FF8A3D`, `--success-tint`, `--warning-tint`, `--danger-tint`, `--warning-on-tint`, `--danger-on-tint`, `--scrim`, `--photo-mask`, `--glow`, `--highlight` |
| charts | 6-colour categorical dark palette | white for met, white 20% track, dashed partial (no categorical series) |

Primitives `--teal-*`, `--cyan-*` become unused once Member moves; delete them then (not before: current screens use them).

### 3.2 Trainer surface (new)
No `[data-surface="trainer"]` exists. Add it when the Trainer Portal milestone starts: inherit the member mapping, add `--trainer-*` tokens and the ambient background (DESIGN-TOKENS §3).

### 3.3 Admin surface (`[data-surface="admin"]`, light and dark)
| Semantic | Code now (light / dark) | Figma (light / dark) |
|---|---|---|
| `--bg` | `#F6F6F4` / `#0B0B0C` | `#EEF2F8` / `#060B22` |
| `--bg-subtle` | `#EFEFEC` / `#050506` | `#E4EAF3` / `#0B1330` |
| `--surface` / `--surface-raised` | `#FFF` / `#141416`, `#1A1A1D` | `#FFF` / `#0F1838`, `#141F45` |
| `--fg` / `--fg-muted` / `--fg-subtle` | `#0B0B0C`, `#6B6B70`, `#A1A1A6` / `#F2F2EF`, `#A1A1A6`, `#6B6B70` | `#0E1733`, `#4A5570`, `#58637B` / `#EEF2FA`, `#A9B3CC`, `#8A95B0` |
| `--border` / `--border-strong` | `#E6E6E2`, `#D4D4CF` / white 8%, 16% | `#E2E7EF`, `#CBD3E1` / `#22305A`, `#33437A` |
| `--accent` / `--accent-fg` | lime `#C8F230` / `#0B0B0C` | navy `#0E1733` / white (dark: `#E6ECF8` / navy) |
| `--accent-text` / `--accent-subtle` | `#3D5300`, lime tint | `#2457C5`, blue 8% (dark `#8FB4FF`, 14%) |
| `--ring` | `#0B0B0C` / lime | `admin/focus` `#2457C5` 90% / `#8FB4FF` 80%, 3 px spread |
| new | — | `--accent-soft`, `--border-input`, `--danger-solid`, `--on-solid`, `--chart-slate`, `--chart-area`, `--heat-0…5`, `--camera`, `--glass-modal`, `--scrim` |
| charts | lime/indigo/teal/orange… categorical | navy, blue, light blue, cyan, teal + slate base series |
| shadows | `--shadow-light-*`, neumorphic `--shadow-neu` | Admin effect styles (Hairline, Card, Control, Button, Navigation, Dropdown, Overlay, Inset, Focus ring); **no neumorphism** |

`--lime-*` stays: the website uses it. The lime brand dot on member/admin depends on FQ-01.

### 3.4 Typography
- **Member and Trainer need Plus Jakarta Sans** (weights 300, 400, 500, 600). Load it with `next/font/google` scoped to the member and trainer route groups so the website and admin don't download it (C-63 bundle discipline; fonts don't count toward the 160 KB JS budget but do affect LCP). Geist Mono's slashed-zero issue (C-62) disappears: Figma uses Plus Jakarta Sans for codes too.
- Member scale in `globals.css` (`--text-app-*`) differs on every row: hero 34/700/1.02 → 34/600/1.05; title 28/600 → 30/**300**; heading 20 → 17 (and `app-section` 20); body 16 → **14** (but inputs stay ≥ 16 px for iOS zoom); stat-xl 56/500 → 44/600; add `app-label`, `app-body-strong`, `app-row-title`, `app-eyebrow`, `app-mono`.
- Admin scale names: code `--text-adm-*` (page-title 28, section 18, body 14, body-sm 13, caption 12, kpi 32, kpi-hero 48, mono 13) vs Figma `admin-*` (display 32, title 24, heading 18, status 22, body 14, body-strong 14/500, caption 12, label 12/500, stat 28, mono 13). Keep the `adm-` prefix in code and map Figma names to it (`admin-display` → `text-adm-display`) [Proposed], so existing classes rename once.

## 4. Duplicate or conflicting tokens

| Conflict | Resolution |
|---|---|
| Code `--accent` means brand action; shadcn `--accent` means hover tint | Already contained in `shadcn-aliases.css` (`--sc-accent`). Keep. |
| Figma `member/accent` (white) and `member/fg` (white) resolve to the same colour | Fine: different jobs (fill vs text). Keep both names. |
| Figma `glass-*` text styles duplicate `app-*` | Implement one set [FQ-09]. |
| Figma `member/blue-600` (white 50%) | Do not port [FQ-05]. |
| Five admin variables at 0% alpha | Do not port [FQ-07]. |
| `admin/glass-subtle` is opaque white | Port as `--surface` alias, not as glass. |
| COLOR-TOKENS §3.2–3.4 and GLASSMORPHISM §2 describe the old values | Kept as "implemented, pre-Figma" history with a superseded banner; DESIGN-TOKENS is the target. |

## 5. Components

| Component (code) | Status vs Figma | Future refinement |
|---|---|---|
| `ui/button` | Pill shape and press scale match Member. | Member: white primary + trailing 44 px circle variant, glass secondary, 56 px height. Admin: radius 10, 40/28 heights, navy primary, solid destructive, Figma hover shadows. |
| `ui/input` | Radius 10 (`rounded-sm`), 40/48 heights. | Member: 54 high, radius 14, glass. Admin: 40, radius 10, `border-input`. |
| `ui/badge` | Radius 6, height 24. | Admin: pill, 22 high, tone tints. Member: black status pill with dot. |
| `ui/card` | `rounded-xl` (24). | Admin cards r20 + border + Card shadow; Member glass cards r20–32. |
| `ui/tabs` | Pill-style shadcn tabs. | Admin Tab = underline indicator; Admin Segment = pill on `accent-soft`. |
| `ui/switch` | Pill. | Member 52 × 32 glass; Admin 44 × 24. |
| `ui/skeleton`, `ui/separator`, `ui/label` | Generic. | Admin skeleton shapes (row/card/chart). |
| `MemberShell`, `MemberDock`, `MemberMenu` | Rebuilt 2026-12-16 as the Figma dock + menu (C-85); `MemberBottomNav` and `AppDrawer` deleted. | Done (§10). |
| `MemberHome`, `home/*`, `workout/*` | Same content blocks as Figma Home and workout screens, old visual system. | Restyle with the member tokens; Figma Home adds "At a glance" tiles, This week, Workouts per week, Fitness progress, Attendance and Shortcuts sections. |
| `AdminShell`, `AdminTopBar`, `AdminNavList`, `AdminMobileNav` | Sidebar + top bar structure matches. | Floating sidebar (inset 12, r20), Figma group membership and labels [FQ-14], search field with ⌘K hint, theme toggle, account menu. |
| `ComingSoon` | Placeholder. | Unchanged. |
| Shared `Logo`, `ThemeToggle` | Lime dot wordmark. | Depends on FQ-01. |

## 6. Motion

`--dur-*` and `--ease-*` tokens cover 100–300 ms; MOTION-TOKENS also defines `slow` 500. The Figma motion board adds 280 (drawer), 320 (streak), 400 (check-in check), 480 (card flip) and 600 ms (milestone sparks). Map them when each screen is built (e.g. drawer → `moderate` 300 is within tolerance) and add tokens only where the difference is visible.

## 7. Recommended order for the token work

1. Member and Trainer font (Plus Jakarta Sans, scoped) + member type scale.
2. Member surface values + effects (one change; all member screens restyle together).
3. Trainer surface scope (when the Trainer Portal starts).
4. Admin surface values + effects + shell (one change; light and dark together).

Each step changes `tokens.css`/`globals.css` and every screen of that surface at once, so each is its own reviewed milestone step with screenshots before and after.

## 8. Not checked / risks

- No visual diff was run between the running app and Figma; the comparison is token- and component-level.
- Photography: the member design needs photos that do not exist under C-03 (FQ-02). Building the member restyle before that answer risks a second restyle.
- Changing the member navigation (FQ-04) touches approved, committed F4 work.

## 9. Demo sign-in screens (C-84, 2026-12-16)

Implemented from Figma: member `/login` (22:408, error 22:444), trainer `/trainer/login` (311:38226, error 311:38270, not-a-trainer 311:38321), admin `/admin/login` (200:7724). New scoped tokens, only on these screens for now: `[data-surface="glass"]` (Member/Trainer White glass, DESIGN-TOKENS §3–4) and `[data-surface="staff"]` (Admin navy, light and dark, DESIGN-TOKENS §4), the `text-glass-*` and `text-adm-*` type scales and `shadow-glass(-strong)`. The member shell and admin shell keep their current tokens until their own restyle steps (§7). Photos are the Figma images (nodes 77:4902, 311:38227), registered as placeholders with no recorded licence (FQ-02).

Measured at 393×852 against the frames: member card top 337 px (Figma 339), card height 485 (≈483), heading 30/300, labels 14/500, inputs 54 px, button 52 px; trainer brand row y 74 (74), panel top ≈349 (347).

Deviations (business or accessibility rules win, C-83):

- Trainer field label "Email", not "Username or email": the auth contract is email only.
- Inputs render at 16 px on touch devices (TYPOGRAPHY: no iOS zoom); Figma draws 14.
- The device status bar and home indicator are not drawn.
- A "Demo data" badge sits in each header row (AC-FDS-03); not in Figma.
- Admin: input border `#848FA6` (3:1 contrast) instead of border-strong; brand-panel subtitle `#A9B3CC` instead of `#58637B` (fails contrast on navy); demo chips use the component padding (≥31 px targets) instead of the frame's squeezed 43 px row; box title "Demo: …" instead of "Prototype: …".
- Persona names Suraj and Bharat are single names, as the owner gave them.
- Tablet and desktop layouts for member and trainer sign-in, and phone/tablet for admin, are adaptations: Figma has no such frames. Member and trainer: full-screen photo with a centred 420 px card from 768 px; admin: navy panel on top below 1024 px, side by side from 1024 px.

Not checked: Figma Present-mode interactions; dark-mode admin against a Figma dark frame (none exists for 200:7724).

## 10. Member shell, navigation and Home (C-85, 2026-12-16)

**Frames inspected** (design context, screenshots or metadata through the Figma connector): component set 20:1161 (its description and the launcher's prototype reaction), open menu 20:597; Home 23:519 sections 142:5645 top row, 142:5653 greeting, 142:5660 today card, 142:5675 at a glance, 142:5704 this week, 142:5753 workouts per week, 142:5804 fitness progress, 142:5845 attendance, 142:5864 shortcuts, 142:5643 scrim, 142:5642 athlete photo; no-plan Home 23:1109 (screenshot only).
**Not inspected:** Home states 28:2233 loading, 28:2509 error and offline, 28:2664 membership expired, 28:2932 resume in progress; 16:62 States; 23:789 Home · Drawer open; 128:4476 start a workout; 66:4298 streak expanded. The loading and error states follow the existing block pattern, not those frames.

**Navigation decision:** the Figma dock and menu (C-85), not the 5-tab bar; evidence in DECISIONS-LOG C-85.

**Tokens added** to `[data-surface="glass"]` (values from the inspected nodes): `--glass-float` 20 %, `--glass-prominent` 35 %, `--glass-selected` 26 %, `--border-selected` 50 %, `--fg-overline` 65 %, `--track` 20 %, `--upcoming` 25 %, `--live` #3dff6e, `--streak` #ff8a3d and its 18 % tint, `--overlay` navy 62 %, `--scrim` navy 70 %, and the selected-tile and live-dot shadows. Text styles `glass-section` 20/26 SemiBold, `glass-stat` 24/26.4, `glass-row` 16/21 Medium, `glass-overline` 13 with 8 % tracking. Blur follows the glass rule (CSS blur = Figma radius ÷ 2).

**Photo:** `public/images/member/home-athlete.webp` (864 × 1536, 45 KB) converted from the image fill of 142:5642; registered in `src/content/placeholders.json` with its licence not recorded (FQ-02, C-03: confirm before launch).

**Compared in the browser** at 393 × 852 against 23:519 and 20:597: section order, copy, sizes and glass match; the menu's tile grid, rows and dock replica match. Also checked by eye at 768 × 1024 and 1440 × 900.

**Deviations:**
- D-F5-1: workout figures (ring, week marks, minutes, last workout, bars, fitness tiles) come from completed workouts; the demo seed has none, so they show 0 and the empty states. Figma shows sample numbers. No belts, milestones, unread dots or exercise names were invented.
- D-F5-2: a Sign out row at the end of the menu (not in Figma).
- D-F5-3: menu panel 20 % white instead of 35 %; at 35 % the white tile labels measured about 3.3:1 over the navy overlay. The axis labels of the weekly chart use `fg-muted` instead of `fg-subtle` for the same reason.
- D-F5-4: tablet and desktop layouts are adaptations (Figma has 393 px frames only): from 768 px the greeting sits bottom-left and the cards stack in a 22 rem (26 rem from 1024 px) right column; from 1024 px the photo covers the right 62 % with a fade; the lower sections run in two columns inside a 70 rem container. The dock stays centred at every size.
- The device status bar and home indicator are not drawn; the "Demo data" badge sits under the content (AC-FDS-03).
- An unknown `/app/<section>` shows the not-found page; with Cache Components the response may already be 200 (Next.js streams the page).

**Not checked:** Figma Present-mode interactions (the menu's smart-animate timing is approximated with a 350 ms fade and rise); the photo's art direction against a Figma tablet or desktop frame (none exists); contrast over the photo itself (axe cannot measure text over images).
