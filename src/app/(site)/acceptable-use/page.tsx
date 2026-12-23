import type { Metadata } from "next";
import { acceptableUse } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: acceptableUse.title, description: acceptableUse.intro };

/** /acceptable-use (Figma 202:8707, 202:8847). */
export default function AcceptableUsePage() {
  return <LegalPage doc={acceptableUse} />;
}
