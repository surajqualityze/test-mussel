# Animation Principles

Sources: Emil Kowalski's `apple-design` skill (physics, interruptibility, materials, accessibility), Apple product-page text presentation, and the brief's restraint rules.

## 1. Why we animate
Motion must do one of four jobs. If it does none, it is removed.
1. **Feedback:** confirm an input happened (button press, set completed, scan result).
2. **Continuity:** show where something came from or went (sheet from FAB, slide-over from row, tab indicator sliding).
3. **Hierarchy and pacing:** reveal editorial content in reading order on the website.
4. **State change:** make a status change noticeable (checked in, PR achieved).

## 2. Rules
| # | Rule |
|---|---|
| M-1 | **Interruptible.** UI motion uses springs or transitions that can be reversed mid-flight from the current value; never lock input during an animation. |
| M-2 | **Feedback on pointer-down**, not release: `scale(0.97)` over 100 ms ease-out. |
| M-3 | **Transform and opacity only** (plus `clip-path` for reveals and `filter: blur` for the text entrance, both GPU-friendly at small sizes). Never animate `width/height/top/left/box-shadow` on large elements. |
| M-4 | **Enter and exit along the same path.** A sheet that rises from the bottom returns to the bottom. Popovers scale from their trigger (`transform-origin`). |
| M-5 | **Never animate from zero scale** or from the target value; start at `scale(0.96)` / `opacity: 0`. |
| M-6 | **UI durations stay short:** 100–300 ms; editorial reveals 600–900 ms. Nothing frequent exceeds 300 ms. |
| M-7 | **Default springs have no bounce** (damping 1.0). Bounce (~0.2) only after a gesture released with velocity (drag-to-dismiss, swipe). |
| M-8 | **Don't animate everything.** Lists don't stagger in on every visit; only first meaningful reveal per page section on the website. Repeated actions (logging sets) get micro-feedback only. |
| M-9 | **One owner per element:** an element is animated by GSAP *or* Motion, never both [brief]. |
| M-10 | **Respect preferences:** `prefers-reduced-motion: reduce` → opacity cross-fades ≤ 150 ms, no parallax, no pinning, no marquee movement, no auto-advance, no springs/overshoot. `prefers-reduced-transparency` → solid surfaces. |
| M-11 | **No scroll hijacking.** Native scroll always; at most one pinned section per page (website), pinned distance ≤ 150% of viewport height; no smooth-scroll libraries that replace native scrolling. |
| M-12 | **Performance budget:** 60 fps on a mid-range Android; no long tasks > 50 ms from animation setup; animations paused when off-screen. |

## 3. Responsibility split

| Concern | Library | Examples |
|---|---|---|
| Component interactions | **Motion** | Buttons, toggles, dialogs, drawers, sheets, dropdowns, tooltips, tab indicators, page/route transitions, hover states, layout animations, gestures (drag-to-dismiss) |
| Scroll-driven storytelling | **GSAP + ScrollTrigger** | Hero headline line/word reveal, image clip reveals, the single pinned zones section, parallax (hero only), marquee band, stat count-ups |
| Simple CSS | **CSS transitions** | Colour/background hover, focus ring, underline growth, skeleton shimmer |

GSAP is loaded **only** in the `(site)` route group. The member app and admin use Motion and CSS only.

## 4. Apple-style text presentation
- **Line reveal** for display headings: split into lines (GSAP SplitText, `mask: "lines"`), each line rises from `yPercent: 100` inside its mask with opacity 0 → 1; stagger 80–120 ms; duration 800 ms; ease `expo.out`.
- **Word reveal** for statements (`heading-xl` paragraphs): words fade from `opacity: 0.15` to `1` as the section scrolls through (scrubbed), reading-paced, never faster than the reader can follow.
- **Blur-to-sharp** for the hero only: `filter: blur(8px) → 0` together with the rise; small text never blurs.
- Text is always present in the DOM and readable without JS; split spans are `aria-hidden` and the container keeps the original text for assistive tech.

## 5. Signature moments (the only "showy" motion)
1. Website hero entrance (once per load).
2. Zones pinned scroll (desktop website).
3. Scanner result card arrival (fast, 200 ms, with sound/vibration).
4. PR chip on a set (small, 400 ms).
5. QR card sheet opening from the FAB (shared-element feel via `layoutId`).

Everything else is quiet.
