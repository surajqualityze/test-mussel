import type { Metadata } from "next";
import { HeroPhoto } from "../../_components/workout/HeroPhoto";
import { WorkoutScreen } from "../../_components/workout/WorkoutScreen";

export const metadata: Metadata = { title: "Workout" };

export default function WorkoutPage() {
  // The hero's photo renders here, on the server, so its manifest stays out of the client bundle (C-63).
  return <WorkoutScreen photo={<HeroPhoto />} />;
}
