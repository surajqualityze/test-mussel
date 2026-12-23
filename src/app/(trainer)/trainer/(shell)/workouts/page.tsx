import type { Metadata } from "next";
import { WorkoutsHome } from "../../_components/Workouts";

export const metadata: Metadata = { title: "Workouts" };

export default function Page() {
  return <WorkoutsHome />;
}
