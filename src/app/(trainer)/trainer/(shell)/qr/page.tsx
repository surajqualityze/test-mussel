import type { Metadata } from "next";
import { ShiftPass } from "../../_components/Shift";

export const metadata: Metadata = { title: "Shift pass" };

export default function Page() {
  return <ShiftPass />;
}
