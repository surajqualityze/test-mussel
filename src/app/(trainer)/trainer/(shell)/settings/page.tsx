import type { Metadata } from "next";
import { TrainerSettings } from "../../_components/Settings";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <TrainerSettings />;
}
