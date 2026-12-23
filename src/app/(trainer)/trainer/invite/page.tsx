import type { Metadata } from "next";
import { AcceptInvite } from "./AcceptInvite";

export const metadata: Metadata = { title: "Trainer invitation", referrer: "no-referrer" };

export default function TrainerInvitePage() {
  return <AcceptInvite />;
}
