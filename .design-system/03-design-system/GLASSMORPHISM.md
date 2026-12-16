# Glassmorphism and Neumorphism

> **Figma sync (2026-12-16, C-81):** glass is now experience-specific. **Member/Trainer:** white glass is the card material itself (13% base, 16% raised, 20% floating, 25% strong; drawer and sheets 35%), with Figma effect styles *Glass small / Glass / Glass strong* (DESIGN-TOKENS §2, §7.1); this replaces the "glass is not a card style" rule for those two experiences. **Admin:** solid surfaces everywhere; a light frost (blur 6–8, 96–97% opaque) only on floating layers (dropdowns, notifications panel, modals, drawers, phone sheets); **no neumorphism** (§6 below is retired for the Figma admin). The tokens in §2 are the implemented, pre-Figma values. The readability, fallback (reduced transparency, increased contrast, no `backdrop-filter`) and max-three-blurred-layers rules still apply to every experience.

Glass is a **material for layers that float over content**. It is not a card style. Neumorphism is a **subtle tactile hint** on a few admin tiles. Both are subordinate to readability.

## 1. Where glass is allowed

| Surface | Experience | Why |
|---|---|---|
| Sticky nav after scroll | Website, admin top bar | Content scrolls under; keeps context |
| Floating info cards over the hero photo (the middle card, ref 1) | Website | Sits on imagery |
| Member bottom nav, app drawer, top bar on scroll | Member app | Floats over content |
| Frosted metric tiles over a blurred photo (ref 8) | Member app hero card only | Over imagery |
| Command palette, slide-over panel | Admin | Overlay context |

**Not allowed:** content cards on solid backgrounds, tables, form fields, dialogs with long text, anything stacked on another glass layer ("never stack light translucent surfaces", Apple design skill).

## 2. Glass tokens

| Token | Value | Use |
|---|---|---|
| `--glass-blur-sm` | `blur(12px) saturate(160%)` | Small chips over photos |
| `--glass-blur-md` | `blur(20px) saturate(180%)` | Nav bars, bottom nav (Apple skill value) |
| `--glass-blur-lg` | `blur(32px) saturate(180%)` | Drawer, command palette |
| `--glass-site-light` | `rgba(255,255,255,0.72)` | Website nav on white sections |
| `--glass-site-dark` | `rgba(11,11,12,0.48)` | Website hero cards / nav over photo |
| `--glass-member` | `rgba(16,37,42,0.62)` | App nav, drawer |
| `--glass-admin-light` | `rgba(255,255,255,0.72)` | Admin top bar, palette |
| `--glass-admin-dark` | `rgba(26,26,29,0.70)` | Same, dark |
| `--glass-border` | light: `rgba(255,255,255,0.6)`; dark: `rgba(255,255,255,0.10)` | 1 px inner border to define the edge |
| `--glass-highlight` | `inset 0 1px 0 rgba(255,255,255,0.12)` (dark) / `0.7` (light) | Top edge light catch |
| `--glass-shadow` | `--shadow-md` | Separation |

## 3. Layer hierarchy (z-index scale)

| Layer | z | Material |
|---|---|---|
| Content | 0 | Solid |
| Sticky headers | 20 | Glass md |
| Bottom nav / FAB | 30 | Glass md |
| Dropdowns, popovers, tooltips | 40 | Solid raised |
| Drawer / slide-over / sheet | 50 | Glass lg (drawer), solid (forms in slide-over body; only the panel chrome is glass) |
| Dialog | 60 | Solid raised |
| Toast | 70 | Solid raised |
| Command palette | 80 | Glass lg |

## 4. Readability rules

- Text on glass must pass **4.5:1 against the worst-case backdrop**. Verify by screenshotting over the brightest and busiest content that can scroll beneath. If it fails, raise opacity (never lower blur below md).
- Over photography, a scrim gradient (`linear-gradient(to top, rgba(0,0,0,.6), transparent 60%)`) sits **under** glass cards.
- Under sticky headers, use an edge blur or gradient mask instead of a 1 px divider (Apple skill).
- Fallback where `backdrop-filter` is unsupported: `@supports not (backdrop-filter: blur(1px))` → opacity 0.94 solid.
- `@media (prefers-reduced-transparency: reduce)` → solid surface (`--surface-raised`), no blur.
- `@media (prefers-contrast: more)` → near-solid background plus a 1 px `--border-strong`.

## 5. Performance

- Blur is expensive: max **three** simultaneously visible blurred layers per viewport.
- Never animate `backdrop-filter` radius continuously on scroll. Toggle a class at a scroll threshold and cross-fade a pre-blurred layer's opacity instead.
- No glass on low-power mode? There is no reliable API; rely on the max-three rule and test on a mid-range Android (e.g., a Snapdragon 6-series device).

## 6. Neumorphism (admin only, sparingly)

- Allowed on: KPI tiles in light mode, segmented-control track, the scanner's large action buttons.
- Recipe: surface 1 step lighter than canvas + `--shadow-neu` (top inner highlight + soft diffuse drop). **Never** the classic dual light/dark extruded shadow that kills contrast.
- Interactive neumorphic elements still have a visible border (`--border`) and focus ring. Pressed state: highlight removed, `scale(0.98)`.
- In dark mode neumorphism reduces to a 1 px top highlight only.
