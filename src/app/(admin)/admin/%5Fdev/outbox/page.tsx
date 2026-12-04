import type { Metadata } from "next";
import { DevToolsShell, devToolsRobots } from "@/features/demo/components/DevToolsShell";
import { OutboxTable } from "@/features/demo/components/OutboxTable";

export const metadata: Metadata = { title: "Demo outbox", robots: devToolsRobots };

export default function DevOutboxPage() {
  return (
    <DevToolsShell>
      <main className="space-y-4">
        <h2 className="text-adm-section text-fg">Outbox</h2>
        <OutboxTable />
      </main>
    </DevToolsShell>
  );
}
