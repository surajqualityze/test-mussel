import type { Metadata } from "next";
import { Suspense } from "react";
import { RecommendationDetail } from "../../../../_components/Workouts";

export const metadata: Metadata = { title: "Recommendation" };

export default function Page() {
  return <Suspense><RecommendationDetail /></Suspense>;
}
