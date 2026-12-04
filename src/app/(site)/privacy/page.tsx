import type { Metadata } from "next";
import { privacyPage } from "@/content/site/pages";
import { LegalPlaceholder } from "../_components/LegalPlaceholder";

export const metadata: Metadata = { title: "Privacy policy", description: "How Mussel Hub handles personal data. Being prepared with legal review." };

export default function PrivacyPage() {
  return <LegalPlaceholder page={privacyPage} href="/privacy" />;
}
