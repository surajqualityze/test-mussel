import type { Metadata } from "next";
import { Help } from "../../_components/Settings";

export const metadata: Metadata = { title: "Help and legal" };

export default function Page() {
  return <Help />;
}
