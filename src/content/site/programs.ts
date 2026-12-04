// Website copy for /programs and /programs/[slug] (PUBLIC-WEBSITE §2: strength, fat loss,
// beginners, functional; each with who it's for, a sample week and linked exercises).
//
// PLACEHOLDER CONTENT [C-03, C-43]: the gym has not confirmed which programs it runs (Q-17c).
// Sample weeks are general training guidance to be reviewed by a coach. Exercise names come from
// the starter library (EXERCISE-STARTER-CATALOG); public exercise pages are Phase 2, so they are
// listed, not linked.

import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;
export type Level = "Beginner" | "Intermediate" | "Advanced";

export type ProgramDay = { day: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun"; focus: string | null; detail?: string };

export type Program = {
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  forWho: readonly string[];
  /** Seven days, Monday first; `focus: null` is a rest or easy day. */
  week: readonly ProgramDay[];
  exercises: readonly { name: string; level: Level }[];
  image: ImageKey;
};

const rest = (day: ProgramDay["day"]): ProgramDay => ({ day, focus: null });

export const programs: readonly Program[] = [
  {
    slug: "strength",
    name: "Strength",
    tagline: "Get stronger on the big lifts.",
    summary: "Squat, bench, deadlift and press, built week by week with technique that holds up under load.",
    forWho: [
      "You can do the main lifts and want them to go up.",
      "You like numbers you can track and beat.",
      "You'd rather train three focused days than six rushed ones.",
    ],
    week: [
      { day: "Mon", focus: "Squat and bench", detail: "Heavy sets, then rows" },
      rest("Tue"),
      { day: "Wed", focus: "Deadlift and press", detail: "Then pull-ups and carries" },
      rest("Thu"),
      { day: "Fri", focus: "Squat and bench", detail: "Lighter, more reps" },
      rest("Sat"),
      rest("Sun"),
    ],
    exercises: [
      { name: "Barbell Back Squat", level: "Intermediate" },
      { name: "Barbell Bench Press", level: "Intermediate" },
      { name: "Deadlift (conventional)", level: "Advanced" },
      { name: "Standing Overhead Press", level: "Intermediate" },
      { name: "Barbell Bent-over Row", level: "Intermediate" },
      { name: "Pull-up", level: "Intermediate" },
    ],
    image: "fitStrength",
  },
  {
    slug: "fat-loss",
    name: "Fat loss",
    tagline: "Keep your muscle, build your engine.",
    summary:
      "Strength work to hold on to muscle and conditioning to build fitness. Food, sleep and consistency do the rest, so we keep the training simple enough to stick with.",
    forWho: [
      "You want to lose fat without losing strength.",
      "You enjoy sessions that leave you out of breath.",
      "You want a routine that fits around work and family.",
    ],
    week: [
      { day: "Mon", focus: "Full-body strength", detail: "Squat, press, row" },
      { day: "Tue", focus: "Conditioning", detail: "Intervals on rower and sled" },
      rest("Wed"),
      { day: "Thu", focus: "Full-body strength", detail: "Hinge, push, pull" },
      { day: "Fri", focus: "Conditioning", detail: "Kettlebells and carries" },
      { day: "Sat", focus: null, detail: "Long walk" },
      rest("Sun"),
    ],
    exercises: [
      { name: "Goblet Squat", level: "Beginner" },
      { name: "Romanian Deadlift", level: "Intermediate" },
      { name: "Dumbbell Bench Press", level: "Beginner" },
      { name: "Seated Cable Row", level: "Beginner" },
      { name: "Kettlebell Swing", level: "Intermediate" },
      { name: "Rowing Machine Intervals", level: "Beginner" },
      { name: "Sled Push", level: "Intermediate" },
    ],
    image: "zoneConditioning",
  },
  {
    slug: "beginners",
    name: "Beginners",
    tagline: "Start right, from your first session.",
    summary: "Two simple full-body sessions, alternated, so you learn the basic movements and build the habit before anything else.",
    forWho: [
      "You're new to the gym, or coming back after a long break.",
      "You want to know what to do when you walk in.",
      "You'd like someone to check your technique early.",
    ],
    week: [
      { day: "Mon", focus: "Full body A", detail: "Squat, push, pull, core" },
      rest("Tue"),
      { day: "Wed", focus: "Full body B", detail: "Hinge, press, row, carry" },
      rest("Thu"),
      { day: "Fri", focus: "Full body A", detail: "Same as Monday, a little heavier" },
      rest("Sat"),
      rest("Sun"),
    ],
    exercises: [
      { name: "Goblet Squat", level: "Beginner" },
      { name: "Leg Press", level: "Beginner" },
      { name: "Dumbbell Bench Press", level: "Beginner" },
      { name: "Lat Pulldown", level: "Beginner" },
      { name: "One-arm Dumbbell Row", level: "Beginner" },
      { name: "Plank", level: "Beginner" },
      { name: "Dead Bug", level: "Beginner" },
    ],
    image: "fitBeginners",
  },
  {
    slug: "functional",
    name: "Functional",
    tagline: "Strength that carries over.",
    summary: "Carrying, pushing, swinging and moving well: training for the strength and fitness you use outside the gym.",
    forWho: [
      "You want to feel capable in everyday life and sport.",
      "You prefer varied sessions to the same machines every week.",
      "You like training that mixes strength and fitness.",
    ],
    week: [
      { day: "Mon", focus: "Lower body and carries", detail: "Lunges, swings, farmer's carry" },
      rest("Tue"),
      { day: "Wed", focus: "Upper body and core", detail: "Presses, rows, anti-rotation" },
      rest("Thu"),
      { day: "Fri", focus: "Mixed circuit", detail: "Sled, ropes, clean and press" },
      rest("Sat"),
      rest("Sun"),
    ],
    exercises: [
      { name: "Kettlebell Swing", level: "Intermediate" },
      { name: "Farmer's Carry", level: "Beginner" },
      { name: "Walking Lunge", level: "Beginner" },
      { name: "Dumbbell Clean and Press", level: "Intermediate" },
      { name: "Pallof Press", level: "Beginner" },
      { name: "Battle Rope Waves", level: "Beginner" },
      { name: "Sled Push", level: "Intermediate" },
    ],
    image: "zoneFunctional",
  },
];

export const programBySlug = (slug: string) => programs.find((p) => p.slug === slug);

export const programsPage = {
  eyebrow: "Programs",
  title: "Four ways to train,",
  titleMuted: "one floor to do it on.",
  intro: "Each program is a starting point a coach can adjust to you. Pick the one that sounds most like your goal.",
  unconfirmed:
    "These programs, their sample weeks and exercises are examples until the gym confirms what it offers. Sample weeks are general guidance and will be reviewed by a coach.",
} as const;
