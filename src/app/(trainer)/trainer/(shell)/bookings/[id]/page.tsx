import type { Metadata } from "next";
import { Suspense } from "react";
import { Bookings } from "../../../_components/Schedule";

export const metadata: Metadata = { title: "Booking" };

export default function Page() {
  return <Suspense><Bookings /></Suspense>;
}
