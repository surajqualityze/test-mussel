"use client";

import { useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { LogOut, RotateCcw, TriangleAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ConfirmAction } from "./ConfirmAction";
import { DemoMarkers, DemoPill } from "./DemoPill";
import { demoPersonas, formatGymTime, resetDemo, signInAs, signOut, useDemoClock, useDemoData, useSimulation, type PersonaKey } from "../data";
import { useSession } from "@/features/auth/data";

/**
 * The demo menu behind the "Demo data" pill (C-35, C-49, C-57 E5): who is signed in and a persona
 * switcher, the demo time, reset, the dev tools and a one-line warning. Loaded on the pill's first
 * click (C-63), so the popover and its code aren't in any page's first JavaScript.
 */
export default function DemoMenu() {
  const data = useDemoData();
  const clock = useDemoClock();
  const session = useSession();
  const sim = useSimulation();
  const [message, setMessage] = useState<string | null>(null);

  const notSaving = data.status === "ready" && !data.persistent;
  const signedInAs = session.status === "ready" ? session.session : null;

  async function switchTo(key: PersonaKey) {
    setMessage(null);
    const result = await signInAs(key);
    if (!result.ok) setMessage(result.message);
  }

  return (
    // Opened from the pill's first click, so it starts open (DemoBadge, C-63).
    <Popover.Root defaultOpen>
      <Popover.Trigger asChild>
        <DemoPill>
          <DemoMarkers notSaving={notSaving} simulation={!!sim?.active} />
        </DemoPill>
      </Popover.Trigger>
      <Popover.Content
        side="top"
        align="end"
        sideOffset={8}
        aria-label="Demo menu"
        className="w-80 space-y-3 rounded-lg border border-border bg-surface-raised p-4 text-adm-body-sm text-fg shadow-lg"
      >
        <p className="flex items-start gap-2 text-fg-muted">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
          Browser demo: simulated, protects nothing. No real personal data.
        </p>
        {notSaving && <p className="text-warning">Demo data won&apos;t be saved in this browser.</p>}
        {sim?.active && <p className="text-info">A simulated failure or latency is on in this tab.</p>}
        <Separator />
        <div className="space-y-2">
          <p className="flex items-center gap-2">
            <UserRound aria-hidden className="size-4 text-fg-muted" />
            {session.status === "loading" ? "Checking sign-in…" : signedInAs ? `Signed in as ${signedInAs.fullName}` : "Signed out"}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sign in as a demo persona">
            {demoPersonas.map((p) => (
              <Button key={p.key} size="sm" variant={signedInAs?.userId === p.userId ? "default" : "secondary"} aria-pressed={signedInAs?.userId === p.userId} onClick={() => void switchTo(p.key)}>
                {p.label}
              </Button>
            ))}
            <Button size="sm" variant="ghost" onClick={() => void signOut()} disabled={!signedInAs}>
              <LogOut aria-hidden />
              Sign out
            </Button>
          </div>
          {message && (
            <p role="alert" className="text-danger">
              {message}
            </p>
          )}
        </div>
        <Separator />
        <p>
          Demo time:{" "}
          {clock === null ? "…" : clock.fixedNow ? <span className="tabular-nums">{formatGymTime(clock.fixedNow)} (pinned)</span> : "real time"}
        </p>
        <div className="flex flex-wrap gap-2">
          <ConfirmAction label="Reset demo data" icon={<RotateCcw aria-hidden />} confirmLabel="Confirm reset" onConfirm={() => void resetDemo()} />
          <Button size="sm" variant="link" asChild>
            <Link href="/admin/_dev" prefetch={false}>
              Dev tools
            </Link>
          </Button>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
