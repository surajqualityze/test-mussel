"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { WorkoutPlanDayId } from "@/types/primitives";
import { useGate } from "@/features/auth/components/SessionGate";
import { startDay } from "@/features/workout/data";
import Link from "next/link";
import { ChevronLeft, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/** Drill-in screens: back to where they came from (MEMBER-APPLICATION §3). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ms-2 inline-flex min-h-11 items-center gap-1 rounded-full ps-1 pe-3 text-app-body-sm text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {label}
    </Link>
  );
}

export function StartButton({ label = "Start workout", dayId, className }: { label?: string; dayId?: WorkoutPlanDayId; className?: string }) {
  const gate = useGate();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function launch() {
    if (!gate?.session.memberId || busy) return;
    setBusy(true);
    const result = await startDay(gate.session.gymId, gate.session.memberId, dayId ?? null);
    if (result.ok) router.push("/app/workout/active");
    else { setBusy(false); setError(result.message); }
  }
  return <>
    <button type="button" disabled={busy} onClick={launch} className={cn("inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-fg px-6 font-semibold text-bg", className)}>
      <Play aria-hidden className="size-4 fill-current" />{busy ? "Opening…" : label}
    </button>
    {error && <p role="alert">{error}</p>}
  </>;
}

/** A small rounded label: muscles, equipment, difficulty, "Today". */
export function Chip({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "accent"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-app-caption font-medium",
        tone === "accent" ? "bg-accent-subtle text-accent-text" : "bg-surface-raised text-fg-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Settles in after load; reduced motion shows it at once (AC-APP-05). */
export function Reveal({ step = 0, children, className }: { step?: number; children: React.ReactNode; className?: string }) {
  return (
    <div
      style={{ animationDelay: `${step * 70}ms` }}
      className={cn("motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500 motion-safe:[animation-fill-mode:backwards]", className)}
    >
      {children}
    </div>
  );
}

/** A card-shaped message: not found, no plan, couldn't load. */
export function MessageCard({ icon, title, children, action }: { icon: React.ReactNode; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-[1.25rem] bg-surface p-6 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-subtle text-accent-text">{icon}</span>
      <h1 className="mt-4 text-app-heading text-balance">{title}</h1>
      <div className="mx-auto mt-2 max-w-[36ch] text-app-body-sm text-fg-muted">{children}</div>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}
