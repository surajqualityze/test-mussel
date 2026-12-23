import type { Metadata } from "next";
import { ProfilePreview } from "../../../_components/Profile";

export const metadata: Metadata = { title: "Profile preview" };

export default function Page() {
  return <ProfilePreview />;
}
