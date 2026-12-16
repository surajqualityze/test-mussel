# Spacing and Layout

> **Figma sync (2026-12-16, C-81):** the 4 px scale and breakpoints below match Figma. Figma-specific layout values (member 393 frame and 16 gutters, member dock and drawer, trainer tab bar and rail, admin floating sidebar 264/72 inset 12 r20, top bar 64, content 1128, drawer 440, modal 560, table rows) are in [DESIGN-TOKENS §1 and §8](DESIGN-TOKENS.md) and supersede the *Shell dimensions* rows for the member bottom nav / FAB and the admin sidebar/top bar/slide-over where they differ.

## Spacing scale (4 px base)

| Token | px | Token | px |
|---|---|---|---|
| `space-0.5` | 2 | `space-8` | 32 |
| `space-1` | 4 | `space-10` | 40 |
| `space-1.5` | 6 | `space-12` | 48 |
| `space-2` | 8 | `space-16` | 64 |
| `space-3` | 12 | `space-20` | 80 |
| `space-4` | 16 | `space-24` | 96 |
| `space-5` | 20 | `space-32` | 128 |
| `space-6` | 24 | `space-40` | 160 |

These match Tailwind's default spacing (0.25 rem steps), so `p-4` = 16 px. No arbitrary values (`p-[13px]`) except optical corrections documented in a comment.

### Rhythm rules
- **Inside a component:** 4–12 px between tightly related items (label↔value 4, stacked text lines 6, icon↔text 8, controls in a group 8–12).
- **Between components in a card:** 16–24.
- **Card padding:** admin 20 (dense 16), member app 16–20, website 24–32.
- **Between sections:** website `clamp(80px, 10vw, 160px)`; app 24; admin 24 between cards, 32 between page regions.
- **One gutter per layout.** Grid gap equals container side padding on mobile (16 px) so edges align (Stageshow framing rule).

## Breakpoints

| Name | Min width | Typical device |
|---|---|---|
| (base) | 0 | Phones 360–430 |
| `sm` | 640 | Large phones landscape |
| `md` | 768 | Tablets portrait (reception tablet) |
| `lg` | 1024 | Tablets landscape, small laptops |
| `xl` | 1280 | Laptops |
| `2xl` | 1536 | Desktops |

Tailwind defaults; no custom breakpoints. Container queries (`@container`) are used for components that live in variable-width slots (KPI tiles, cards in a bento).

## Containers

| Token | Width | Use |
|---|---|---|
| `container-site` | `min(100% - 2·gutter, 1360px)`; gutter `clamp(16px, 4vw, 40px)` | Website sections |
| `container-site-wide` | `min(100% - 2·12px, 1680px)` | Hero frame (inset rounded image, ref 1) |
| `container-prose` | 68ch | Blog article body |
| `container-app` | `min(100%, 480px)` centred | Member app (phone width even on desktop; desktop shows the app centred with ambient backdrop) |
| `container-admin` | fluid; content max 1600 px | Admin main area |

## Grids

### Website
- 12-column grid, gap `clamp(16px, 2vw, 24px)`.
- Signature splits: **5/7** (ref 1 second section: copy 5, image cards 7), **7/5**, **4/4/4** (cards), **bento** 4-col × auto rows with tiles spanning 1–2 columns and rows.
- Mobile: single column; image-card pairs become a horizontal scroll-snap row with a peek (85% card width).

### Member app
- Single column, side padding 16 px; 2-up tiles for small stats (gap 12).
- Horizontal scroll rows (`scroll-snap-type: x mandatory`) for categories and achievements, with an 8 px peek of the next item.

### Admin
- Shell: sidebar + top bar + main.
- Main: 12-col grid, gap 24 (16 at `md`). KPI row: `repeat(auto-fit, minmax(220px, 1fr))`.
- Tables full width of their card; filters in one row above.

## Shell dimensions

| Element | Size |
|---|---|
| Website nav height | 72 px (desktop), 64 px (mobile); sticky, transparent over hero then solid (glass) after 80 px scroll |
| Admin sidebar | 264 px expanded, 72 px collapsed (icon rail), off-canvas below `lg` |
| Admin top bar | 64 px, sticky, glass |
| Admin slide-over panel | 440 px (`md`+), full-screen sheet below `md` |
| Member bottom nav | 64 px tall pill, 12 px from sides, bottom offset `max(12px, env(safe-area-inset-bottom))` |
| Member FAB (scan/QR) | 56 px circle, beside or overlapping the nav (ref 5) |
| Member top bar | 56 px + `env(safe-area-inset-top)` |
| Member content bottom padding | nav height + offset + 24 px, so the last item clears the nav |

## Safe areas (member app, PWA)

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- Top and bottom padding use `env(safe-area-inset-*)`. Horizontal insets also applied in landscape.
- Use `100dvh` (not `100vh`) for full-height layouts.

## Touch targets

- Minimum **44 × 44 px** for all interactive elements in the member app and the scanner (WCAG 2.5.8 requires 24; we exceed it).
- Admin desktop minimum 32 px visual with 40 px hit area (pad with pseudo-element).
- Spacing ≥ 8 px between adjacent targets.
