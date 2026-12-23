import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientBookings } from "../../../../_components/ClientProfile";

export const metadata: Metadata = { title: "Client bookings" };

export default function Page() {
  return <Suspense><ClientBookings /></Suspense>;
}
