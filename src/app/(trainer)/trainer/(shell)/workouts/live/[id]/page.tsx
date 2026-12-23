import type { Metadata } from "next";
import { Suspense } from "react";
import { LiveSession } from "../../../../_components/LiveSession";

export const metadata: Metadata = { title: "Session" };

export default function Page() {
  return <Suspense><LiveSession /></Suspense>;
}
