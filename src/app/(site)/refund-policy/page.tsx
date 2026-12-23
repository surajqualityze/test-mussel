import type { Metadata } from "next";
import { refundPolicy } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: refundPolicy.title, description: refundPolicy.intro };

/** /refund-policy (Figma 202:8464, 202:8594). */
export default function RefundPolicyPage() {
  return <LegalPage doc={refundPolicy} />;
}
