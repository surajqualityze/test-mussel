"use client";

import Link from "next/link";
import { QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { destinationFor, memberTitleFor } from "./nav";

/** The launcher's look (Figma 20:597 "Launcher"): a 48 px white key with a dark 20 px glyph. */
export const launcherClass =
  "grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-fg transition-transform duration-150 active:scale-95 motion-reduce:transition-none";

/**
 * The floating glass dock (Figma 20:1161, State=Closed): launcher · current section · QR. It sits
 * over the page, bottom centre, on every size; the open menu repeats it with a close key in the
 * launcher's place, so it reads as one control that expands (Figma's smart-animate pair).
 */
export function DockBar({ pathname, launcher, onNavigate }: { pathname: string; launcher: React.ReactNode; onNavigate?: () => void }) {
  const current = destinationFor(pathname);
  const Icon = current?.icon;
  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-border-strong bg-glass-float p-2 text-fg shadow-glass backdrop-blur-[10px]">
      {launcher}
      <p className="flex min-w-0 items-center gap-2 py-2.5 ps-2 pe-3 text-glass-body font-semibold">
        {Icon && <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />}
        <span className="sr-only">You are in </span>
        <span className="max-w-40 truncate">{current?.label ?? memberTitleFor(pathname)}</span>
      </p>
      <Link
        href="/app/qr"
        aria-label="Check-in QR"
        aria-current={pathname === "/app/qr" ? "page" : undefined}
        onClick={onNavigate}
        className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-accent-fg text-fg transition-transform duration-150 active:scale-95 motion-reduce:transition-none"
      >
        <QrCode aria-hidden className="size-5" strokeWidth={1.75} />
      </Link>
    </div>
  );
}

/** Where the dock floats: bottom centre, clear of the home indicator. The menu panel sits above it. */
export const dockPosition = "fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] z-40 flex justify-center px-4";

export function MemberDock({ pathname, launcher, className }: { pathname: string; launcher: React.ReactNode; className?: string }) {
  return (
    <nav aria-label="App" data-surface="glass" className={cn(dockPosition, "pointer-events-none bg-transparent font-glass", className)}>
      <DockBar pathname={pathname} launcher={launcher} />
    </nav>
  );
}
