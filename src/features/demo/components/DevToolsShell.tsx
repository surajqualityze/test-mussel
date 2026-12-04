import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { devToolsEnabled } from "@/lib/env/dev-tools";
import { DataNotice } from "./DataNotice";
import { DemoBadge } from "./DemoBadge";
import { DevToolsWarning } from "./DevToolsWarning";
import { SimulationBanner } from "./SimulationBanner";

/** Shared metadata for the dev pages: never indexed. */
export const devToolsRobots = { index: false, follow: false } as const;

/**
 * The frame of every `/admin/_dev` page (C-57, F2e): the production guard, the fixed warning, the
 * simulation banner, the data notice and the "Demo data" badge.
 *
 * Local only for now: not-found on production deployments, and on Vercel previews until
 * Deployment Protection is confirmed (src/lib/env/dev-tools.ts, E1). Never linked from the
 * website. (A shared shell rather than a layout: Next.js 16.5 generates the layout's route type as
 * `/admin/_dev` in `next typegen` but `/admin/%5Fdev` in `next dev`, which breaks typecheck.)
 */
export function DevToolsShell({ children }: { children: ReactNode }) {
  if (!devToolsEnabled()) notFound();
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-10 min-[85rem]:pb-24">
      <header className="space-y-3">
        <p className="text-adm-caption uppercase text-fg-muted">Phase 1A · browser demo</p>
        <h1 className="text-adm-page-title text-fg">Demo dev tools</h1>
        <nav aria-label="Dev tools" className="flex gap-4 text-adm-body-sm">
          <Link href="/admin/_dev" className="text-accent-text underline-offset-4 hover:underline">
            Tools
          </Link>
          <Link href="/admin/_dev/outbox" className="text-accent-text underline-offset-4 hover:underline">
            Outbox
          </Link>
        </nav>
      </header>
      <DevToolsWarning />
      <SimulationBanner />
      <DataNotice />
      {children}
      <DemoBadge />
    </div>
  );
}
