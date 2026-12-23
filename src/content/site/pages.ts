// Website copy for /facilities and /trainers (PUBLIC-WEBSITE §2).
//
// PLACEHOLDER CONTENT [C-03, C-43]: no trainer profiles have been supplied. The page says so
// in a visible note instead of inventing any.

import { freeTrialHref } from "./home";
import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;

export const facilitiesPage = {
  eyebrow: "Facilities",
  title: "Every zone,",
  titleMuted: "set up for one job.",
  intro: "Strength, muscle building, functional training and conditioning, with the equipment each one needs.",
  image: "spaceStrength" satisfies ImageKey,
  galleryTitle: "Around the gym",
  cta: { title: "Train every zone on a free trial day.", label: "Try for free", href: freeTrialHref },
} as const;

export const trainersPage = {
  eyebrow: "Trainers",
  title: "Coaches you'll",
  titleMuted: "train with.",
  intro: "Profiles of the coaching team will appear here. Until then, here's what coaching looks like at MuscleHub.",
  /** Coming-soon cards (CONTENT-PLACEHOLDERS: silhouette + "Trainer profile coming soon"). */
  comingSoonCards: 3,
  cta: { title: "Meet the team on a free trial day.", label: "Book a free trial", href: freeTrialHref },
  unconfirmed: "Trainer profiles, photos and qualifications appear when the gym publishes them.",
} as const;
