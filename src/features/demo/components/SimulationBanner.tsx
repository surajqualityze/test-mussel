"use client";

import { Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setSimulatedFaults, setSimulatedLatency, useSimulation } from "../data";

/** Shown while this tab simulates failures, offline or unusual latency, so nobody thinks the app is broken. */
export function SimulationBanner() {
  const sim = useSimulation();
  if (!sim?.active) return null;
  const parts = [
    sim.faults.error && `every call fails with MH:${sim.faults.error}`,
    sim.faults.offline && "offline (every call fails with MH:UNAVAILABLE)",
    sim.latencyPreset !== "normal" && (sim.latency.maxMs === 0 ? "no latency" : `latency ${sim.latency.minMs}–${sim.latency.maxMs} ms`),
  ].filter(Boolean);
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-info-border bg-info-bg px-4 py-3 text-adm-body-sm text-fg">
      <Activity aria-hidden className="size-4 shrink-0 text-info" />
      <p className="min-w-0 flex-1 basis-60">
        <strong className="font-medium">Simulation on in this tab:</strong> {parts.join("; ")}.
      </p>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setSimulatedFaults({ error: null, offline: false });
          setSimulatedLatency("normal");
        }}
      >
        Turn off
      </Button>
    </div>
  );
}
