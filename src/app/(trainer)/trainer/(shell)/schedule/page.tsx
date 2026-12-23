import type { Metadata } from "next";
import { Schedule } from "../../_components/Schedule";

export const metadata: Metadata = { title: "Schedule" };

export default function Page() {
  return <Schedule />;
}
