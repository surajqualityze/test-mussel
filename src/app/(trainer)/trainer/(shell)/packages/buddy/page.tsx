import type { Metadata } from "next";
import { PackOffers } from "../../../_components/Packages";

export const metadata: Metadata = { title: "Buddy packs" };

export default function Page() {
  return <PackOffers buddy />;
}
