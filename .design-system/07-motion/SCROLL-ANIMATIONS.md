# Scroll Animations (website choreography)

Page-by-page choreography for the public website. Tokens: [MOTION-TOKENS](MOTION-TOKENS.md); implementation rules: [GSAP-GUIDELINES](GSAP-GUIDELINES.md).

## Home

| # | Section | Choreography | Timing |
|---|---|---|---|
| 1 | Nav | Fades in with the hero (opacity only, 400 ms). Transparent→glass state change at 80 px scroll is a CSS class toggle (background-color/opacity transition 200 ms), not a scroll-scrubbed blur. | Load |
| 2–3 | Hero | Photo scales `1.06 → 1` over 1.2 s ease-out (one-time settle). Headline lines rise from masks with blur-to-sharp, 90 ms stagger, starting at 150 ms. Supporting copy fades up 200 ms after the last line. | ≤ 1.2 s total |
| 4 | CTAs | Fade up with supporting copy; no separate stagger. | |
| 5 | Floating cards | Rise 24 px + fade, 60 ms stagger, after the copy; tip card auto-advance starts 4 s later (5 s per tip; paused on hover/focus/reduced motion/offscreen). | |
| — | Hero on scroll | Image inner wrapper parallax to 8%; the frame stays fixed in flow. Desktop only. | Scrub |
| 6 | Stats | Numbers count up over 1.2 s (ease-out) once at 70% viewport; labels static. | Once |
| 7 | Intro + facility cards | Chip and statement: line reveal. Image cards: clip reveal from bottom with 120 ms offset between tall and short card; captions fade after the clip completes. | Once |
| 8 | Zones (black) | Background transitions white→black by the section boundary itself (no colour tween). Desktop: pin, horizontal track `x` scrubbed across zones (≤ 150% vh). Each zone title fades in as it reaches centre. Mobile: snap carousel, no pin. | Scrub |
| 9 | Bento | Tiles fade up 16 px with `stagger-tight` (max 6 staggered); the lime `.MH` glyph scales `0.9 → 1` with opacity as the photo tile enters. | Once |
| 10 | Programs | Title line reveal. Rows: a hairline divider draws (`scaleX 0 → 1`, transform-origin left) then text fades. Desktop hover: cursor-follow image (Motion; not GSAP). | Once |
| 11 | Trainer intro | Photo clip reveal; copy line reveal. | Once |
| 12 | Plans | Cards fade up with 60 ms stagger; no hover tilt. | Once |
| 13 | Testimonials | (When enabled) quote word reveal for the featured quote only. | Scrub |
| 14 | Blog | Cards fade up together (no stagger beyond 3). | Once |
| 15 | Final CTA | Outlined marquee moves continuously (linear, 60 s loop, direction reverses with scroll direction at most ±20% speed change); headline line reveal. | Continuous |
| 16 | Footer | Static. | — |

## Inner pages
- Page hero: title line reveal + image clip reveal.
- Content sections: heading line reveals only; body text never animates.
- Blog article: **no** scroll animations in the article body (reading comfort). Reading progress bar (`scaleX` scrubbed, 2 px lime on dark nav / ink on light nav).

## Performance guards
- Total GSAP + ScrollTrigger + SplitText JS ≈ 50–60 KB gzipped; loaded after the LCP element renders (dynamic import in a client island).
- No more than ~12 active ScrollTriggers per page; pins ≤ 1.
- All animated images have fixed aspect ratios (no layout shift; no `refresh` storms).
- Test on a mid-range Android at 4× CPU throttle: no frame > 32 ms during scroll in Performance traces.

## Acceptance criteria
- [ ] AC-SCR-01: With reduced motion on, nothing moves except opacity fades ≤ 150 ms; pin, parallax and marquee are disabled.
- [ ] AC-SCR-02: Navigating away from Home and back creates no duplicate ScrollTriggers (check `ScrollTrigger.getAll().length`).
- [ ] AC-SCR-03: Hero LCP is not delayed by animation (LCP element visible in the first paint).
- [ ] AC-SCR-04: CLS from animations = 0.
