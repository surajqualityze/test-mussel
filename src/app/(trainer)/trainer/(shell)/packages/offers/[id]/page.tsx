import type { Metadata } from "next";
import { Suspense } from "react";
import { OfferDetails } from "../../../../_components/Packages";

export const metadata: Metadata = { title: "Package details" };

export default function Page() {
  return <Suspense><OfferDetails /></Suspense>;
}
