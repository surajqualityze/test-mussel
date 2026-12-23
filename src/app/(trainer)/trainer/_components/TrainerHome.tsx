"use client";

import Link from "next/link";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { useMine } from "@/features/admin-coaching/data";
import { useGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";

/**
 * Where a trainer lands after sign-in (C-84). The Trainer Dashboard (Figma 313:39686) is the next
 * trainer feature; until then this says so instead of showing invented numbers, and offers sign-out.
 */
export function TrainerHome() {
  const gate = useGate();
  return gate ? <Welcome gate={gate} /> : null;
}

function Welcome({ gate }: { gate: Gate }) {
  const mine = useMine(gate);
  const [busy, setBusy] = useState(false);
  const blocked = mine.status === "ready" && mine.data.status !== "active" && mine.data.status;
  const name = gate.session.fullName ?? gate.session.email;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <p className="rounded-full bg-accent py-[5px] pr-2.5 pl-2 text-glass-chip text-accent-fg">Trainer portal</p>
      <h1 className="text-glass-title text-fg">
        Hi <span className="font-semibold">{name}</span>
      </h1>
      <p className="max-w-sm text-glass-body text-fg-muted">You’re signed in to the Trainer Portal. Your dashboard, clients and sessions arrive with the next trainer release.</p>
      {blocked && (
        <p role="status" className="max-w-sm text-glass-body text-fg">
          {blocked === "setup_incomplete" ? "Your set-up isn’t finished. " : blocked === "pending_approval" ? "Your account is waiting for the gym owner’s approval. " : "Your account is " + blocked + ". Contact the gym owner. "}
          {blocked === "setup_incomplete" && <Link className="underline underline-offset-4" href="/admin/trainer-invite">Continue set-up</Link>}
        </p>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void gate.signOut();
        }}
        className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-surface-raised px-5 text-glass-label text-fg backdrop-blur-[12px] outline-offset-2 hover:bg-surface-glass focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-wait"
      >
        <LogOut aria-hidden size={18} strokeWidth={1.75} />
        {busy ? "Signing out…" : "Sign out"}
      </button>
      <DemoBadge />
    </main>
  );
}
