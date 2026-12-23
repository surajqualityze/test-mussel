import type { Metadata } from "next";
import { cookies } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: cookies.title, description: cookies.intro };

/** /cookies (Figma 201:8312, 201:8443). */
export default function CookiesPage() {
  return <LegalPage doc={cookies} />;
}
