import { TriangleAlert } from "lucide-react";

/** Fixed text at the top of every dev page (C-57, F2e). */
export function DevToolsWarning() {
  return (
    <div role="note" className="flex items-start gap-3 rounded-lg border border-warning-border bg-warning-bg px-4 py-3 text-adm-body-sm text-fg">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />
      <p>
        <strong className="font-medium">Everything here is a browser demo.</strong> Sign-in, permissions, payments, receipts and attendance are
        simulated and protect nothing. Don&apos;t enter real personal data.
      </p>
    </div>
  );
}
