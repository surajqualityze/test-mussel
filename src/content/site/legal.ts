// Legal pages, verbatim from Figma "Web · 03 Legal & policy" (190:7173).
//
// DRAFT, NOT LEGAL TEXT: placeholder copy for legal review (Q-04). Keep every [bracket] until counsel
// or the gym supplies the real value; never fill one in or reword a clause here.

export type LegalSection = { title: string; text?: readonly string[]; bullets?: readonly string[] };
export type LegalDoc = { title: string; intro: string; sections: readonly LegalSection[] };

export const legalDraftNote =
  "Draft for legal review. This page is placeholder text prepared for the product design. It must be reviewed and approved by qualified legal counsel before publication. Items in [brackets] are placeholders to be confirmed.";
export const legalDates = ["Effective date: [Effective Date]", "Last updated: [Last Updated Date]"] as const;

export const privacy: LegalDoc = {
  title: "Privacy Policy",
  intro: "How [Company Legal Name] collects, uses and protects personal information when you use MuscleHub.",
  sections: [
    {
      title: "1. Who we are",
      text: [
        "MuscleHub is operated by [Company Legal Name], [Registered Address]. Each gym using MuscleHub is responsible for the member data it collects. [Controller and processor roles to be confirmed by counsel.]",
      ],
    },
    {
      title: "2. Information we collect",
      bullets: [
        "Account details: name, email, phone number and profile photo provided by you or your gym.",
        "Membership details: plan, start and end dates, and payment status recorded by the gym.",
        "Attendance: check-in and check-out times recorded when your QR pass is scanned.",
        "Training data you choose to log, such as workouts, sets and personal records.",
        "Technical data needed to keep you signed in and the service secure.",
      ],
    },
    {
      title: "3. How we use information",
      text: [
        "To provide the member app and admin tools, verify entry at the front desk, show your progress, send service messages and keep the platform secure. [Legal bases to be confirmed by counsel.]",
      ],
    },
    {
      title: "4. QR check-in and attendance",
      text: [
        "Your pass shows a short-lived code that refreshes automatically. Staff compare you with your registered photo before confirming entry. We do not use facial recognition or other biometric identification.",
      ],
    },
    {
      title: "5. Sharing",
      text: [
        "We share information with your gym and with service providers that host and operate the platform under contract. We do not sell personal information. [List of processor categories to be confirmed.]",
      ],
    },
    {
      title: "6. Retention",
      text: ["We keep information for as long as your account is active and as required by law or your gym’s policy. [Retention periods to be confirmed.]"],
    },
    {
      title: "7. Security",
      text: ["We use access controls, encryption in transit and audit logs to protect information. No system can be guaranteed completely secure."],
    },
    {
      title: "8. Your rights and choices",
      text: [
        "Depending on where you live, you may be able to access, correct or delete your information, or object to certain uses. Contact us using the details below. [Applicable rights to be confirmed for [Jurisdiction].]",
      ],
    },
    { title: "9. Children", text: ["MuscleHub is not intended for children under [Minimum Age]. [Policy for minors to be confirmed.]"] },
    {
      title: "10. Changes to this policy",
      text: ["We will post updates on this page and change the “Last updated” date. Where required, we will tell you before changes take effect."],
    },
    { title: "11. Contact", text: ["[Company Legal Name] · [Contact Email] · [Registered Address]"] },
  ],
};

export const terms: LegalDoc = {
  title: "Terms & Conditions",
  intro: "The terms that apply when you use the MuscleHub website, member app and admin dashboard.",
  sections: [
    { title: "1. Acceptance of these terms", text: ["By using MuscleHub you agree to these terms. If you do not agree, do not use the service."] },
    {
      title: "2. Accounts",
      text: ["Member accounts are created by invitation from your gym. You are responsible for keeping your password private and for activity on your account."],
    },
    { title: "3. Using the platform", text: ["Use MuscleHub only for its intended purpose. Platform rules are set out in the Acceptable Use Policy."] },
    {
      title: "4. Memberships and payments",
      text: [
        "Your membership is an agreement between you and your gym. Plans, prices, freezes, cancellations and refunds are governed by the gym’s Membership Policy and Cancellation & Refund Policy.",
      ],
    },
    { title: "5. Gym rules", text: ["Each gym sets its own house rules for the facility. Those rules are separate from these platform terms."] },
    {
      title: "6. Intellectual property",
      text: ["MuscleHub, its design and its software belong to [Company Legal Name] or its licensors. Content you log remains yours."],
    },
    {
      title: "7. Health and safety",
      text: ["MuscleHub provides training tools, not medical advice. Consult a qualified professional before starting a new exercise programme."],
    },
    {
      title: "8. Disclaimers and liability",
      text: ["[Disclaimer and limitation-of-liability wording to be drafted by counsel for [Jurisdiction].]"],
    },
    {
      title: "9. Suspension and termination",
      text: ["We or your gym may suspend access if these terms are breached. You may stop using the service at any time."],
    },
    { title: "10. Governing law", text: ["These terms are governed by the laws of [Jurisdiction]. [Dispute-resolution wording to be confirmed.]"] },
    { title: "11. Changes and contact", text: ["We will post updates on this page. Questions: [Contact Email]."] },
  ],
};

export const cookies: LegalDoc = {
  title: "Cookie Policy",
  intro: "How MuscleHub uses cookies and similar browser storage.",
  sections: [
    {
      title: "1. What cookies are",
      text: ["Cookies and browser storage are small pieces of data saved by your browser. They let a site remember things between visits."],
    },
    {
      title: "2. What we use today",
      text: ["Only storage that is strictly necessary for the service to work. [To be verified against the production build before publication.]"],
      bullets: [
        "Sign-in session: keeps you signed in securely.",
        "Preferences: remembers your light or dark theme.",
        "Demo data: the current demo stores sample data in your browser’s local storage. No real personal data is involved.",
      ],
    },
    { title: "3. What we don’t use", text: ["We do not currently use advertising cookies, cross-site tracking or third-party analytics."] },
    {
      title: "4. Possible future cookies",
      text: [
        "If we add analytics or similar tools later, we will update this policy and ask for your consent first where the law requires it. Nothing in this section is active today.",
      ],
    },
    {
      title: "5. Managing cookies",
      text: ["You can clear or block cookies in your browser settings. Blocking strictly necessary storage will stop sign-in from working."],
    },
    { title: "6. Changes and contact", text: ["We will post updates on this page. Questions: [Contact Email]."] },
  ],
};

export const membershipPolicy: LegalDoc = {
  title: "Membership Policy",
  intro: "How memberships work at gyms that use MuscleHub. Your gym’s own terms apply alongside this policy.",
  sections: [
    {
      title: "1. Membership plans",
      text: ["Plans, durations and prices are set by your gym and shown on the Plans page and in the member app. [Plan list to be confirmed by each gym.]"],
    },
    {
      title: "2. Joining",
      text: [
        "Your gym creates your account and sends an invitation. Before your first visit, staff confirm your identity in person and record a profile photo for check-in.",
      ],
    },
    {
      title: "3. Your pass",
      text: [
        "Your QR pass is personal. It refreshes automatically and must not be shared, screenshotted for others or used by anyone else.",
        "Staff compare you with your registered photo when you check in.",
      ],
    },
    {
      title: "4. Freezing a membership",
      text: ["Whether freezes are allowed, how long they last and any fees are set by your gym. [Freeze rules to be confirmed.]"],
    },
    {
      title: "5. Transfers and upgrades",
      text: ["Requests to upgrade, change or transfer a membership are handled by the gym’s front desk. [Transfer rules to be confirmed.]"],
    },
    {
      title: "6. Expiry and renewal",
      text: [
        "When a membership ends, check-in is paused until it is renewed. The app shows your end date and reminds you before it expires. Memberships do not renew automatically unless the gym tells you otherwise.",
      ],
    },
    {
      title: "7. Payments",
      text: ["Payments may be taken at the desk or online where the gym offers it. Offline payments show as pending until the gym verifies them."],
    },
    {
      title: "8. Conduct",
      text: ["Members must follow the gym’s house rules and the Acceptable Use Policy. Gyms may suspend a membership for serious or repeated breaches."],
    },
    { title: "9. Contact", text: ["Membership questions go to your gym’s front desk. Platform questions: [Contact Email]."] },
  ],
};

export const refundPolicy: LegalDoc = {
  title: "Cancellation & Refund Policy",
  intro: "How to cancel a membership and how refund requests are handled. Refunds are decided by your gym under its own terms.",
  sections: [
    { title: "1. Cancelling your membership", text: ["Ask your gym’s front desk to cancel. [Notice period, if any, to be confirmed by the gym.]"] },
    {
      title: "2. Refund eligibility",
      text: [
        "Whether a refund is available depends on your gym’s policy and the law in [Jurisdiction]. This page does not promise a refund. [Eligibility rules to be confirmed by the gym and counsel.]",
      ],
    },
    {
      title: "3. How to request a refund",
      text: ["Contact your gym’s front desk with your name, membership plan and the reason for your request. You may be asked for proof of payment."],
    },
    { title: "4. Processing", text: ["If a refund is approved, it is returned using the original payment method where possible. [Processing time to be confirmed.]"] },
    { title: "5. Offline payments", text: ["Refunds for cash or other offline payments are handled directly by the gym."] },
    { title: "6. Non-refundable items", text: ["[Any non-refundable items, such as joining fees or used sessions, to be listed by the gym.]"] },
    { title: "7. Disputes", text: ["If you disagree with a decision, raise it with the gym first. [Escalation route to be confirmed.]"] },
    { title: "8. Contact", text: ["Your gym’s front desk, or [Contact Email] for questions about the platform."] },
  ],
};

export const acceptableUse: LegalDoc = {
  title: "Acceptable Use Policy",
  intro: "The platform rules for everyone who uses MuscleHub. Gym house rules are set separately by each gym.",
  sections: [
    {
      title: "1. Platform rules",
      text: ["When using MuscleHub, you agree not to:"],
      bullets: [
        "Share your account, password or QR pass with anyone else.",
        "Use another person’s pass or try to check in on their behalf.",
        "Try to copy, replay or tamper with QR codes.",
        "Access data or areas you are not authorised to use.",
        "Interfere with the service, overload it or scrape it.",
        "Post abusive, discriminatory or unlawful content in feedback or reports.",
      ],
    },
    {
      title: "2. Staff and admin accounts",
      text: [
        "Staff must only access member information needed for their role and must follow the gym’s data-handling instructions. Admin actions are recorded in the audit history.",
      ],
    },
    {
      title: "3. Gym house rules",
      text: [
        "Each gym publishes its own rules for the facility, such as equipment use, dress and guest policies. [Link to the gym’s house rules.] Those rules are separate from this platform policy.",
      ],
    },
    {
      title: "4. Reporting a problem",
      text: ["Report misuse, security concerns or abusive content using Report a Problem, or contact [Contact Email]."],
    },
    {
      title: "5. Enforcement",
      text: ["We or your gym may restrict access to an account that breaks these rules. Serious cases may be reported to the relevant authorities."],
    },
    { title: "6. Changes", text: ["We will post updates on this page and change the “Last updated” date."] },
  ],
};
