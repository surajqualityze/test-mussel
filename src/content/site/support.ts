// Copy for /help, /faqs, /report and /feedback from Figma "Web · 02 Support" (190:7172).

export type HelpTopic = {
  title: string;
  body: string;
  /** Where "Browse" goes. Null: the guide has not been written, and the card says so. */
  href: string | null;
};

export const helpPage = {
  eyebrow: "Help Center",
  title: "How can we help?",
  intro: "Guides for members, front-desk staff and gym owners.",
  searchPlaceholder: "Search help articles",
  /** Figma draws no article pages, so each topic opens the page that already answers it. */
  topics: [
    { title: "Getting started", body: "Accepting your invite, signing in and setting up the app.", href: "/faqs#account" },
    { title: "Membership & payments", body: "Plans, renewals, freezes and payment status.", href: "/membership-policy" },
    { title: "QR check-in", body: "Your pass, refreshing codes and checking in at the desk.", href: "/faqs#qr-check-in" },
    { title: "Workouts & progress", body: "Plans, weekly schedule, logging sets and personal records.", href: "/app/help/guides" },
    { title: "Account & security", body: "Passwords, contact details and signing out.", href: "/faqs#forgot-password" },
    { title: "Privacy & data", body: "What we store, and how to request access or deletion.", href: "/privacy" },
    { title: "Front desk & scanner", body: "Scanning passes, manual check-in and scan results.", href: null },
    { title: "Gym admin", body: "Members, plans, payments, staff and permissions.", href: null },
  ] satisfies HelpTopic[],
  more: { title: "Still need help?", body: "Read the FAQs, report a problem or contact us." },
} as const;

/** `a` may hold [label](/path) links. */
export type Faq = { id: string; q: string; a: string };

/**
 * Questions from the frame; answers 2–10 from its "Collapsed answers" design note (205:9471).
 * Answer 1 follows C-86 (the gym gives a temporary password) instead of Figma's emailed invitation.
 */
export const faqs: readonly Faq[] = [
  {
    id: "account",
    q: "How do I get a MuscleHub account?",
    a: "Your gym creates your account and gives you a temporary password. Choose your own password the first time you sign in. There’s no public sign-up.",
  },
  { id: "qr-check-in", q: "How does QR check-in work?", a: "Show your pass at the desk. Staff scan it and compare you with your registered photo." },
  { id: "changing-code", q: "Why does my QR code keep changing?", a: "It refreshes every few seconds so a copy can’t be reused." },
  { id: "screenshot", q: "Can I use a screenshot of my pass?", a: "No. Old codes are refused." },
  {
    id: "freeze-cancel",
    q: "How do I freeze or cancel my membership?",
    a: "Ask your gym’s front desk. See the [Membership Policy](/membership-policy) and the [Cancellation & Refund Policy](/refund-policy).",
  },
  { id: "forgot-password", q: "I forgot my password. What should I do?", a: "Use [“Forgot password”](/forgot-password) on the sign-in screen." },
  { id: "facial-recognition", q: "Does MuscleHub use facial recognition?", a: "No. We don’t use biometrics." },
  { id: "data", q: "Is my personal data safe?", a: "See the [Privacy Policy](/privacy) for what we store and how it is protected." },
  { id: "offline", q: "Does the app work offline?", a: "Your last-loaded pass and history stay visible. Check-in needs a connection at the desk." },
  { id: "contact", q: "How do I contact my gym?", a: "See [Contact Us](/contact)." },
];

export const faqsPage = {
  eyebrow: "FAQs",
  title: "Frequently asked questions",
  intro: "Quick answers to common questions. Your gym’s own policies apply to memberships and refunds.",
} as const;

/** Plain text of an answer, for search. */
const plain = (a: string) => a.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

/** Topics and questions that contain every word of the query. An empty query matches everything. */
export function searchHelp(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  return {
    topics: helpPage.topics.filter((t) => matches(`${t.title} ${t.body}`)),
    questions: words.length ? faqs.filter((f) => matches(`${f.q} ${plain(f.a)}`)) : [],
  };
}

export const reportPage = {
  eyebrow: "Support",
  title: "Report a problem",
  intro: "Tell us what went wrong. The more detail you add, the faster it can be fixed.",
  // The member app's report categories, plus "Security", which this page's own note names.
  categories: ["QR check-in", "Workouts", "Membership", "Account", "Security", "Other"],
  places: ["Member app", "Front desk", "Admin dashboard", "Website"],
} as const;

export const feedbackPage = {
  eyebrow: "Feedback",
  title: "Share your feedback",
  intro: "Ideas, suggestions or something you love. We read every message.",
  categories: ["Member app", "Front desk", "Admin dashboard", "Website", "Other"],
} as const;
