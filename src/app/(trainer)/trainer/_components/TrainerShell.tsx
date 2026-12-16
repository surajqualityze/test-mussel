"use client";

import { SessionGate } from "@/features/auth/components/SessionGate";

/** The trainer gate (C-84): `/trainer/*` for trainer accounts only. The portal frame (tab bar, rail) comes with the Trainer Dashboard feature. */
export function TrainerShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionGate surface="trainer" rules={[]} frame={(_gate, page) => page}>
      {children}
    </SessionGate>
  );
}
