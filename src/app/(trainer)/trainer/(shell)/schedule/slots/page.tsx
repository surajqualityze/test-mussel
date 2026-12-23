import type { Metadata } from "next";
import { OpenSlots } from "../../../_components/Availability";

export const metadata: Metadata = { title: "Your open slots" };

export default function Page() {
  return <OpenSlots />;
}
