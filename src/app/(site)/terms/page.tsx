import type { Metadata } from "next";
import { termsPage } from "@/content/site/pages";
import { LegalPlaceholder } from "../_components/LegalPlaceholder";

export const metadata: Metadata = { title: "Terms of use", description: "Terms for the Mussel Hub website and member services. Being prepared." };

export default function TermsPage() {
  return <LegalPlaceholder page={termsPage} href="/terms" />;
}
