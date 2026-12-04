"use client";

import { useState } from "react";
import Link from "next/link";
import { Popover } from "radix-ui";
import { Activity, Database, HardDriveDownload, LogOut, RotateCcw, TriangleAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ConfirmAction } from "./ConfirmAction";
import { demoPersonas, formatGymTime, resetDemo, signInAs, signOut, useDemoClock, useDemoData, useDemoSession, useSimulation, type PersonaKey } from "../data";

/**
 * The "Demo data" pill (C-35, C-49, C-57 E5): on every page that uses demo data, never on the
 * website. Its menu: who is signed in and a persona switcher, the demo time, reset, the dev tools
 * and a one-line warning. Markers show when storage isn't saving or a simulation is on.
 */
export function DemoBadge() {
  const data = useDemoData();
  const clock = useDemoClock();
  const session = useDemoSession();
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
    <Popover.Root>
      {/* Narrow and mid widths: in the page flow at the end, so it never covers text or controls
          while scrolling. From 1360 px the page leaves a side margin wide enough for the pill with
          its markers, so it floats bottom-right. */}
      <div className="flex justify-end min-[85rem]:fixed min-[85rem]:right-4 min-[85rem]:bottom-4 min-[85rem]:z-50">
        <Popover.Trigger asChild>
          <Button variant="secondary" size="sm" className="shadow-md" aria-label="Demo data: open demo menu">
            <Database aria-hidden />
            Demo data
            {notSaving && <HardDriveDownload aria-label="not saved in this browser" className="text-warning" />}
            {sim?.active && <Activity aria-label="simulation on" className="text-info" />}
          </Button>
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
              <Link href="/admin/_dev">Dev tools</Link>
            </Button>
          </div>
        </Popover.Content>
      </div>
    </Popover.Root>
  );
}
