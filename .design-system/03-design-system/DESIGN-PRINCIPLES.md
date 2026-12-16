# Design Principles

Seven principles, each with a test you can apply to a screen.

## 1. Content first, chrome last
Photos, numbers and the member's own data carry the design. Decoration is earned.
**Test:** remove one decorative element (gradient, glow, border, icon). If nothing is lost, keep it removed.

## 2. One hero per view
Every screen has one primary thing: the headline, the QR, the scanner result, the month's revenue. Everything else is visibly secondary in size, weight and colour.
**Test:** squint. The first thing you see should be the screen's purpose.

## 3. Truth over theatre
Numbers are real ([C-27]); states are honest (loading, empty, error); claims are verifiable. No fake counts, testimonials or "AI insights".
**Test:** for every number on screen, name the query that produces it.

## 4. Fast, then beautiful
The desk scanner and the set logger are tools used dozens of times an hour. They must be instant and forgiving before they are pretty. Feedback on pointer-down; no input lockout during transitions (Apple design skill).
**Test:** can a receptionist process 4 members per minute? Can a member log a set in under 3 seconds one-handed?

## 5. Motion explains
Animation communicates cause, hierarchy or continuity, never decoration. Entrances and exits share a path; interruptible springs for gestures; reduced-motion respected. See [ANIMATION-PRINCIPLES](../07-motion/ANIMATION-PRINCIPLES.md).
**Test:** describe what the animation tells the user. If you can't, cut it.

## 6. Accessible is the baseline
WCAG 2.2 AA, keyboard-complete, screen-reader-complete, status never colour-alone, glass degrades to solid under `prefers-reduced-transparency`.
**Test:** complete the journey with keyboard only, then with VoiceOver/TalkBack.

## 7. Consistent, not uniform
Three dialects of one system ([VISUAL-DIRECTION](../02-brand/VISUAL-DIRECTION.md)). The same token roles, spacing, radius scale and motion everywhere, with different materials per experience.
**Test:** a component lifted from admin into the app should only need its surface scope changed, not its code.

---

## Apple-inspired, not Apple-copied
From Emil Kowalski's `apple-design` skill we adopt the *principles*: interruptible motion, physical springs (damping ratio + response), velocity handoff on gestures, pointer-down feedback (`scale(0.97)` over 100 ms ease-out), translucent materials that never stack, edge blur instead of hairline dividers under sticky headers, size-specific tracking, and reduced-motion/transparency/contrast variants. We do **not** copy SF Symbols, iOS control shapes pixel-for-pixel, Apple's wording or Apple's product imagery.

## Family.co-inspired editorial craft
Generous whitespace, few but large type sizes, confident left alignment, short line lengths, careful pairing of a big statement with a small supporting sentence, and illustrations or photos that each do one job.

---

## Anti-generic UI review (run before any screen is "done")

Adapted from the brief's checklist and Benji Taylor's Stageshow `verify.md`:

| Check | Fail example |
|---|---|
| Layout repetition | Three identical icon cards in a row on every section |
| Spacing consistency | 20 px here, 24 px there for the same relationship |
| Typography | More than 4 type sizes on one admin card; body text < 14 px |
| Gradients | More than one gradient per viewport; gradient text |
| Rounded cards | Wrapping prose, lists or single values in cards for no reason |
| Icons | Mixed icon sets or stroke widths; filled + outline mixed in one group |
| Image cropping | Faces or equipment cut at awkward edges; inconsistent aspect ratios in a row |
| Motion | Everything fades up on scroll; bouncy springs on non-gesture UI; animation > 400 ms on UI controls |
| Alignment | Text baselines misaligned across adjacent cards; icon optical centre off |
| Framing | Empty corners, void under short lists, content hidden by the bottom nav |
| Placeholder honesty | Lorem ipsum, fake logos, fake stats |
| AI tells | Sparkle icons, purple glows, "✨ Insights", emoji in UI chrome |

Record the review in the commit message body or session report (no PRs under C-82): which checks passed and what was not checked (Ponytail: "say what was skipped").
