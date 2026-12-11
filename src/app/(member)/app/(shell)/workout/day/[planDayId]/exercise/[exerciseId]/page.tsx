import { Suspense } from "react";
import type { Metadata } from "next";
import { ExerciseScreen } from "../../../../../../_components/workout/ExerciseScreen";

export const metadata: Metadata = { title: "Exercise" };

// Ids are known only at request time (cacheComponents): read with useParams inside Suspense.
export default function PlannedExercisePage() {
  return (
    <Suspense>
      <ExerciseScreen />
    </Suspense>
  );
}
