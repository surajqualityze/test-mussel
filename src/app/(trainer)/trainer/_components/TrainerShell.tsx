"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SessionGate, type Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { cn } from "@/lib/utils";
import { LoadError, PortalProvider, usePortalState } from "./portal";
import { Btn, Card, Cta, Icon, IconDisc, Skeleton, StateCard, type TrainerIconName } from "./ui/base";

// Only the first visit and closed accounts need these, so they stay out of the portal's first load.
const Setup = dynamic(() => import("./Setup").then((m) => m.Setup), { loading: () => <Skeleton /> });
const AccountState = dynamic(() => import("./AccountState").then((m) => m.AccountState), { loading: () => <Skeleton /> });

const tabs: readonly { href: string; label: string; icon: TrainerIconName; also: readonly string[] }[] = [
  { href: "/trainer", label: "Home", icon: "home", also: ["/trainer/qr"] },
  { href: "/trainer/clients", label: "Clients", icon: "group", also: ["/trainer/packages"] },
  { href: "/trainer/schedule", label: "Schedule", icon: "attendance", also: ["/trainer/bookings"] },
  { href: "/trainer/workouts", label: "Workouts", icon: "workouts", also: [] },
  { href: "/trainer/profile", label: "Profile", icon: "profile", also: ["/trainer/notifications", "/trainer/attendance", "/trainer/settings", "/trainer/help", "/trainer/messages"] },
];
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** The trainer gate (C-84), then the portal frame: a tab bar on phones and portrait tablets, a side rail from 1024 px. */
export function TrainerShell({ children }: { children: ReactNode }) {
  return (
    <SessionGate surface="trainer" rules={[]} holdExpired recovery={(kind, retry, href) => <Recovery kind={kind} retry={retry} href={href} />} frame={(gate, page) => <PortalProvider gate={gate}><Frame gate={gate}>{page}</Frame></PortalProvider>}>
      {children}
    </SessionGate>
  );
}

function Frame({ gate, children }: { gate: Gate; children: ReactNode }) {
  const pathname = usePathname();
  const query = usePortalState()?.query;
  const view = query?.status === "ready" ? query.data : null;

  // Closed by default: no page mounts until the service has answered that the owner approved this account.
  if (!view) return <Column>{query?.status === "error" ? query.failure.code === "FORBIDDEN" ? <NoAccess signOut={() => void gate.signOut()} /> : <LoadError retry={query.retry} /> : <Skeleton />}</Column>;
  if (view.status === "setup_incomplete") return <Column><Setup gate={gate} view={view} /></Column>;
  // A pending trainer can still edit and preview their own profile; the other closed states see only their card.
  if (view.status !== "active" && !(view.status === "pending_approval" && ["/trainer/profile/edit", "/trainer/profile/preview"].includes(pathname))) return <Column><AccountState gate={gate} view={view} /></Column>;

  // Figma hides the navigation on the shift pass (phones) and in a live session.
  const live = under(pathname, "/trainer/workouts/live");
  const pass = pathname === "/trainer/qr";
  return (
    <>
      <a href="#content" className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      {!live && view.status === "active" && <Nav pathname={pathname} hideTabs={pass} />}
      <main id="content" tabIndex={-1} className={cn("mx-auto w-full max-w-[1440px] px-4 pt-[max(1rem,env(safe-area-inset-top))] outline-none md:px-8 md:pt-8 lg:pt-6", live ? "pb-10 lg:px-6" : cn("lg:pr-6 lg:pb-10 lg:pl-[120px] xl:pr-12", pass ? "pb-10" : "pb-[calc(8rem+env(safe-area-inset-bottom))]"))}>
        {children}
        {/* AC-FDS-03: every signed-in screen says it shows demo data. */}
        <div className="mt-6 flex justify-center lg:justify-start"><DemoBadge /></div>
      </main>
    </>
  );
}

const NoAccess = ({ signOut }: { signOut: () => void }) => (
  <StateCard heading="h1" icon="lock" tone="danger" title="This account can’t open the portal" actions={<Btn onClick={signOut}>Sign out</Btn>}><p>The gym owner has no approved trainer record for it. Contact the gym owner.</p></StateCard>
);

const Column = ({ children }: { children: ReactNode }) => <main className="mx-auto w-full max-w-[425px] space-y-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 md:pt-16">{children}<div className="flex justify-center pt-2"><DemoBadge /></div></main>;

function Nav({ pathname, hideTabs }: { pathname: string; hideTabs: boolean }) {
  return (
    <nav
      aria-label="Trainer portal"
      className={cn(
        "fixed inset-x-4 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-40 mx-auto flex h-16 max-w-[425px] gap-0.5 rounded-full border border-border-strong bg-surface-glass p-1.5 shadow-glass-strong backdrop-blur-[40px]",
        "lg:inset-x-auto lg:top-6 lg:bottom-auto lg:left-4 lg:mx-0 lg:h-auto lg:w-[82px] lg:flex-col lg:gap-1.5 lg:rounded-[32px] lg:px-2 lg:py-4 min-[1440px]:left-[max(1rem,calc((100vw-1440px)/2+1rem))]",
        hideTabs && "max-lg:hidden",
      )}
    >
      {tabs.map((t) => {
        const on = t.href === "/trainer" ? pathname === t.href || t.also.some((a) => under(pathname, a)) : [t.href, ...t.also].some((a) => under(pathname, a));
        return (
          <Link key={t.href} href={t.href} aria-current={pathname === t.href ? "page" : on ? "true" : undefined} className={cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[12px] leading-[1.3] outline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring lg:h-[62px] lg:flex-none lg:gap-1 lg:rounded-[20px]", on ? "bg-accent font-semibold text-accent-fg lg:font-normal" : "text-fg-muted hover:bg-surface hover:text-fg")}>
            <Icon name={t.icon} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Recovery({ kind, retry, href }: { kind: "unavailable" | "login" | "expired"; retry: (() => void) | undefined; href: string | undefined }) {
  if (kind === "login") return <main className="grid min-h-dvh place-items-center p-6"><p role="status" className="text-glass-note text-fg-muted">Taking you to sign in…</p></main>;
  if (kind === "unavailable") return <main className="mx-auto grid min-h-dvh max-w-[425px] content-center p-4"><StateCard heading="h1" icon="offline" tone="danger" title="The portal couldn’t finish loading" actions={<Btn onClick={() => retry?.()}>Try again</Btn>}><p>Check your connection, then try again.</p></StateCard></main>;
  return (
    <main className="grid min-h-dvh place-items-center bg-overlay p-4">
      <Card role="alertdialog" aria-labelledby="expired" className="flex w-full max-w-[345px] flex-col gap-3 rounded-[28px] bg-sheet p-[22px] pt-6 shadow-glass">
        <IconDisc name="timer" size={52} />
        <h1 id="expired" className="text-glass-heading">Session expired</h1>
        <p className="text-glass-lead text-fg-muted">For your clients’ privacy you were signed out after a period of inactivity. Sign in again to continue; nothing you saved was lost.</p>
        <Cta href={href ?? "/trainer/login"}>Sign in again</Cta>
      </Card>
    </main>
  );
}
