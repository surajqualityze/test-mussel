import type { Metadata } from "next";
import { privacy } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: privacy.title, description: privacy.intro };

/** /privacy (Figma 201:7756, 201:7912). */
export default function PrivacyPage() {
  return <LegalPage doc={privacy} />;
}
