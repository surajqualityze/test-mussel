// Motion tokens (MOTION-TOKENS.md). Components import these; no inline magic numbers.

/** Durations in seconds (Motion and GSAP both take seconds). */
export const duration = {
  instant: 0.1,
  fast: 0.15,
  base: 0.2,
  moderate: 0.3,
  slow: 0.5,
  editorial: 0.8,
  cinematic: 1.2,
} as const;

export const ease = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
  in: [0.55, 0, 1, 0.45],
  standard: [0.25, 0.1, 0.25, 1],
} as const;

/** GSAP ease names for the same curves. */
export const gsapEase = {
  editorial: "expo.out",
  out: "power4.out",
  linear: "none",
} as const;

export const spring = {
  snappy: { type: "spring", bounce: 0, duration: 0.25 },
  default: { type: "spring", bounce: 0, duration: 0.4 },
  sheet: { type: "spring", bounce: 0, duration: 0.35 },
  momentum: { type: "spring", bounce: 0.2, duration: 0.45 },
} as const;

/** Stagger in seconds. */
export const stagger = {
  tight: 0.04,
  cards: 0.06,
  lines: 0.09,
  words: 0.025,
} as const;

export const distance = {
  enterYUi: 8,
  enterYSection: 24,
  hoverLift: -4,
  parallaxMaxPercent: 8,
} as const;
