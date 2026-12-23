import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactFromLink, ContactScreen } from "./ContactScreen";

export const metadata: Metadata = { title: "Contact Us", description: "Ask about MuscleHub, membership or a free trial day." };

/** The page is prerendered; only the subject in the URL is read in the browser. */
export default function ContactPage() {
  return (
    <Suspense fallback={<ContactScreen />}>
      <ContactFromLink />
    </Suspense>
  );
}
