import type { Metadata } from "next";
import { Recommend } from "../../../_components/Workouts";

export const metadata: Metadata = { title: "Recommend" };

export default function Page() {
  return <Recommend />;
}
