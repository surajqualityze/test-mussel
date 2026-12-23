import type { Metadata } from "next";
import { EditProfile } from "../../../_components/Profile";

export const metadata: Metadata = { title: "Edit profile" };

export default function Page() {
  return <EditProfile />;
}
