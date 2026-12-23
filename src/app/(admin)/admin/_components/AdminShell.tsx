"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { homeFor } from "@/features/auth/access";
import { SessionGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { RebuildNoticeSlot } from "@/features/demo/components/RebuildNoticeSlot";
import { cn } from "@/lib/utils";
import { AdminBrand, AdminNavList, NavIcon } from "./AdminNavList";
import { AdminStatus, OfflineNotice } from "./AdminStatus";
import { AdminTopBar } from "./AdminTopBar";
import { adminRouteRules, visibleAdminNav } from "./nav";

/**
 * "auto" follows RESPONSIVE-DESIGN § Admin: icon rail (72 px) on tablets, expanded (264 px) from
 * 1280 px. The toggle overrides it for this visit.
 * shortcut: the preference isn't remembered between visits; add it with GYM-SETTINGS user prefs.
 */
type SidebarPref = "auto" | "expanded" | "collapsed";

/** The admin shell: the session gate, then the frame around the page. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionGate surface="admin" rules={adminRouteRules} status={(kind, action) => <AdminStatus full kind={kind} {...action} />} frame={(gate, page) => <AdminFrame gate={gate}>{page}</AdminFrame>}>
      {children}
    </SessionGate>
  );
}

/** The admin frame (ADMIN-DASHBOARD §2): sidebar, sticky top bar and the content area. */
function AdminFrame({ gate, children }: { gate: Gate; children: React.ReactNode }) {
  const { session, permissions, access } = gate;
  const pathname = usePathname();
  const [pref, setPref] = useState<SidebarPref>("auto");
  const groups = visibleAdminNav(permissions);

  function toggle() {
    const wide = window.matchMedia("(min-width: 80rem)").matches;
    const expandedNow = pref === "expanded" || (pref === "auto" && wide);
    setPref(expandedNow ? "collapsed" : "expanded");
  }
  const width = { auto: "md:w-18 xl:w-66", expanded: "md:w-66", collapsed: "md:w-18" }[pref];
  const offset = { auto: "md:ps-26 xl:ps-75", expanded: "md:ps-75", collapsed: "md:ps-26" }[pref];
  const owner = session.staffRoles.includes("owner");
  const footer = owner ? "Demo workspace · sample data" : "Front-desk role · owner pages are blocked";

  function sidebar(compact: boolean) {
    return (
      <div className={cn("min-h-0 flex-1 flex-col gap-4 pt-5", pref !== "auto" ? "flex" : compact ? "flex xl:hidden" : "hidden xl:flex")}>
        <AdminBrand owner={owner} compact={compact} toggle={toggle} />
        <AdminNavList groups={groups} pathname={pathname} compact={compact} />
        <p title={compact ? footer : undefined} className={cn("mt-auto flex shrink-0 items-center gap-2.5 border-t border-border py-3.5 text-xs text-fg-muted", compact ? "mx-3 justify-center" : "mx-4 px-2")}>
          <NavIcon name="AdminIconInfo" />
          <span className={compact ? "sr-only" : undefined}>{footer}</span>
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only rounded-full bg-fg px-4 py-2 text-label text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70">
        Skip to content
      </a>
      <aside className={cn("fixed inset-y-3 start-3 z-30 hidden flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-(--admin-navigation) md:flex", width)}>
        {pref !== "expanded" && sidebar(true)}
        {pref !== "collapsed" && sidebar(false)}
      </aside>

      <div className={cn("flex min-h-dvh flex-col md:pt-3 md:pe-4 xl:pe-3", offset)}>
        <AdminTopBar gate={gate} groups={groups} />
        <main id="main" tabIndex={-1} className="peer flex-1 px-4 py-4 outline-none md:px-0 md:py-6">
          <RebuildNoticeSlot surface="admin" className="mb-6" />
          <OfflineNotice />
          {access === "forbidden" ? <AdminStatus kind="forbidden" home={homeFor(session)} /> : children}
        </main>
        {/* Page headings carry the pill; this one covers pages without a heading yet (403, loading). */}
        <div className="px-4 pb-4 peer-has-[[data-demo-badge]]:hidden md:px-0 [&>div]:static!">
          <DemoBadge />
        </div>
      </div>
    </div>
  );
}
