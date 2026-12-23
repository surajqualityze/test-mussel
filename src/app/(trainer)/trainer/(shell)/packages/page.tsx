import type { Metadata } from "next";
import { PackagesHome } from "../../_components/Packages";

export const metadata: Metadata = { title: "Training packages" };

export default function Page() {
  return <PackagesHome />;
}
