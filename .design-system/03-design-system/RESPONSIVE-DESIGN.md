# Responsive Design

> **Figma sync (2026-12-16, C-81):** Figma design widths: Member 393 (phone only, no tablet/desktop frames, FQ-03); Trainer 393, tablet 1194 × 834 and 834 × 1194, desktop 1440 (schedule only); Admin 1440, 768, 390 with the behaviour in [DESIGN-TOKENS §8](DESIGN-TOKENS.md) (rail 768–1279, off-canvas menu and lists-not-tables below 768, drawers become bottom sheets). Scanner 1194 × 834. Screen coverage per width: [SCREEN-FIGMA-MAP](../09-development/SCREEN-FIGMA-MAP.md).

Breakpoints and containers are defined in [SPACING-AND-LAYOUT](SPACING-AND-LAYOUT.md). This document defines **behaviour** per experience.

## Strategy

| Experience | Approach | Primary target | Must also work |
|---|---|---|---|
| Website | Mobile-first CSS, fluid type (`clamp`) | 390 px phone (most local search traffic) | 360 → 2560 px |
| Member app | Mobile-only layout, centred at 480 px max on larger screens | 360–430 px phones, PWA standalone | Tablets (centred), landscape (safe areas) |
| Admin | Desktop-first design, implemented mobile-first in CSS | 1280–1600 px laptop; 768–1024 px reception tablet | 390 px phone (owner on the go) |

Use container queries for components placed in variable slots; media queries for page layout.

## Website

| Section | < 768 | 768–1279 | ≥ 1280 |
|---|---|---|---|
| Nav | Logo + menu button; full-screen sheet | Same, or links if they fit at `lg` | Full links + CTAs |
| Hero | Frame inset 8 px, radius 24; headline `display-2xl` min 56 px; CTAs stacked full-width; floating cards become a horizontal snap row **below** the image | Cards overlap the image bottom, 2 visible + scroll | Three cards overlapping the frame bottom (ref 1) |
| Intro + facility cards | Copy, then horizontal snap carousel | 5/7 split, cards side by side | 5/7 split, staggered heights |
| Bento | 2-col, tiles reflow, the photo tile spans 2 | 3-col | 4-col (ref 1) |
| Plans | Vertical stack, recommended first | 2×2 | 4 across |
| Trainers / blog | Snap carousel | 2-col | 3–4-col |
| Footer | Accordion groups | 2-col | 4-col |

Images use `sizes` attributes matching these layouts; art direction (`<picture>` with different crops) for the hero on phones (portrait 4:5 crop) vs desktop (16:9 inside the frame).

## Member app

- Layout is single-column at all sizes. Above 480 px, the app column is centred on a `--bg` canvas with a subtle teal radial glow; the bottom nav stays inside the column.
- Landscape phones: bottom nav remains; content scrolls; QR full-screen view rotates content to stay large.
- Dynamic type: layouts must survive 200% text zoom (no fixed-height text containers; numbers can wrap units below).
- Keyboard open (forms, set logger): `interactive-widget=resizes-content` in the viewport meta, so fixed footers rise above the keyboard; the bottom nav hides while an input is focused.

## Admin

| Element | < 768 (phone) | 768–1023 (tablet) | ≥ 1024 |
|---|---|---|---|
| Sidebar | Off-canvas sheet from a menu button | Collapsed icon rail (72 px), expand on demand | Expanded 264 px (user can collapse) |
| KPI row | 2 per row | 3–4 per row | `auto-fit` 220 px min |
| Tables | Stacked list rows with priority columns | Table with low-priority columns hidden | Full table |
| Slide-over | Full-screen sheet | 440 px panel | 440 px panel |
| Scanner page | Camera top (square), result card below, recent scans in a tab | **Camera left 50%, result right** (primary reception layout, landscape tablet) | Camera + result + live list in three columns |
| Charts | Full width, simplified ticks | 2-up | 2–3-up |
| Forms | Single column | Two columns for short fields | Two columns, max 880 px |

## Input modality

- `@media (hover: hover)` gates hover effects (prevents sticky hover on touch; Emil's `mobile-native` guidance).
- `@media (pointer: coarse)` raises admin control heights to 44 px.
- `-webkit-tap-highlight-color: transparent` with our own pressed states.

## Testing matrix

Viewports: 360×780, 390×844, 768×1024 (portrait + landscape), 1280×800, 1536×864, 1920×1080. Browsers: Chrome Android, Safari iOS (incl. standalone PWA), Chrome/Edge/Safari/Firefox desktop. See [TESTING](../08-engineering/TESTING.md).
