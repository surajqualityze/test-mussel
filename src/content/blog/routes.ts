// Blog URL segments, kept free of .mdx and image imports so src/proxy.ts can check them cheaply.

/** Every article file in this folder, by slug. src/content/blog/index.ts checks it matches. */
export const articleSlugs = ["first-four-weeks", "progressive-overload", "recovery-basics"] as const;

/** Fixed category list (SEO §6). An article with any other category fails the build. */
export const blogCategories = [
  { name: "Training", slug: "training", description: "How to train: lifts, sets, reps and how to keep making progress." },
  { name: "Nutrition", slug: "nutrition", description: "Eating to train well and recover, kept simple." },
  { name: "Beginners", slug: "beginners", description: "Where to start if you're new to the gym or coming back after a break." },
  { name: "Recovery", slug: "recovery", description: "Sleep, rest days and the habits that let training work." },
  { name: "Gym Life", slug: "gym-life", description: "What a week at the gym looks like, and how to make it part of yours." },
] as const;

