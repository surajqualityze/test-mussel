import type { Metadata } from "next";
import { AcceptInviteForm } from "./AcceptInviteForm";

export const metadata: Metadata = { title: "Join MuscleHub" };

export default function AcceptInvitePage() {
  return <AcceptInviteForm />;
}
