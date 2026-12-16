# Visual Direction

> **Figma sync (2026-12-16, C-81):** the approved Figma dialects replace §2 and §3 below. **Member App:** "White glass over cinematic athlete photos" (navy `#060B22`, white glass cards, white accent, green only for live, orange only for streaks, Plus Jakarta Sans). **Trainer Portal:** the same language with navy + blue/warm ambient light instead of photos. **Admin:** "Minimal Navy & Frosted White" (pale blue-grey canvas, solid white cards r20, navy primary, slate/cyan charts, Geist). The website (§1) is unchanged. "Every dialect shares Geist" no longer holds for Member/Trainer. Details: [FIGMA-DESIGN-INVENTORY](../03-design-system/FIGMA-DESIGN-INVENTORY.md). §2 and §3 are kept as history of the earlier direction.

One brand, three dialects. Every dialect shares Geist, the spacing scale, the radius scale, the motion tokens and the icon set. They differ in surface, accent and density.

## 1. Website: "Editorial daylight"

- **Mood:** a premium printed magazine about strength. Mostly white, with selected black sections for rhythm (target ~70/30 white/black by scroll length). Never an all-dark site.
- **Composition:** asymmetric grids (7/5 and 8/4 splits), images that bleed or overlap section edges, generous whitespace (section padding 96–160 px desktop).
- **Imagery:** large, rounded (`--radius-2xl` 32 px for the hero frame, `--radius-xl` 24 px for image cards), dark contrasty gym photos. Images carry the emotion; type carries the message.
- **Accent:** lime appears as **fills** at most two or three times per viewport: primary CTA, one highlight card, the brand dot. Never as body text on white.
- **Type:** huge, tight display headlines (up to 120 px), clean 18 px body, short line lengths (≤ 64ch).
- **Motion:** Apple-style line and word reveals on headlines, image clip reveals, gentle parallax on hero only. See [SCROLL-ANIMATIONS](../07-motion/SCROLL-ANIMATIONS.md).

## 2. Member app: "Night training"

- **Mood:** calm, focused, premium night mode. Dark by design; no light mode in v1 [Proposed] (gym lighting and OLED battery; matches ref 5).
- **Surfaces:** `#050B0C` base, deep teal cards with very soft top-left gradient sheen, 1 px hairline `rgba(255,255,255,0.06)` borders.
- **Accent:** cyan `#4FD8D0` for progress, active nav and primary actions. Lime is **not** used in the app except the brand dot on the logo [C-20].
- **Data:** dot-matrix numerals for hero stats, segmented bars, capsule meters, thin line charts.
- **Navigation:** a floating glass bottom bar plus glass drawer ([GLASSMORPHISM](../03-design-system/GLASSMORPHISM.md)).
- **Imagery:** blurred motion photography behind hero cards (darkened ≥ 55% for text contrast); crisp exercise photos in the library.

## 3. Admin: "Quiet control room"

- **Mood:** calm SaaS, high information density without clutter. Light (default) and dark themes [C-20].
- **Surfaces:** layered neutrals: canvas → card → raised (popover). Borders minimal; separation by tone and soft shadow. Subtle neumorphism only on a few interactive tiles (KPI tiles, segmented controls). Glass only on overlays (command palette, slide-overs, sticky header).
- **Accent:** lime for primary actions, selected states, the "now" indicator, and positive brand moments. Semantic status colours stay separate from lime (success is green `#15803D`, not lime).
- **Data:** tabular numerals, validated chart palettes ([DATA-VISUALIZATION](../03-design-system/DATA-VISUALIZATION.md)), every KPI clickable to its rows.

## Shared shape language

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 6 px | Badges, small tags |
| `--radius-sm` | 10 px | Inputs, small buttons (admin) |
| `--radius-md` | 14 px | Cards (admin dense), menus |
| `--radius-lg` | 20 px | Cards (app), dialogs |
| `--radius-xl` | 24 px | Website cards, app hero cards |
| `--radius-2xl` | 32 px | Website hero frame, app sheet top corners |
| `--radius-full` | 9999 px | Pills, CTAs, nav bar, avatars |

**Rule against "excessive rounded cards":** not everything is a card. Lists are lists (rows with dividers or spacing), tables are tables, prose is prose. A card must group something with its own action or identity.

## Anti-generic checklist (applies everywhere)

Adapted from Benji Taylor's Stageshow verify checklist and the brief:
- No sparkle icons, purple gradients or "AI glow".
- No generic three-icon feature rows with identical cards; vary scale and material (ref 1 bento).
- No invented logos, testimonials, counts or reviews.
- No gradient on more than one element per viewport.
- One gutter per layout; nothing with words cropped; no empty corners or voids under lists.
- Labels and values both real words or both placeholder bars; never mixed.
- Nothing under 12 px on mobile (11 px only for uppercase micro-labels with tracking).
- Every entrance has a matching exit; no element pops in without motion or with motion on every element.
