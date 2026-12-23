// Copy for /about, /contact and /safety, verbatim from Figma "Web · 01 Informational" (190:7171).
// Text in [brackets] is a placeholder the gym still has to confirm [C-03].

export type TextBlock = { title: string; body: string };

export const aboutPage = {
  eyebrow: "About",
  title: "Gym software that stays out of the way.",
  intro:
    "MuscleHub is a membership and training platform for a single gym: a member app, a front-desk scanner and an admin dashboard that share one source of truth.",
  parts: [
    { title: "Member app", body: "Your pass, membership, workouts, progress and streaks in one place. Built for the phone in your pocket." },
    { title: "Front desk", body: "A fast QR scanner with clear results, so staff can confirm entry and keep the queue moving." },
    { title: "Admin dashboard", body: "Members, plans, payments, attendance and staff permissions for gym owners and managers." },
  ] satisfies TextBlock[],
  principles: {
    eyebrow: "How we build it",
    title: "Principles we hold ourselves to.",
    items: [
      { title: "Privacy first", body: "Short-lived QR codes and a staff photo check. No facial recognition or other biometrics." },
      { title: "Simple at the desk", body: "Clear outcomes in under a second, with manual check-in when the camera can’t help." },
      { title: "Honest data", body: "Demo content is always labelled. We don’t invent numbers, reviews or history." },
    ] satisfies TextBlock[],
  },
  cta: "Want to see it at your gym?",
} as const;

export const safetyPage = {
  eyebrow: "Safety",
  title: "Train safely.",
  intro:
    "General guidance for training at the gym. It isn’t medical advice. If you have a health condition, injury or are pregnant, talk to a qualified professional before starting a new programme.",
  topics: [
    { title: "Before you train", body: "Warm up, start with weights you can control and build up gradually. Ask a trainer if you’re unsure how to use something." },
    { title: "Using equipment", body: "Check pins, collars and cables before each set. Re-rack weights and wipe down equipment when you finish." },
    { title: "Lifting heavy", body: "Use a spotter or safety bars for heavy pressing and squatting. Never lift heavy alone in a rack without safeties set." },
    { title: "Listen to your body", body: "Stop if you feel sharp pain, dizziness, chest pain or shortness of breath, and tell a member of staff straight away." },
    { title: "Hygiene", body: "Bring a towel, use the sanitiser stations and stay home if you’re unwell." },
    { title: "In an emergency", body: "Tell the front desk or any staff member. [Emergency procedure, first-aid kit and defibrillator locations to be confirmed by the gym.]" },
  ] satisfies TextBlock[],
  note: "Each gym may have extra house rules for its own facility. Ask at the front desk.",
} as const;

export const contactPage = {
  eyebrow: "Contact",
  title: "Get in touch.",
  intro: "Questions about MuscleHub or your gym? Send a message and we’ll reply by email.",
  /** `topic` in the URL picks the subject, so the trial and plan links arrive ready to send. */
  subjects: { membership: "Membership question", "free-trial": "Free trial day", other: "Something else" },
  details: [
    { label: "Email", value: "[Contact Email]" },
    { label: "Phone and WhatsApp", value: "[To be confirmed by the gym]" },
    { label: "Address", value: "[To be confirmed by the gym]" },
    { label: "Hours", value: "[To be confirmed by the gym]" },
  ],
  note: { title: "Membership changes", body: "Freezes, upgrades and cancellations are handled by your gym’s front desk." },
} as const;
