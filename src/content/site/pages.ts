// Website copy for /about, /facilities, /trainers, /privacy and /terms (PUBLIC-WEBSITE §2).
//
// PLACEHOLDER CONTENT [C-03, C-43]: no founder story, history, trainer profiles or legal text
// has been supplied. Pages say so in visible notes instead of inventing any of it.

import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;

export const aboutPage = {
  eyebrow: "About",
  title: "A gym built around",
  titleMuted: "the people who show up.",
  intro: "Mussel Hub is a strength gym for everyone who walks in, whether it's your first session or your hundredth.",
  image: "communityLead" satisfies ImageKey,
  story: {
    title: "Our story",
    placeholder: "The founder's story, and why Mussel Hub exists, will be published here once the gym shares it.",
  },
  /** Gym milestones (year + line). Hidden until the owner supplies real ones. */
  timeline: [] as readonly { year: string; line: string }[],
  space: {
    title: "The space",
    body: "Strength, conditioning and recovery, each with room to work.",
    images: ["spaceStrength", "spaceFreeWeights", "spaceFunctional"] as const satisfies readonly ImageKey[],
    cta: { label: "See the facilities", href: "/facilities" },
  },
  cta: { title: "Come and see it for yourself.", label: "Visit us", href: "/contact" },
  unconfirmed: "The gym's story, history and values are awaiting the gym's review.",
} as const;

export const facilitiesPage = {
  eyebrow: "Facilities",
  title: "Every zone,",
  titleMuted: "set up for one job.",
  intro: "Strength, muscle building, functional training and conditioning, with the equipment each one needs.",
  image: "spaceStrength" satisfies ImageKey,
  galleryTitle: "Around the gym",
  cta: { title: "Train every zone on a free trial day.", label: "Try for free", href: "/free-trial" },
} as const;

export const trainersPage = {
  eyebrow: "Trainers",
  title: "Coaches you'll",
  titleMuted: "train with.",
  intro: "Profiles of the coaching team will appear here. Until then, here's what coaching looks like at Mussel Hub.",
  /** Coming-soon cards (CONTENT-PLACEHOLDERS: silhouette + "Trainer profile coming soon"). */
  comingSoonCards: 3,
  cta: { title: "Meet the team on a free trial day.", label: "Book a free trial", href: "/free-trial" },
  unconfirmed: "Trainer profiles, photos and qualifications appear when the gym publishes them.",
} as const;

export type LegalPage = { eyebrow: string; title: string; intro: string; covers: readonly string[] };

export const privacyPage: LegalPage = {
  eyebrow: "Legal",
  title: "Privacy policy",
  intro: "This policy is being prepared with legal review under India's Digital Personal Data Protection Act, 2023. It will be published before the website launches.",
  covers: [
    "What personal data the gym collects, and why",
    "How health and body-measurement data is handled, with your consent",
    "How long data is kept after a membership ends",
    "Your rights: access, correction and erasure",
    "Who to contact with a question or complaint",
  ],
};

export const termsPage: LegalPage = {
  eyebrow: "Legal",
  title: "Terms of use",
  intro: "The terms for using this website and the gym's member services are being prepared. They will be published before the website launches.",
  covers: [
    "Using the website and member app",
    "Memberships, renewals and freezes",
    "Payments made at the gym",
    "Gym rules and safety",
  ],
};
