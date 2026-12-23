import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientPackage } from "../../../../_components/Packages";

export const metadata: Metadata = { title: "Client package" };

export default function Page() {
  return <Suspense><ClientPackage /></Suspense>;
}
