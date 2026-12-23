import type { Metadata } from "next";
import { Attendance } from "../../_components/Shift";

export const metadata: Metadata = { title: "My attendance" };

export default function Page() {
  return <Attendance />;
}
