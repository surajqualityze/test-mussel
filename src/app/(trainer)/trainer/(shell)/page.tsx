import type { Metadata } from "next";
import { TrainerHome } from "../_components/TrainerHome";

export const metadata: Metadata = { title: "Trainer portal" };

export default function TrainerHomePage() {
  return <TrainerHome />;
}
