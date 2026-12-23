import type { Metadata } from "next";
import { Availability } from "../../../_components/Availability";

export const metadata: Metadata = { title: "Availability" };

export default function Page() {
  return <Availability />;
}
