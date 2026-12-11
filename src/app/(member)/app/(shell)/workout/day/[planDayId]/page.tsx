import { Suspense } from "react";
import type { Metadata } from "next";
import { PlanDayScreen } from "../../../../_components/workout/PlanDayScreen";

export const metadata: Metadata = { title: "Workout day" };

// The plan day id is only known at request time (cacheComponents): the screen reads it with
// useParams inside Suspense, so the shell around it still prerenders.
export default function PlanDayPage() {
  return (
    <Suspense>
      <PlanDayScreen />
    </Suspense>
  );
}
