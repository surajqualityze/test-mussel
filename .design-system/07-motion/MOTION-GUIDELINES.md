# Motion (Framer Motion) Guidelines

Library: `motion` (`import { motion, AnimatePresence, LayoutGroup, MotionConfig, useReducedMotion } from "motion/react"`). Used in all three experiences for component interactions.

## Setup
- Wrap each surface root in `<MotionConfig reducedMotion="user" transition={spring.default}>` so reduced motion is honoured globally and defaults come from tokens.
- Use `LazyMotion` with `domAnimation` features + the `m` component in the website and member app to keep bundles small; load `domMax` only where layout animations/drag are needed (member app nav, drawer, sheets).
- Client components only (`"use client"`); keep them leaf-level so Server Components stay server-rendered.

## Recipes

### Button press
```tsx
<m.button whileTap={{ scale: 0.97 }} transition={{ duration: 0.1, ease: [0.22, 1, 0.36, 1] }} />
```
Applied on pointer-down by `whileTap`. Hover background changes are CSS, gated by `@media (hover: hover)`.

### Dialog / popover / dropdown
Enter: `{ opacity: 0, scale: 0.96 } → { opacity: 1, scale: 1 }` (200 ms ease-out); exit mirrors in 150 ms. `transform-origin` from Radix's `--radix-*-content-transform-origin` variable so it grows from its trigger. Radix handles focus; `AnimatePresence` with `forceMount` for exit animations.

### Bottom nav active pill
`<m.span layoutId="nav-pill" transition={spring.snappy} />` inside the active item. The pill slides between items; icons cross-fade colour via CSS.

### App drawer (member)
- Panel: `x: "-100%" → 0` with `spring.sheet`; drag on `x` with `dragConstraints={{ right: 0 }}`, `dragElastic={0.1}`; on release, if offset < −80 px or velocity < −500 px/s → close with `spring.momentum` passing the release velocity, else snap open.
- Content behind: `scale 1 → 0.96`, `opacity 1 → 0.6`, `filter blur(0) → blur(8px)` animated **together** with the panel (Apple: animate blur and scale together).
- Reduced motion: opacity only.

### Bottom sheets (set editor, QR card, filters)
shadcn Drawer (Vaul) handles the drag physics; we pass tokens. The QR card sheet uses a shared `layoutId` with the FAB icon for continuity (icon morphs into the card header).

### Admin slide-over
`x: 24 → 0`, `opacity 0 → 1`, 250 ms `spring.sheet`; the overlay fades. Exit reverses. List context stays visible (no scrim blur).

### Route transitions
- Member app: tab switches cross-fade 150 ms; drill-down screens `x: 24 → 0` + fade with `spring.default`; back reverses (direction stored in navigation state).
- Admin: no route transitions beyond a 150 ms content fade (speed over flourish).
- Prefer same-document View Transitions (`document.startViewTransition`) where supported and when the Next.js version offers stable support; otherwise `AnimatePresence mode="popLayout"` keyed by pathname segment. Never block navigation on animation completion.

### Lists
- `layout` prop for reordering (template builder, set rows) with `spring.default`.
- Added item: `{ opacity: 0, y: 8 } → { opacity: 1, y: 0 }`, `stagger-tight` for the first render of ≤ 6 items only.
- Removed item: height collapse via `AnimatePresence` + `layout` on siblings (short, 200 ms).

### Scanner result card
Arrives with `{ opacity: 0, y: 12, scale: 0.98 } → 1` in 200 ms; colour band appears instantly (colour is the signal and shouldn't lag). On a new result while one is visible, the card cross-fades (no stacking).

### PR chip
`scale: 0.8 → 1`, `opacity 0 → 1`, a single 400 ms `spring.momentum` (this is the one celebratory bounce), then static.

### Progress rings and bars
Animate `pathLength` / `scaleX` from previous value to new value with `spring.default`; first mount from 0 only once per session.

## Don'ts
- No `animate` on scroll position (use GSAP on the website, nothing in apps).
- No infinite animations except loading spinners (which stop under reduced motion, replaced by static text "Loading…").
- No animation on table rows when paginating or filtering.
- Don't animate layout of large containers (whole pages); animate the moving element.
