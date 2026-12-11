"use client";

import { Activity, Database, HardDriveDownload } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The "Demo data" pill itself (C-35, C-57 E5). Light on purpose: it is on every app page's first
 * paint, while the menu it opens loads on the first click (C-63). Children are the markers.
 */
export function DemoPill({ children, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="secondary" size="sm" className="shadow-md" aria-label="Demo data: open demo menu" {...props}>
      <Database aria-hidden />
      Demo data
      {children}
    </Button>
  );
}

/** Shown when storage isn't saving, or a simulated failure or latency is on in this tab. */
export function DemoMarkers({ notSaving, simulation }: { notSaving: boolean; simulation: boolean }) {
  return (
    <>
      {notSaving && <HardDriveDownload aria-label="not saved in this browser" className="text-warning" />}
      {simulation && <Activity aria-label="simulation on" className="text-info" />}
    </>
  );
}
