"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { systemStates } from "@/content/site/system-states";
import { SiteButton, buttonClass } from "../SiteButton";
import { SystemState } from "./SystemState";

/** The offline screen. `resume` runs on Retry with a connection, and by itself when it returns. */
export function OfflineState({ resume, failed = false, onStillOffline, footer }: { resume: () => void; failed?: boolean; onStillOffline: () => void; footer: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector("h1")?.focus();
  }, []);
  useEffect(() => {
    window.addEventListener("online", resume);
    return () => window.removeEventListener("online", resume);
  }, [resume]);
  return (
    <div ref={ref}>
      <SystemState
        state={systemStates.offline}
        actions={
          <>
            <button type="button" className={buttonClass("dark")} onClick={() => (navigator.onLine ? resume() : onStillOffline())}>
              Retry
            </button>
            <SiteButton href="/">Go home</SiteButton>
            <p role="status" className={failed ? "self-center text-body-sm text-danger" : "sr-only"}>
              {failed && "Still no connection."}
            </p>
          </>
        }
        help={
          <SiteButton href="/help" tone="link">
            Troubleshooting tips
          </SiteButton>
        }
        footer={footer}
      />
    </div>
  );
}

/** /errors/offline: opened by address, so there is no page to go back to and it resumes at home. */
export function OfflinePage({ footer }: { footer: React.ReactNode }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  return <OfflineState resume={() => router.push("/")} failed={failed} onStillOffline={() => setFailed(true)} footer={footer} />;
}

/**
 * Website pages while offline: following a link shows the offline screen instead of a failed load.
 * The page underneath stays mounted, so a half-written form is still there if the visitor goes back,
 * and the link is followed as soon as the connection returns.
 * shortcut: a full reload while offline still gets the browser's own page; that needs a service worker.
 */
export function OfflineGuard({ footer, children }: { footer: React.ReactNode; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [blocked, setBlocked] = useState<{ from: string; href: string; tries: number } | null>(null);
  const active = blocked?.from === pathname ? blocked : null;

  function hold(event: React.MouseEvent) {
    if (navigator.onLine || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || link.origin !== window.location.origin || (link.target && link.target !== "_self")) return;
    if (!active && link.hash && link.pathname === pathname) return; // a jump within this page needs no network
    event.preventDefault();
    event.stopPropagation();
    setBlocked({ from: pathname, href: link.pathname + link.search + link.hash, tries: active ? active.tries + 1 : 0 });
  }

  return (
    // The links inside are the controls; this only catches their clicks on the way down.
    <div onClickCapture={hold}>
      <div hidden={active !== null}>{children}</div>
      {active && (
        <OfflineState
          resume={() => {
            setBlocked(null);
            if (active.href !== pathname) router.push(active.href);
          }}
          failed={active.tries > 0}
          onStillOffline={() => setBlocked({ ...active, tries: active.tries + 1 })}
          footer={footer}
        />
      )}
    </div>
  );
}
