import type { Metadata } from "next";
import { Suspense } from "react";
import { EditTemplate } from "../../../../../_components/Workouts";

export const metadata: Metadata = { title: "Edit template" };

export default function Page() {
  return <Suspense><EditTemplate /></Suspense>;
}
