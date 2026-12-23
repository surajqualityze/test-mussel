import type { Metadata } from "next";
import { Activity } from "../../../_components/Profile";

export const metadata: Metadata = { title: "My activity" };

export default function Page() {
  return <Activity />;
}
