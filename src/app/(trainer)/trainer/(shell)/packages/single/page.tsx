import type { Metadata } from "next";
import { PackOffers } from "../../../_components/Packages";

export const metadata: Metadata = { title: "Single packs" };

export default function Page() {
  return <PackOffers buddy={false} />;
}
