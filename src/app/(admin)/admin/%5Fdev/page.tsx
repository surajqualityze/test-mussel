import type { Metadata } from "next";
import { ClockPanel, DataPanel, DiagnosticsPanel, InsideNowPanel, SimulationPanel } from "@/features/demo/components/DevToolsPanels";
import { DevToolsShell, devToolsRobots } from "@/features/demo/components/DevToolsShell";

export const metadata: Metadata = { title: "Demo dev tools", robots: devToolsRobots };

export default function DevToolsPage() {
  return (
    <DevToolsShell>
      <main className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <DataPanel />
        <ClockPanel />
        <InsideNowPanel />
        <SimulationPanel />
        <div className="lg:col-span-2">
          <DiagnosticsPanel />
        </div>
      </main>
    </DevToolsShell>
  );
}
