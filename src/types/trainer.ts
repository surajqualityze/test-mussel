// The fixed choices the Trainer Portal offers (like ./enums). Kept apart from the contract so screens can list
// them without loading zod with the page (C-63).

export const packCategories = ["personal", "strength", "weight", "muscle", "functional", "sports", "mobility", "custom"] as const;
export const bookingStatuses = ["pending", "confirmed", "completed", "no_show", "cancelled_late", "cancelled_early", "cancelled_by_trainer", "declined", "expired"] as const;
export const declineReasons = ["I’m not available", "Outside my hours", "Package issue", "Other"] as const;
export const noteVisibilities = ["private", "staff", "shared"] as const;
export const correctionKinds = ["Forgot to check out", "Forgot to check in", "Wrong time recorded", "Something else"] as const;
export const settingKeys = ["bookings", "reminders", "logs", "recommendations", "packages"] as const;
export const templateFocuses = ["Strength", "Mobility", "Buddy", "Conditioning"] as const;
export const specialisations = ["Personal Training", "Strength Training", "Weight Loss", "Muscle Building", "Functional Training", "Sports Conditioning", "Rehabilitation / Mobility", "Custom Package"] as const;
export const languages = ["English", "Hindi", "Marathi", "Gujarati", "Tamil", "Kannada"] as const;
export const experienceLevels = ["Less than 1 year", "1–2 years", "3–5 years", "6–9 years", "10 years or more"] as const;
