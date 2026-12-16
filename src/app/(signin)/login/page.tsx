import type { Metadata } from "next";
import { siteImages } from "@/content/site/images";
import { MemberSignIn } from "./MemberSignIn";

export const metadata: Metadata = { title: "Sign in" };

/** Member sign-in (Figma 22:408, error 22:444; C-84). Trainers and staff have their own screens. */
export default function LoginPage() {
  return <MemberSignIn photo={siteImages.signInMember.src} />;
}
