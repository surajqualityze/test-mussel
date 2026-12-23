import type { Metadata } from "next";
import { TrainerHome } from "../_components/Home";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <TrainerHome />;
}
