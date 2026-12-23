"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Pill, type Tone } from "../(shell)/desk";
import { primary, secondary } from "../(shell)/members/controls";

const kinds = {
  forbidden: ["warning", "Access restricted", "403", "You don’t have access to this page", "Your staff role doesn’t include this area. The gym owner can change roles in Staff & permissions."],
  missing: ["info", "Page not found", "404", "This page doesn’t exist", "The link may be out of date, or the record may have been removed."],
  failed: ["danger", "Server error", "500", "Something went wrong", "We couldn’t complete the request. Nothing was changed. Try again, or return to the dashboard."],
  unavailable: ["warning", "Temporarily unavailable", "503", "Admin is temporarily unavailable", "We may be carrying out maintenance or recovering from an outage. Members can still show their pass at the desk."],
  offline: ["danger", "No connection", "Offline", "You’re offline", "Check the desk’s internet connection. We’ll retry automatically when it’s back."],
  expired: ["info", "Session expired", "00:00", "Your session has expired", "For security, admin sessions end after a period of inactivity. Sign in again to return to this page."],
} as const satisfies Record<string, readonly [Tone, string, string, string, string]>;

/** The admin status pages (Figma 200:7754…7876). `full` fills the window outside the shell. */
export function AdminStatus({ kind, home = "/admin", retry, href, reference, full = false }: {
  kind: keyof typeof kinds;
  home?: string;
  retry?: () => void;
  href?: string;
  reference?: string;
  full?: boolean;
}) {
  const router = useRouter();
  const [tone, tag, code, heading, text] = kinds[kind];
  const note =
    kind === "failed" && reference ? ["Reference", reference + " · include it when you report the problem"]
    : kind === "expired" ? ["What happens to unsaved work", "Saved records are kept. A form you hadn’t submitted may need to be entered again."]
    : kind === "offline" ? ["Unsaved work", "Forms you were filling in stay on screen until you reconnect. Nothing is submitted while offline."]
    : null;
  return (
    <section
      role={kind === "forbidden" || kind === "missing" ? undefined : "alert"}
      aria-labelledby="status-title"
      className={"grid place-items-center px-4 py-10 text-center text-adm-body text-fg " + (full ? "min-h-dvh bg-bg" : "min-h-[calc(100dvh-220px)]")}
    >
      <div className="grid max-w-lg justify-items-center gap-4">
        <span className="uppercase">
          <Pill tone={tone} dot>{tag}</Pill>
        </span>
        <p aria-hidden className="flex items-center gap-4 text-[80px] leading-none font-semibold tracking-[-4px] max-sm:text-6xl">
          {code}
          <span className="size-4 rounded-full bg-fg" />
        </p>
        <h1 id="status-title" className="text-adm-display">{heading}</h1>
        <p className="text-fg-muted">{text}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2.5">
          {kind === "expired" ? <Link href={href ?? "/admin/login"} className={primary}>Sign in again</Link> :
            retry ? <button type="button" className={primary} onClick={retry}>{kind === "failed" ? "Try again" : kind === "offline" ? "Retry now" : "Retry"}</button> :
            <Link href={home} className={primary}>{kind === "missing" ? "Go to dashboard" : "Return to dashboard"}</Link>}
          {kind === "missing" && <button type="button" className={secondary} onClick={() => (window.history.length > 1 ? router.back() : router.replace(home))}>Go back</button>}
          {kind === "failed" && <Link href={home} className={secondary}>Return to dashboard</Link>}
        </div>
        {note && (
          <div className="mt-2 w-full rounded-[12px] border border-border bg-surface p-4 text-start">
            <p className="font-medium">{note[0]}</p>
            <p className="text-xs text-fg-muted">{note[1]}</p>
          </div>
        )}
      </div>
    </section>
  );
}

const watch = (change: () => void) => {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
};

/** Shown above the page while the browser is offline, so a half-filled form is never replaced. */
export function OfflineNotice() {
  const online = useSyncExternalStore(watch, () => navigator.onLine, () => true);
  return online ? null : (
    <p role="alert" className="mb-4 rounded-[12px] bg-danger-bg p-3 text-adm-body text-danger">
      <strong>You’re offline.</strong> Forms stay on screen until you reconnect. Nothing is submitted while offline.
    </p>
  );
}
