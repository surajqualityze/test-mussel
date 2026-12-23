// Website copy and settings for the home hero (PUBLIC-WEBSITE §3, content model §5 [C-38]).
// Gym facts (locality, hours) come from settings in Phase 1B. Until the owner supplies them
// (OPEN-QUESTIONS Q-01) they are null, and the UI says so honestly instead of inventing values.

export type NavLink = { label: string; href: string };

/** Header links (Figma Web/Header 191:7165). */
export const siteNav: readonly NavLink[] = [
  { label: "Facilities", href: "/facilities" },
  { label: "Programs", href: "/programs" },
  { label: "Trainers", href: "/trainers" },
  { label: "Blog", href: "/blog" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

/**
 * `/plans` and `/free-trial` have no approved Figma design, so nothing links to them [C-108]: plans
 * open the home page's plans section, and a free trial day is asked for on the contact page.
 */
export const plansHref = "/#plans";
export const freeTrialHref = "/contact?topic=free-trial";

export const siteCtas = {
  freeTrial: { label: "Try for free", href: freeTrialHref },
  /** The same action in the header, menu and footer (Figma wording). */
  trialDay: { label: "Free trial day", href: freeTrialHref },
  login: { label: "Member login", href: "/login" },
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

/** Sign-in and app routes: prefetching them would load the browser demo on public pages (C-57). */
const appRoutes = ["/login", "/forgot-password", "/app"];

/** `prefetch` value for a site link: off for routes outside the website. */
export function prefetchFor(href: string): false | undefined {
  return appRoutes.some((r) => href === r || href.startsWith(`${r}/`) || href.startsWith(`${r}?`)) ? false : undefined;
}
