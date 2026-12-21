"use client";

import { MemberStatus } from "./MemberStatus";
import { useState } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import Image from "next/image";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { SessionGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { RebuildNoticeSlot } from "@/features/demo/components/RebuildNoticeSlot";
import { useMe } from "@/features/member/data";
import { useOnDemand } from "@/lib/use-on-demand";
import { cn } from "@/lib/utils";
import { launcherClass, MemberDock, NavigationIcon } from "./MemberDock";
import { memberTitleFor } from "./nav";

// Loaded on the launcher's first press, so Radix Dialog and the menu's icons aren't in the app's
// first JavaScript (C-63).
const FirstVisit = dynamic(() => import("./FirstVisit"), { loading: () => <p role="status">Loading your account…</p> });
const loadMenu = () => import("./MemberMenu").then((m) => m.MemberMenu);

/** The member shell: the session gate, then the frame around the page. */
export function MemberShell({ children, photo, homePhoto }: { homePhoto: string; photo: string; children: React.ReactNode }) {
  return (
    <SessionGate surface="app" rules={[]} recovery={(kind, retry, href) => <MemberStatus kind={kind} retry={retry} href={href} />} frame={(gate, page) => <MemberFrame homePhoto={homePhoto} gate={gate} photo={photo}>{page}</MemberFrame>}>
      {children}
    </SessionGate>
  );
}

/**
 * The member frame (F5, Figma 20:1161): the page, and the floating glass dock that opens the
 * member menu. Home (Figma 142:5641) is full-bleed White Glass with its own top row; the other
 * screens keep their column and a title until their own Figma frames are built. An inactive
 * member sees only the notice and can sign out (AU-3, C-53 D7).
 */
function MemberFrame({ gate, children, photo, homePhoto }: { homePhoto: string; photo: string; gate: Gate; children: React.ReactNode }) {
  const pathname = usePathname();
  const glass = pathname === "/app/training" || pathname === "/app/streaks" || pathname === "/app/progress" || pathname === "/app/insights" || pathname.startsWith("/app/membership") || pathname === "/app/qr" || pathname === "/app/attendance" || pathname === "/app/library" || pathname.startsWith("/app/workout") || pathname === "/app/schedule" || pathname === "/app/history" || pathname === "/app" || pathname.startsWith("/app/profile") || pathname === "/app/notifications" || pathname.startsWith("/app/settings") || pathname.startsWith("/app/help");
  // The menu is open on the page it was opened on, so any navigation (a link, back or forward)
  // closes it without an effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menuOpen = openOn === pathname;
  const setMenuOpen = (open: boolean) => setOpenOn(open ? pathname : null);
  // Loaded on the first press, then kept mounted. A failed download shows "Try again".
  const [menu, loadMenuNow] = useOnDemand(loadMenu);
  const openMenu = () => {
    setMenuOpen(true);
    loadMenuNow();
  };
  const inactive = gate.access === "inactive";
  const me = useMe(gate.session.gymId, menu.status !== "idle" && !inactive);
  const name = gate.session.fullName ?? gate.session.email;

  if (gate.access === "forbidden") return <MemberStatus kind="forbidden" />;
  if (inactive) {
    return (
      <main data-surface="glass" className="relative isolate min-h-dvh font-glass text-fg">
        <MemberAuthBackdrop photo={photo} />
        <section className="mx-auto flex max-w-[425px] flex-col items-center gap-5 px-4 pt-[min(210px,25dvh)] pb-10 text-center">
          <span className="grid size-[88px] place-items-center rounded-full bg-warning-bg">
            <Image alt="" src="/images/member/auth/inactive.svg" width={36} height={36} />
          </span>
          <h1 className="text-glass-title">Account <span className="font-semibold">inactive</span></h1>
          <p className="text-glass-body text-fg-muted">Your membership account is inactive. Contact reception to reactivate it.</p>
          <button type="button" onClick={() => void gate.signOut()} className="h-[52px] w-full cursor-pointer rounded-full border border-border bg-surface-raised text-glass-body font-medium backdrop-blur-[12px]">
            Sign out
          </button>
        </section>
        <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4"><DemoBadge /></div>
      </main>
    );
  }

  if (gate.session.onboarding && gate.session.onboarding !== "welcome" && gate.session.onboarding !== "skipped") {
    return <FirstVisit gate={gate} photo={photo} homePhoto={homePhoto} />;
  }

  const launcherIcon = <NavigationIcon name="open" />;
  const launcher = (
    <button type="button" aria-label="Open menu" className={launcherClass}>
      {launcherIcon}
    </button>
  );
  // Before the menu has loaded: the same key, which loads it and opens it.
  const idleLauncher = (busy: boolean) => (
    <button type="button" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={false} aria-busy={busy || undefined} className={launcherClass} onClick={openMenu}>
      {launcherIcon}
    </button>
  );

  return (
    <div data-surface={glass ? "glass" : "member"} className={cn("relative min-h-dvh bg-bg text-fg [@media(max-height:500px)]:has-[main_input:focus,main_textarea:focus]:[&>nav]:hidden", glass ? "isolate overflow-x-clip font-glass" : "member-canvas")}>
      <a href="#main" className="sr-only rounded-full bg-fg px-4 py-2 text-app-body-sm text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-70">
        Skip to content
      </a>
      <div className={cn("relative mx-auto flex min-h-dvh flex-col", !glass && "max-w-120")}>
        {!glass && (
          <header className="flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center px-4 pt-[env(safe-area-inset-top)]">
            <p className="min-w-0 flex-1 truncate text-app-heading">{memberTitleFor(pathname)}</p>
          </header>
        )}
        {menu.status === "error" && (
          <div role="alert" className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 mx-auto flex max-w-120 items-center justify-between gap-3 rounded-[1rem] bg-surface-raised px-4 py-3 text-app-body-sm text-fg shadow-md backdrop-blur-md">
            <span>The menu couldn&apos;t load. Check your connection.</span>
            <button type="button" onClick={openMenu} className="shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-accent-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring">
              Try again
            </button>
          </div>
        )}

        <main id="main" tabIndex={-1} className={cn("flex-1 outline-none [&_:focus]:scroll-mb-[calc(7.5rem+env(safe-area-inset-bottom))]", !glass && "px-4 pt-2", "pb-[calc(7.5rem+env(safe-area-inset-bottom))]")}>
          <RebuildNoticeSlot surface="app" className={cn("mb-4", glass && "mx-auto max-w-280 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-6 lg:px-8")} />
          {children}
          <div className={cn("mt-10", glass && "mx-auto max-w-280 px-4 md:px-6 lg:px-8")}>
            <DemoBadge />
          </div>
        </main>
      </div>

      <MemberDock
        pathname={pathname}
        launcher={
          menu.status === "ready" ? (
            <menu.value
              open={menuOpen}
              onOpenChange={setMenuOpen}
              pathname={pathname}
              name={name}
              memberCode={me.status === "ready" ? me.data.memberCode : null}
              onSignOut={() => void gate.signOut()}
              trigger={launcher}
            />
          ) : (
            idleLauncher(menu.status === "loading")
          )
        }
      />
    </div>
  );
}
