import type { Metadata } from "next";
import { MemberHome } from "../_components/MemberHome";
import { HeroPhoto } from "../_components/workout/HeroPhoto";

export const metadata: Metadata = { title: "Home" };

export default function MemberHomePage() {
  // The workout hero's photo renders here, on the server, so its manifest stays out of the client bundle (C-63).
  return <MemberHome photo={<HeroPhoto />} />;
}
