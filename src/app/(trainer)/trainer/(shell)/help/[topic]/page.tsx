import type { Metadata } from "next";
import { Suspense } from "react";
import { HelpTopic } from "../../../_components/Settings";

export const metadata: Metadata = { title: "Help" };

export default function Page() {
  return <Suspense><HelpTopic /></Suspense>;
}
