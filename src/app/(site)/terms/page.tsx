import type { Metadata } from "next";
import { terms } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: terms.title, description: terms.intro };

/** /terms (Figma 201:8048, 201:8190). */
export default function TermsPage() {
  return <LegalPage doc={terms} />;
}
