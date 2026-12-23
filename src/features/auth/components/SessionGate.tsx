"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { PermissionKey } from "@/lib/permissions/keys";
import type { Session } from "@/types/domain/identity";
import { accessFor, loginHref, type RouteRule, type Surface } from "../access";
import { signOut as signOutCommand, usePermissions, useSession } from "../data";
import { replaceTo } from "../navigate";
import { useGymClock } from "@/features/member/data";

export interface Gate {
  session: Session;
  permissions: readonly PermissionKey[];
  /** What the shell shows in its content area for the current path. */
  access: "allow" | "forbidden" | "inactive";
  /** Signs out on this device and loads the sign-in page. */
  signOut: () => Promise<void>;
}

const GateContext = createContext<Gate | null>(null);

/**
 * The signed-in user for page content inside a shell. Null only while the gate is still checking,
 * when the page renders hidden (so Next.js can prerender and validate it).
 */
export function useGate(): Gate | null {
  return use(GateContext);
}

/**
 * Coarse client-side gating for a shell (AUTHENTICATION §7a): `/admin/*` for owner and reception,
 * `/trainer/*` for trainers, `/app/*` for members. Hydration-safe: the server and first client render show the checking state, and the
 * browser session is read only after mount. `src/proxy.ts` can't read the demo session, so it does
 * no auth work in Phase 1A. This shapes the UI only; it protects nothing (C-36).
 *
 * The page (`children`) is always rendered, hidden while checking, because Next.js validates every
 * segment for instant navigation (cacheComponents) and a dropped segment can't be validated.
 * `frame` draws the shell around the page once the user is allowed in.
 */
export function SessionGate({
  surface,
  rules,
  recovery,
  holdExpired,
  status,
  frame,
  children,
}: {
  surface: Surface;
  rules: readonly RouteRule[];
  recovery?: (reason: "unavailable" | "login" | "expired", retry?: () => void, href?: string) => React.ReactNode;
  /** Keep the "expired" recovery on screen until the user chooses to sign in again, instead of redirecting at once. */
  holdExpired?: boolean;
  /** Full-page states: the session reached its idle limit (not a sign-out), or the app didn't load. */
  status?: (kind: "expired" | "unavailable", action: { href?: string; retry?: () => void }) => React.ReactNode;
  frame: (gate: Gate, page: React.ReactNode) => React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const sessionState = useSession();
  const session = sessionState.status === "ready" ? sessionState.session : null;
  const permissionsState = usePermissions(session);
  const [signingOut, setSigningOut] = useState(false);

  const [wasSignedIn, setWasSignedIn] = useState(false);
  if (recovery && session && !wasSignedIn) setWasSignedIn(true);
  const ready = sessionState.status === "ready" && permissionsState.status === "ready";
  const permissions = permissionsState.status === "ready" ? permissionsState.permissions : null;
  // Only reached after mount (the session is "loading" on the server), so `window` is safe here.
  const verdict = ready ? accessFor({ surface, path: pathname, search: window.location.search, session, permissions: permissions ?? [], rules }) : null;
  const redirectTo = verdict?.kind === "redirect" ? verdict.to : null;
  const [expiry, setExpiry] = useState<string | null>(null);
  if (status && session && session.expiresAt !== expiry) setExpiry(session.expiresAt);
  const clock = useGymClock();
  const idledOut = !!status && !!redirectTo && !session && !!expiry && !!clock && clock.now >= expiry;
  const kind = verdict?.kind ?? null;
  const expired = !!holdExpired && wasSignedIn && !session;

  useEffect(() => {
    // After "Sign out" the button sends the user to the sign-in screen itself, without a `next`.
    if (redirectTo && !signingOut && !idledOut && !expired) replaceTo(router, redirectTo);
  }, [redirectTo, signingOut, idledOut, expired, router]);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    await signOutCommand();
    // A full page load: nothing from the signed-out user's screens stays in memory.
    window.location.replace(loginHref(surface));
  }, [surface]);

  const gate = useMemo<Gate | null>(
    () => (session && permissions && kind && kind !== "redirect" ? { session, permissions, access: kind, signOut } : null),
    [session, permissions, kind, signOut],
  );

  if (sessionState.status === "error") {
    if (status) return <>{status("unavailable", { retry: sessionState.retry })}<div hidden>{children}</div></>;
    if (recovery) return <>{recovery("unavailable", sessionState.retry)}<div hidden>{children}</div></>;
    // The demo runtime didn't download (C-63). Nothing retries on its own; "Try again" reuses the
    // shared loader, and the normal sign-in check carries on once it arrives.
    return (
      <>
        <div className="grid min-h-dvh place-items-center bg-bg p-6">
          <div role="alert" className="max-w-sm space-y-4 text-center">
            <p className="text-adm-body text-fg">The app couldn&apos;t finish loading.</p>
            <p className="text-adm-body-sm text-fg-muted">Check your connection, then try again.</p>
            <Button onClick={sessionState.retry}>Try again</Button>
          </div>
        </div>
        <div hidden>{children}</div>
      </>
    );
  }

  if (idledOut && !signingOut) {
    return <>{status("expired", { href: redirectTo })}<div hidden>{children}</div></>;
  }
  if (recovery && redirectTo && !session && !signingOut) {
    return <>{recovery(wasSignedIn ? "expired" : "login", undefined, redirectTo)}<div hidden>{children}</div></>;
  }
  if (!gate) {
    return (
      <>
        <GateMessage>{kind === "redirect" ? "Taking you to the right place…" : "Checking sign-in…"}</GateMessage>
        <div hidden>{children}</div>
      </>
    );
  }
  return <GateContext value={gate}>{frame(gate, children)}</GateContext>;
}

/**
 * The full-screen line shown while sign-in is checked. Also the Suspense fallback for shells over
 * routes with dynamic segments, whose pathname is only known at request time (cacheComponents).
 */
export function GateMessage({ children = "Checking sign-in…" }: { children?: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg p-6">
      <p role="status" className="text-adm-body-sm text-fg-muted">
        {children}
      </p>
    </div>
  );
}
