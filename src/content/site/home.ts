// Website copy and settings for the home hero (PUBLIC-WEBSITE §3, content model §5 [C-38]).
// Gym facts (locality, hours) come from settings in Phase 1B. Until the owner supplies them
// (OPEN-QUESTIONS Q-01) they are null, and the UI says so honestly instead of inventing values.

export type NavLink = { label: string; href: string };

/** Header links (PUBLIC-WEBSITE §3 row 1). Routes per PUBLIC-WEBSITE §2. */
export const siteNav: readonly NavLink[] = [
  { label: "Plans", href: "/plans" },
  { label: "Facilities", href: "/facilities" },
  { label: "Programs", href: "/programs" },
  { label: "Trainers", href: "/trainers" },
  { label: "Blog", href: "/blog" },
];

export const siteCtas = {
  freeTrial: { label: "Try for free", href: "/free-trial" },
  login: { label: "Log in", href: "/login" },
  seeTheSpace: { label: "See the space", href: "#facilities" },
} as const;

/** Gym settings. `null` means "not supplied yet": never replace with a made-up value [C-03]. */
export const gymSettings: {
  locality: string | null;
  hoursSummary: string | null;
  /** Home §6 stats. Each one is hidden until the owner supplies it. */
  floorAreaM2: number | null;
  trainingZones: number | null;
  hoursPerWeek: number | null;
  yearsOpen: number | null;
} = {
  locality: null,
  hoursSummary: null,
  floorAreaM2: null,
  trainingZones: null,
  hoursPerWeek: null,
  yearsOpen: null,
};

export const heroCopy = {
  /** Spec example headline (PUBLIC-WEBSITE §3 row 3); final copy is the owner's call. */
  lines: ["Show up.", "Lift heavy.", "Leave stronger."],
  /** Placeholder until locality and hours exist: "A premium strength gym in {locality}. Open {hours}." */
  supporting: "A premium strength gym for people who show up, from first session to personal best.",
} as const;

/**
 * Rotating tips for the dark glass card (PUBLIC-WEBSITE §3 row 5b). General training advice,
 * not claims about the gym. To be copy-reviewed by a trainer before launch.
 */
export const trainingTips: readonly string[] = [
  "Add weight when the last rep still looks like the first one.",
  "Sleep is part of training. Seven to nine hours lets muscle rebuild.",
  "Warm up with the lift itself: two lighter sets before your working weight.",
  "Write your sets down. Progress you can see is progress you keep.",
];

/**
 * Routes linked from the shell that are not built yet (plans, contact, free trial: F3.5c;
 * /login: F4).
 * Links to them skip prefetching so previews don't log 404s; they still 404 when clicked.
 * Remove each entry when its page lands.
 */
const unbuiltRoutes = [
  "/plans",
  "/contact",
  "/free-trial",
  "/login",
];

/** `prefetch` value for a site link: off for routes (and their sub-pages) that do not exist yet. */
export function prefetchFor(href: string): false | undefined {
  return unbuiltRoutes.some((r) => href === r || href.startsWith(`${r}/`)) ? false : undefined;
}
