import type { Metadata } from "next";
import { siteImages } from "@/content/site/images";
import { TrainerSignIn } from "./TrainerSignIn";

export const metadata: Metadata = { title: "Trainer sign in" };

/** Trainer sign-in (Figma 311:38226; invalid 311:38270; not a trainer 311:38321; C-84). */
export default function TrainerLoginPage() {
  return <TrainerSignIn photo={siteImages.signInTrainer.src} />;
}
