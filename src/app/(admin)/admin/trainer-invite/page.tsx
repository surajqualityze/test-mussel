import type { Metadata } from "next";
import { Suspense } from "react";
import { GateMessage } from "@/features/auth/components/SessionGate";
import { TrainerInvite } from "./TrainerInvite";

export const metadata: Metadata = { title: "Trainer invitation", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function TrainerInvitePage() {
  return (
    <Suspense fallback={<GateMessage>Checking your invitation…</GateMessage>}>
      <TrainerInvite />
    </Suspense>
  );
}
