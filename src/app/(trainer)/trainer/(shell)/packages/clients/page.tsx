import type { Metadata } from "next";
import { ClientPackages } from "../../../_components/Packages";

export const metadata: Metadata = { title: "Client packages" };

export default function Page() {
  return <ClientPackages />;
}
