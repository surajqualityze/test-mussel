"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { homeFor } from "@/features/auth/access";
import { SessionGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { RebuildNoticeSlot } from "@/features/demo/components/RebuildNoticeSlot";
import { cn } from "@/lib/utils";
import { AdminNavList } from "./AdminNavList";
import { AdminTopBar } from "./AdminTopBar";
import { adminRouteRules, visibleAdminNav } from "./nav";

/**
 * "auto" follows RESPONSIVE-DESIGN § Admin: icon rail (72 px) on tablets, expanded (264 px) from
 * 1024 px. The toggle overrides it for this visit.
 * shortcut: the preference isn't remembered between visits; add it with GYM-SETTINGS user prefs.
 */
type SidebarPref = "auto" | "expanded" | "collapsed";

/** The admin shell: the session gate, then the frame around the page. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionGate surface="admin" rules={adminRouteRules} frame={(gate, page) => <AdminFrame gate={gate}>{page}</AdminFrame>}>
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
    const wide = window.matchMedia("(min-width: 64rem)").matches;
    const expandedNow = pref === "expanded" || (pref === "auto" && wide);
    setPref(expandedNow ? "collapsed" : "expanded");
  }
  const width = { auto: "md:w-18 lg:w-66", expanded: "md:w-66", collapsed: "md:w-18" }[pref];
  const offset = { auto: "md:ps-18 lg:ps-66", expanded: "md:ps-66", collapsed: "md:ps-18" }[pref];
  // In "auto", CSS decides what the rail hides, so nothing differs between server and client.
  const logo = { auto: "hidden lg:block", expanded: "block", collapsed: "hidden" }[pref];

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only rounded-full bg-fg px-4 py-2 text-label text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70">
        Skip to content
      </a>
      <div className={cn("fixed inset-y-0 start-0 z-30 hidden flex-col border-e border-border bg-surface transition-[width] duration-200 ease-out md:flex", width)}>
        <div className={cn("flex h-16 shrink-0 items-center gap-2 px-4", { auto: "justify-center lg:justify-between", expanded: "justify-between", collapsed: "justify-center" }[pref])}>
          <span className={logo}>
            <Logo href={homeFor(session)} label="MuscleHub admin home" className="text-fg" />
          </span>
          <button
            type="button"
            onClick={toggle}
            aria-label={pref === "collapsed" ? "Expand sidebar" : "Collapse sidebar"}
            className="grid size-10 shrink-0 place-items-center rounded-sm text-fg-muted hover:bg-bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
          >
            {pref === "collapsed" ? <PanelLeftOpen aria-hidden className="size-4.5" /> : <PanelLeftClose aria-hidden className="size-4.5" />}
          </button>
        </div>
        <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-2 pb-6 [scrollbar-width:thin]">
          <RailAwareNav pref={pref} groups={groups} pathname={pathname} />
        </nav>
      </div>

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200 ease-out", offset)}>
        <AdminTopBar gate={gate} groups={groups} />
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8">
          <RebuildNoticeSlot surface="admin" className="mb-6" />
          {access === "forbidden" ? <Forbidden home={homeFor(session)} /> : children}
        </main>
        <div className="px-4 pb-4 sm:px-6 lg:px-8">
          <DemoBadge />
        </div>
      </div>
    </div>
  );
}

/**
 * The nav in the sidebar. The rail hides labels with CSS in "auto" (no layout jump on load);
 * "collapsed" hides them outright.
 */
function RailAwareNav({ pref, groups, pathname }: { pref: SidebarPref; groups: ReturnType<typeof visibleAdminNav>; pathname: string }) {
  if (pref === "collapsed") return <AdminNavList groups={groups} pathname={pathname} compact />;
  if (pref === "expanded") return <AdminNavList groups={groups} pathname={pathname} compact={false} />;
  return (
    <>
      <div className="hidden lg:block">
        <AdminNavList groups={groups} pathname={pathname} compact={false} />
      </div>
      <div className="lg:hidden">
        <AdminNavList groups={groups} pathname={pathname} compact />
      </div>
    </>
  );
}

/** AC-ADM-02: a staff member opening a page their role can't use. */
function Forbidden({ home }: { home: string }) {
  return (
    <section aria-labelledby="forbidden-title" className="mx-auto max-w-md py-16 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-bg-subtle text-fg-muted">
        <ShieldAlert aria-hidden className="size-5" />
      </span>
      <h1 id="forbidden-title" className="mt-4 text-adm-page-title">
        You don&apos;t have access to this page
      </h1>
      <p className="mt-2 text-adm-body text-fg-muted">Your role doesn&apos;t include it. Ask the owner if you need it.</p>
      <Link href={home} className="mt-6 inline-block text-adm-body-sm text-fg underline underline-offset-4">
        Go to your home page
      </Link>
    </section>
  );
}
