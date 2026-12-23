import type { Metadata } from "next";
import { Library } from "../../../_components/Workouts";

export const metadata: Metadata = { title: "Template library" };

export default function Page() {
  return <Library />;
}
