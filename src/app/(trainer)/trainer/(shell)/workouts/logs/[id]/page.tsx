import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkoutLogScreen } from "../../../../_components/Workouts";

export const metadata: Metadata = { title: "Workout log" };

export default function Page() {
  return <Suspense><WorkoutLogScreen /></Suspense>;
}
