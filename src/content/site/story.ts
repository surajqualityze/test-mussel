// Website copy for home sections 10, 12b, 15 and the footer (PUBLIC-WEBSITE §3, owner-approved order
// 2026-12-04). Training formats are typical-gym placeholders until the owner confirms which the
// gym offers [C-03]; contact details and social accounts are not supplied yet (Q-01) and render
// as labelled placeholders, never invented values.

import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;

export type TrainingFormat = {
  name: string;
  line: string;
  forWho: string;
  href: string;
  image: ImageKey;
};

export const fitHeading = {
  eyebrow: "Training that fits you",
  title: "However you train,",
  titleMuted: "there's a way in.",
  body: "Lift on your own, work one-to-one with a coach, train with a group or start from zero. Pick a way in, then change it whenever you like.",
  /** Unconfirmed claims shown as a placeholder note; set to null once the owner confirms (Q-17). */
  unconfirmed:
    "The training formats listed (strength training, personal coaching, group training, beginner start) are examples until the gym confirms which it offers.",
} as const;

/** §10: numbered editorial list; the large photo follows the active row on desktop. */
export const trainingFormats: readonly TrainingFormat[] = [
  {
    name: "Strength training",
    line: "Squat, press and pull with a plan that adds weight week by week.",
    forWho: "For lifters at any level",
    href: "/programs/strength",
    image: "fitStrength",
  },
  {
    name: "Personal coaching",
    line: "One-to-one sessions built around your goal, your schedule and your body.",
    forWho: "For faster, guided progress",
    href: "/trainers",
    image: "fitCoaching",
  },
  {
    name: "Group training",
    line: "Coached sessions where the room keeps the pace and the energy up.",
    forWho: "For people who like company",
    href: "/programs",
    image: "fitGroup",
  },
  {
    name: "Beginner start",
    line: "Learn the main lifts and machines step by step, with no pressure to keep up.",
    forWho: "For your first months",
    href: "/programs/beginners",
    image: "fitBeginners",
  },
];

export const community = {
  eyebrow: "Community",
  title: "More than a gym.",
  titleMuted: "A room that wants you to make the lift.",
  body: "Men and women train side by side here, beginners next to competitors. People spot each other, cheer the last rep and learn each other's names.",
  values: [
    { title: "Everyone starts somewhere", line: "Nobody here was born knowing how to deadlift." },
    { title: "Strong looks different on everyone", line: "Your goal sets the plan, not someone else's." },
    { title: "Someone has your back", line: "Ask for a spot. You'll get one, and a cheer." },
  ],
  unconfirmed: "This describes the atmosphere the gym is aiming for and is awaiting the gym's review.",
  images: { lead: "communityLead", top: "communityHighFive", bottom: "communitySupport" } satisfies Record<string, ImageKey>,
} as const;

export type FirstDayStep = { title: string; line: string; image: ImageKey };

export const firstDay = {
  eyebrow: "Your first day",
  title: "Your first day starts here.",
  steps: [
    {
      title: "Explore",
      line: "Book a free trial day and walk the floor. See every zone and try the equipment at your own pace.",
      image: "firstDayExplore",
    },
    {
      title: "Meet the team",
      line: "A coach asks about your goals and anything to work around, then shows you how the space works.",
      image: "firstDayTeam",
    },
    {
      title: "Start training",
      line: "Train your first session with a plan made for where you are today, not where you think you should be.",
      image: "firstDayStart",
    },
  ] as FirstDayStep[],
  unconfirmed:
    "The first-visit steps and the free-trial offer, including “Your first session is on us”, are awaiting the gym's confirmation.",
  cta: {
    title: "Your first session is on us.",
    body: "Book a free trial day and train with us before you decide.",
    secondary: { label: "Ask a question", href: "/contact" },
  },
};

export type FooterLink = { label: string; href: string };

export const footer = {
  statement: "Strength for everyone who shows up.",
  positioning: "A premium strength gym for men and women, from first session to personal best.",
  columns: [
    {
      title: "Explore",
      links: [
        { label: "Facilities", href: "/facilities" },
        { label: "Programs", href: "/programs" },
        { label: "Trainers", href: "/trainers" },
        { label: "Blog", href: "/blog" },
        { label: "About", href: "/about" },
        { label: "Contact", href: "/contact" },
      ],
    },
    {
      title: "Programs",
      links: [
        { label: "Strength training", href: "/programs/strength" },
        { label: "Personal coaching", href: "/trainers" },
        { label: "Group training", href: "/programs" },
        { label: "Beginner start", href: "/programs/beginners" },
      ],
    },
    {
      title: "Membership",
      links: [
        { label: "Plans", href: "/plans" },
        { label: "Free trial day", href: "/free-trial" },
        { label: "Member login", href: "/login" },
      ],
    },
  ] as { title: string; links: FooterLink[] }[],
  /** Not supplied yet (Q-01). Each renders as a labelled placeholder, never a guessed value. */
  contact: [
    { label: "Address", value: null },
    { label: "Phone and WhatsApp", value: null },
    { label: "Email", value: null },
    { label: "Hours", value: null },
  ] as { label: string; value: string | null }[],
  /** Social accounts: names only until the owner supplies the real profile URLs. */
  socials: [
    { label: "Instagram", href: null },
    { label: "YouTube", href: null },
    { label: "Facebook", href: null },
  ] as { label: string; href: string | null }[],
  legal: [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
  ] as FooterLink[],
};
