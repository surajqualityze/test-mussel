// Website copy for home sections 7–9 (PUBLIC-WEBSITE §3): the space, training zones, amenities.
//
// PLACEHOLDER CONTENT [C-03]: the gym has not confirmed its floor plan, zones, equipment or
// amenities yet. Everything below is a typical-gym stand-in for layout and review only, and the
// page says so in a visible note. Replace from settings (GYM-SETTINGS) before launch.

import type { siteImages } from "./images";

type ImageKey = keyof typeof siteImages;

export const spaceIntro = {
  chip: "The space",
  statement: "Built for people who train seriously,",
  statementMuted: "and for those just starting.",
  body: "Strength, conditioning and recovery, each with room to work. Come in for a free day and train on the floor before you decide.",
  more: { label: "More about the space", href: "/facilities" },
} as const;

export type FacilityArea = { name: string; caption: string; image: ImageKey };

/** §7 carousel: places in the gym. Shapes alternate tall (4:5) and square (1:1). */
export const facilityAreas: readonly FacilityArea[] = [
  { name: "Strength floor", caption: "Racks, platforms and plates in one place.", image: "spaceStrength" },
  { name: "Free weights", caption: "Dumbbells in small steps, so progress is steady.", image: "spaceFreeWeights" },
  { name: "Cardio deck", caption: "Warm up, cool down or go long.", image: "spaceCardio" },
  { name: "Machine floor", caption: "Guided movement for every muscle group.", image: "spaceMachines" },
  { name: "Functional bay", caption: "Cables, boxes and open floor to move.", image: "spaceFunctional" },
];

export type TrainingZone = {
  name: string;
  line: string;
  equipment: readonly string[];
  image: ImageKey;
};

/** §8: how people train here. Photos show men and women in every kind of training (BRAND-IDENTITY). */
export const trainingZones: readonly TrainingZone[] = [
  {
    name: "Strength",
    line: "Squat, bench and deadlift with a coach nearby when you want a second pair of eyes.",
    equipment: ["Power racks", "Barbells and bumper plates", "Lifting platforms"],
    image: "zoneStrength",
  },
  {
    name: "Muscle building",
    line: "Volume work with free weights and benches set at every angle.",
    equipment: ["Dumbbells", "Adjustable benches", "Plate-loaded machines"],
    image: "zoneHypertrophy",
  },
  {
    name: "Functional",
    line: "Power and conditioning that carries over to everything outside the gym.",
    equipment: ["Battle ropes", "Kettlebells", "Sleds and boxes"],
    image: "zoneFunctional",
  },
  {
    name: "Rig and bodyweight",
    line: "Pull-ups, dips and gymnastic strength, scaled to where you are.",
    equipment: ["Pull-up rig", "Rings", "Resistance bands"],
    image: "zoneRig",
  },
  {
    name: "Conditioning",
    line: "Sessions that build the engine: short, hard and done together.",
    equipment: ["Bands and mats", "Bikes and rowers", "Open floor"],
    image: "zoneConditioning",
  },
];

export const zonesHeading = {
  eyebrow: "Training zones",
  title: "Every way to get strong,",
  titleMuted: "under one roof.",
  body: "Lift heavy, build muscle, move better or train for the engine. Each zone is set up for one job.",
} as const;

export type AmenityIcon = "coaches" | "lockers" | "showers" | "wifi" | "parking" | "bodyComp";
export type Amenity = { icon: AmenityIcon; label: string; detail?: string };

/** §9 bento: configurable list (PUBLIC-WEBSITE §3 row 9). Order sets tile placement. */
export const amenities: readonly Amenity[] = [
  { icon: "coaches", label: "Certified coaches", detail: "On the floor during staffed hours." },
  { icon: "lockers", label: "Locker rooms" },
  { icon: "showers", label: "Showers" },
  { icon: "wifi", label: "Wi-Fi" },
  { icon: "parking", label: "Parking" },
  {
    icon: "bodyComp",
    label: "Body composition check",
    detail: "Track muscle and fat, not just the number on the scale.",
  },
];

export const amenitiesHeading = {
  eyebrow: "Amenities",
  title: "The details that make it easy to keep showing up.",
} as const;

/** Unconfirmed claims in §7–9, shown as a placeholder note (Q-17). */
export const placeholderNote =
  "Zones, equipment and amenities, including “Certified coaches”, are examples until the gym confirms its floor plan and its coaches' qualifications.";
