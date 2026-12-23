import type { Metadata } from "next";
import { Clients } from "../../_components/Clients";

export const metadata: Metadata = { title: "Clients" };

export default function Page() {
  return <Clients />;
}
