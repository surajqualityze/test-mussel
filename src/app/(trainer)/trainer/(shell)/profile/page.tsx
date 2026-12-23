import type { Metadata } from "next";
import { TrainerProfile } from "../../_components/Profile";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return <TrainerProfile />;
}
