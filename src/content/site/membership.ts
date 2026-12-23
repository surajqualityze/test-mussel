// Website copy for home §11 (trainer introduction) and §12 (membership plans), PUBLIC-WEBSITE §3.
//
// PLACEHOLDER CONTENT [C-03]: the coaching points await the gym's confirmation (Q-17), and the
// plan catalogue and prices await the owner (Q-02). Plans are a static fixture shaped like the
// future `public_plans()` rows until F2 provides `PlansService` [C-44]; every price is null, so
// each card says "Ask at reception" (CONTENT-PLACEHOLDERS). No plan is highlighted until the
// owner picks one.

import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;

export const coaching = {
  eyebrow: "Trainers",
  title: "Coached, not just supervised.",
  body: "Someone on the floor who knows your name, your numbers and what you're working towards.",
  points: [
    { title: "Technique first", line: "Every new lift is taught before it's loaded." },
    { title: "A plan you can follow", line: "Sessions that build week to week, written down so you can see it." },
    { title: "Check-ins that count", line: "Progress reviewed with you, and the plan adjusted when life changes." },
  ],
  cta: { label: "Meet the trainers", href: "/trainers" },
  image: "coachingIntro" satisfies ImageKey,
  /** Shown as a visible placeholder note until the gym confirms how its coaching works (Q-17). */
  unconfirmed: "How coaching works here (technique sessions, written plans, progress check-ins) is awaiting the gym's confirmation.",
} as const;

/** One plan card. Shape follows the planned `public_plans()` row so F2 can swap the source. */
export type PublicPlan = {
  slug: string;
  name: string;
  durationMonths: number;
  /** Full price in rupees. `null` means not published: the card says "Ask at reception". */
  price: number | null;
  features: readonly string[];
  highlighted: boolean;
  isPlaceholder: boolean;
};

/** Shown once above the cards rather than repeated on each (every plan includes these). */
export const includedInEveryPlan: readonly string[] = [
  "Full gym access in opening hours",
  "Every training zone",
  "A free trial day before you join",
];

export const plans: readonly PublicPlan[] = [
  { slug: "monthly", name: "Monthly", durationMonths: 1, price: null, features: ["Pay month to month"], highlighted: false, isPlaceholder: true },
  { slug: "quarterly", name: "Quarterly", durationMonths: 3, price: null, features: ["One payment for the season"], highlighted: false, isPlaceholder: true },
  { slug: "half-yearly", name: "Half-yearly", durationMonths: 6, price: null, features: ["Time to see real progress"], highlighted: false, isPlaceholder: true },
  { slug: "annual", name: "Annual", durationMonths: 12, price: null, features: ["A full year of training"], highlighted: false, isPlaceholder: true },
];

export const plansHeading = {
  eyebrow: "Membership",
  title: "Pick a length.",
  titleMuted: "Train the same way on every plan.",
  paymentNote: "Payments at the gym: cash, UPI or bank transfer.",
  unconfirmed: "Plan names, lengths, what every plan includes (including the free trial day) and prices are examples until the gym publishes its catalogue.",
} as const;

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** "₹4,000", or "Ask at reception" when the price is not published (PUBLIC-WEBSITE §3 row 12). */
export function formatPlanPrice(price: number | null): string {
  return price === null ? "Ask at reception" : rupees.format(price);
}

/** "₹1,333/month" for plans longer than a month with a published price; otherwise null. */
export function monthlyEquivalent(plan: Pick<PublicPlan, "price" | "durationMonths">): string | null {
  if (plan.price === null || plan.durationMonths <= 1) return null;
  return `${rupees.format(Math.floor(plan.price / plan.durationMonths))}/month`;
}

/** Enquiry link for a plan: the contact form names the plan (`/plans` has no approved design, C-108). */
export const enquireHref = (slug: string) => `/contact?topic=membership&plan=${slug}`;
