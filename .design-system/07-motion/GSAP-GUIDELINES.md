# GSAP Guidelines

Scope: **public website only** (`src/app/(site)`). Packages: `gsap` (core, ScrollTrigger, SplitText) and `@gsap/react` (`useGSAP`). All plugins are free for commercial use.

## Setup
```ts
// src/lib/gsap/client.ts  ("use client")
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
export { gsap, ScrollTrigger, SplitText, useGSAP };
```
- Import from this module only, so registration happens once.
- Load it in client components that are dynamically imported or rendered below the fold, so GSAP isn't in the critical path of the hero's LCP. The hero entrance component imports GSAP but renders static, visible HTML first; animation starts after hydration.

## Component pattern
```tsx
"use client";
export function RevealHeading({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const split = SplitText.create(ref.current!, { type: "lines", mask: "lines", aria: "auto" });
      gsap.from(split.lines, {
        yPercent: 100, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.09,
        scrollTrigger: { trigger: ref.current, start: "top 80%", once: true },
      });
      return () => split.revert();
    });
    return () => mm.revert();
  }, { scope: ref });
  return <h2 ref={ref}>{children}</h2>;
}
```
(Illustrative pattern only. Implementation verifies the API against the installed GSAP version.)

## Rules
| # | Rule |
|---|---|
| G-1 | Always `useGSAP` with a `scope` ref; it auto-reverts tweens and ScrollTriggers on unmount (route changes). |
| G-2 | Always `gsap.matchMedia()` for reduced motion **and** breakpoints (pins/parallax desktop only: `(min-width: 1024px) and (prefers-reduced-motion: no-preference)`). |
| G-3 | `SplitText` instances are reverted on cleanup and re-split on resize (`autoSplit: true` where available) so line breaks stay correct after font load/resizing. Wait for `document.fonts.ready` before splitting. |
| G-4 | Initial hidden states are set by GSAP at runtime (`gsap.set`/`from`), **not** in CSS, so content is visible without JS. To avoid a flash, the component adds a `data-anim="pending"` attribute only after hydration and before the first frame, never in SSR HTML. |
| G-5 | Use `once: true` for reveals (don't replay on scroll up). Scrubbed animations only for word-by-word statements and the zones pin. |
| G-6 | One pinned section per page, `pinSpacing: true`, end ≤ `+=150%`. `anticipatePin: 1`. Pin disabled under 1024 px. |
| G-7 | Parallax: hero image only, `yPercent: 0 → 8`, `scrub: true`, applied to an inner wrapper so `next/image` layout isn't touched. |
| G-8 | Never animate an element Motion also controls. If a card has Motion hover, GSAP animates its parent wrapper instead. |
| G-9 | `ScrollTrigger.refresh()` after images load in pinned sections (or set explicit aspect ratios so refresh isn't needed). |
| G-10 | No `ScrollSmoother` or any scroll-replacing smoothing (no scroll hijacking). |
| G-11 | Use `will-change` only during an active animation (GSAP adds/removes `force3D`); don't leave it set. |
| G-12 | Debug markers only in development (`markers: process.env.NODE_ENV === "development" && DEBUG_GSAP`). |

## Inventory (website)
| Animation | Trigger | Desktop | Mobile | Reduced motion |
|---|---|---|---|---|
| Hero line reveal + blur-to-sharp | Load | ✓ | ✓ (shorter, no blur) | Static |
| Hero image parallax | Scroll scrub | ✓ | ✗ | ✗ |
| Floating cards rise | Load (after headline) | ✓ | ✓ | Static |
| Section heading line reveals | Enter viewport once | ✓ | ✓ | Static |
| Statement word reveal | Scrub | ✓ | ✓ | Static (full opacity) |
| Image clip reveal (`clip-path: inset(100% 0 0 0) → inset(0)`) | Enter once | ✓ | ✓ | Static |
| Training zones horizontal pin | Scroll scrub | ✓ | ✗ (snap carousel) | ✗ (grid) |
| Stats count-up | Enter once | ✓ | ✓ | Final values |
| Marquee band | Continuous, slow (60 s per loop), pauses when off-screen | ✓ | ✓ | Static |
