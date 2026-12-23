import type { Metadata } from "next";
import { EditTemplate } from "../../../../_components/Workouts";

export const metadata: Metadata = { title: "New template" };

export default function Page() {
  return <EditTemplate />;
}
