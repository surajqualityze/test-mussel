import type { Metadata } from "next";
import { Suspense } from "react";
import { Library } from "../../../../_components/Workouts";

export const metadata: Metadata = { title: "Template" };

export default function Page() {
  return <Suspense><Library /></Suspense>;
}
