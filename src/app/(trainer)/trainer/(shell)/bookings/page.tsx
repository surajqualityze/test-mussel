import type { Metadata } from "next";
import { Bookings } from "../../_components/Schedule";

export const metadata: Metadata = { title: "Bookings" };

export default function Page() {
  return <Bookings />;
}
