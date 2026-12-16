import type { Metadata } from "next";
import { MemberHome } from "../_components/MemberHome";
import { HomeBackdrop } from "../_components/home/HomeBackdrop";

export const metadata: Metadata = { title: "Home" };

export default function MemberHomePage() {
  // The backdrop photo renders here, on the server, so its manifest stays out of the client bundle (C-63).
  return <MemberHome backdrop={<HomeBackdrop />} />;
}
