# Motion Tokens

> **Figma sync (2026-12-16, C-81):** the Member motion board in Figma (68:4642) specifies durations not yet tokenised here: drawer 280 ms, streak expand 320 ms, check-in check 400 ms, card flip 480 ms, milestone sparks 600 ms, each with a reduced-motion fallback ([DESIGN-TOKENS §9](../03-design-system/DESIGN-TOKENS.md)). Map to the nearest token below or add tokens when the screen is built.

Defined once in `src/lib/motion/tokens.ts` (TS for Motion/GSAP) and as CSS custom properties (for CSS transitions). Components import tokens; no inline magic numbers.

## Durations
| Token | ms | Use |
|---|---|---|
| `instant` | 100 | Press feedback, checkbox, toggle thumb |
| `fast` | 150 | Hover, tooltip, dropdown, cross-fades, reduced-motion fallback |
| `base` | 200 | Dialog, popover, scanner result, tab switch |
| `moderate` | 300 | Sheet, slide-over, drawer (when not spring) |
| `slow` | 500 | Chart initial draw, count-ups |
| `editorial` | 800 | Website line reveals, image reveals |
| `cinematic` | 1200 | Hero entrance total sequence (max) |

## Easing curves
| Token | Value | Use |
|---|---|---|
| `ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` (quint out) | Default for entrances and UI |
| `ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Moves between two on-screen positions |
| `ease-in` | `cubic-bezier(0.55, 0, 1, 0.45)` | Exits only, short (≤ 150 ms) |
| `ease-standard` | `cubic-bezier(0.25, 0.1, 0.25, 1)` | CSS colour transitions |
| `expo-out` (GSAP `expo.out`) | `cubic-bezier(0.16, 1, 0.3, 1)` | Editorial reveals |
| `linear` | `linear` | Scrubbed scroll animations, marquee, progress |

## Springs (Motion)
Defined with `bounce` + `duration` (Motion's perceptual spring parameters), mapped from Apple's damping/response guidance.

| Token | Config | Apple equivalent | Use |
|---|---|---|---|
| `spring.snappy` | `{ type: "spring", bounce: 0, duration: 0.25 }` | damping 1.0, response ~0.25 | Tab indicator, toggles, segmented thumb |
| `spring.default` | `{ type: "spring", bounce: 0, duration: 0.4 }` | damping 1.0, response 0.4 | Repositioning, layout changes, cards |
| `spring.sheet` | `{ type: "spring", bounce: 0, duration: 0.35 }` | damping ~1.0, response 0.3–0.35 | Drawer, bottom sheet, slide-over |
| `spring.momentum` | `{ type: "spring", bounce: 0.2, duration: 0.45 }` | damping 0.8 | Only after a gesture release with velocity (pass `velocity`) |

## Distances and scales
| Token | Value |
|---|---|
| `press-scale` | 0.97 (buttons), 0.98 (cards/tiles) |
| `enter-scale` | 0.96 → 1 (popovers, dialogs) |
| `enter-y-ui` | 8 px (toasts, dropdowns) |
| `enter-y-section` | 24–40 px (website reveals) |
| `hover-lift` | −4 px (website cards, pointer devices only) |
| `parallax-max` | 8% of element height (hero only) |
| `drawer-backdrop-scale` | 0.96 + blur 8 px on content behind the member drawer |

## Stagger
| Token | ms |
|---|---|
| `stagger-tight` | 40 (list items, max 6 items staggered; the rest appear together) |
| `stagger-lines` | 90 (heading lines) |
| `stagger-words` | 25 (word reveals) |

## Reduced-motion mapping
| Normal | Reduced |
|---|---|
| Any spring/translate/scale | Opacity fade 150 ms |
| Scrubbed word reveal | Text fully visible |
| Parallax, pin, marquee | None (static) |
| Count-up | Final value shown |
| Auto-advancing cards | Manual only |
| Chart draw | Static |

CSS:
```css
:root {
  --dur-instant: 100ms; --dur-fast: 150ms; --dur-base: 200ms; --dur-moderate: 300ms;
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
}
@media (prefers-reduced-motion: reduce) {
  :root { --dur-base: 150ms; --dur-moderate: 150ms; }
}
```
In JS, `useReducedMotion()` (Motion) and `gsap.matchMedia()` select variants.
