import type { Metadata } from "next";
import { Recommendations } from "../../../_components/Workouts";

export const metadata: Metadata = { title: "Recommendations" };

export default function Page() {
  return <Recommendations />;
}
