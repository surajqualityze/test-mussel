import type { Metadata } from "next";
import { TimeOff } from "../../../_components/Availability";

export const metadata: Metadata = { title: "Time off" };

export default function Page() {
  return <TimeOff />;
}
