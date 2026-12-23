import type { Metadata } from "next";
import { Suspense } from "react";
import { Clients } from "../../../_components/Clients";

export const metadata: Metadata = { title: "Client" };

export default function Page() {
  return <Suspense><Clients /></Suspense>;
}
