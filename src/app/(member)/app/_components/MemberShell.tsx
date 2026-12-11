"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Menu, UserX } from "lucide-react";
import { SessionGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { RebuildNoticeSlot } from "@/features/demo/components/RebuildNoticeSlot";
import { useOnDemand } from "@/lib/use-on-demand";
import { cn } from "@/lib/utils";
import { MemberBottomNav } from "./MemberBottomNav";
import { drawerGroups, memberTabs, memberTitleFor } from "./nav";

// Loaded on the menu button's first press, so Radix Dialog and the drawer's icons aren't in the
// app's first JavaScript (C-63).
const loadDrawer = () => import("./AppDrawer").then((m) => m.AppDrawer);

/** The member shell: the session gate, then the frame around the page. */
export function MemberShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionGate surface="app" rules={[]} frame={(gate, page) => <MemberFrame gate={gate}>{page}</MemberFrame>}>
      {children}
    </SessionGate>
  );
}

/**
 * The member frame (MEMBER-APPLICATION §3): top bar (menu, title, bell), the page, the floating
 * bottom bar and the drawer, in one column centred on the canvas above 480 px. Dark only (C-20).
 * An inactive member sees only the notice and can sign out (AU-3, C-53 D7).
 */
function MemberFrame({ gate, children }: { gate: Gate; children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Loaded on the first press, then kept mounted. A failed download shows "Try again".
  const [drawer, loadDrawerNow] = useOnDemand(loadDrawer);
  const openDrawer = () => {
    setDrawerOpen(true);
    loadDrawerNow();
  };
  const { setSentinel, past: scrolledPast } = useScrolledPast();
  const inactive = gate.access === "inactive";
  const name = gate.session.fullName ?? gate.session.email;
  const menuButtonClass = "grid size-11 place-items-center rounded-full text-fg hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring";
  const menuButton = (
    <button type="button" aria-label="Open menu" className={menuButtonClass}>
      <Menu aria-hidden className="size-6" />
    </button>
  );
  // Before the drawer has loaded: the same button, which loads it and opens it.
  const idleMenuButton = (busy: boolean) => (
    <button
      type="button"
      aria-label="Open menu"
      aria-haspopup="dialog"
      aria-expanded={false}
      aria-busy={busy || undefined}
      className={menuButtonClass}
      onClick={openDrawer}
    >
      <Menu aria-hidden className="size-6" />
    </button>
  );

  return (
    <div className="member-canvas min-h-dvh bg-bg text-fg">
      <a href="#main" className="sr-only rounded-full bg-fg px-4 py-2 text-app-body-sm text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70">
        Skip to content
      </a>
      <div
        className={cn(
          "relative mx-auto flex min-h-dvh max-w-120 flex-col transition-[scale,filter] duration-400 ease-out motion-reduce:transition-none",
          // The app recedes behind the open drawer (COMPONENT-SYSTEM § AppDrawer); reduced motion: no scale.
          drawerOpen && drawer.status === "ready" && "scale-96 blur-sm motion-reduce:scale-100",
        )}
      >
        <span ref={setSentinel} aria-hidden className="absolute top-0 h-px w-full" />
        <header
          className={cn(
            "sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center gap-1 border-b px-2 pt-[env(safe-area-inset-top)] transition-colors duration-150",
            scrolledPast ? "glass border-border" : "border-transparent",
          )}
        >
          {drawer.status === "ready" ? (
            <drawer.value
              open={drawerOpen}
              onOpenChange={setDrawerOpen}
              groups={inactive ? [] : drawerGroups}
              pathname={pathname}
              name={name}
              onSignOut={() => void gate.signOut()}
              trigger={menuButton}
            />
          ) : (
            idleMenuButton(drawer.status === "loading")
          )}
          <p className="min-w-0 flex-1 truncate px-1 text-app-heading">{inactive ? "Account" : memberTitleFor(pathname)}</p>
          {!inactive && (
            <span role="img" aria-label="Notifications, not built yet" className="grid size-11 place-items-center rounded-full text-fg-muted opacity-50">
              <Bell aria-hidden className="size-6" />
            </span>
          )}
        </header>
        {drawer.status === "error" && (
          <div role="alert" className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-[1rem] bg-surface px-4 py-3 text-app-body-sm">
            <span>The menu couldn&apos;t load. Check your connection.</span>
            <button type="button" onClick={openDrawer} className="shrink-0 rounded-full px-3 py-1.5 text-accent-text hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-ring">
              Try again
            </button>
          </div>
        )}

        <main id="main" tabIndex={-1} className={cn("flex-1 px-4 pt-2 outline-none", inactive ? "pb-8" : "pb-[calc(6.5rem+env(safe-area-inset-bottom))]")}>
          <RebuildNoticeSlot surface="app" className="mb-4" />
          {inactive ? <InactiveNotice /> : children}
          <div className="mt-10">
            <DemoBadge />
          </div>
        </main>
      </div>

      {!inactive && <MemberBottomNav tabs={memberTabs} pathname={pathname} />}
    </div>
  );
}

/** True once the page has scrolled past the top, for the top bar's glass (no scroll listener). */
function useScrolledPast() {
  const [sentinel, setSentinel] = useState<HTMLSpanElement | null>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!sentinel) return;
    const observer = new IntersectionObserver(([entry]) => setPast(!entry!.isIntersecting));
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sentinel]);
  return { setSentinel, past };
}

function InactiveNotice() {
  return (
    <section aria-labelledby="inactive-title" className="rounded-lg bg-surface p-6 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-subtle text-accent-text">
        <UserX aria-hidden className="size-5" />
      </span>
      <h1 id="inactive-title" className="mt-4 text-app-heading">
        Your account is inactive
      </h1>
      <p className="mt-2 text-app-body-sm text-fg-muted">Your membership record at the gym is inactive, so the app is paused. Please speak to reception to reactivate it.</p>
    </section>
  );
}
