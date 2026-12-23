import type { Metadata } from "next";
import { membershipPolicy } from "@/content/site/legal";
import { LegalPage } from "../_components/LegalPage";

export const metadata: Metadata = { title: membershipPolicy.title, description: membershipPolicy.intro };

/** /membership-policy (Figma 202:8212, 202:8347). */
export default function MembershipPolicyPage() {
  return <LegalPage doc={membershipPolicy} />;
}
