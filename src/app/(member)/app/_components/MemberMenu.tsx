"use client";

import Link from "next/link";
import { Dialog } from "radix-ui";
import { BookOpen, History, LogOut, SlidersHorizontal, Trophy, UserCheck, X, type LucideIcon } from "lucide-react";
import { plusJakarta } from "@/lib/fonts/plus-jakarta";
import { cn } from "@/lib/utils";
import { DockBar, dockPosition, launcherClass } from "./MemberDock";
import { isWithin, memberDestinations, memberLinks } from "./nav";

/** Secondary row icons by route (Figma 20:597). Here, not in nav.ts, so they load with the menu (C-63). */
const linkIcons: Record<string, LucideIcon> = {
  "/app/training": UserCheck,
  "/app/library": BookOpen,
  "/app/history": History,
  "/app/streaks": Trophy,
  "/app/settings": SlidersHorizontal,
};

const row = "flex h-11 items-center gap-2.5 rounded-[14px] border ps-2.5 pe-3 text-glass-label backdrop-blur-[6px] transition-colors duration-150";

/**
 * The expanded member menu (Figma 20:1161, State=Open; 20:597): a frosted panel of six
 * destinations and five links above the dock, over a navy scrim. Radix Dialog traps focus, closes
 * on Escape and returns focus to the launcher; the page behind is inert and doesn't scroll. A tap
 * on the scrim, the close key or any link closes it. Reduced motion: no slide, no scale. The shell
 * loads it on the launcher's first press (C-63), so Radix Dialog isn't in the app's first JavaScript.
 */
export function MemberMenu({
  open,
  onOpenChange,
  pathname,
  name,
  memberCode,
  onSignOut,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  name: string;
  memberCode: string | null;
  onSignOut: () => void;
  /** The dock's launcher: a Radix trigger, so focus returns to it when the menu closes. */
  trigger: React.ReactElement;
}) {
  const close = () => onOpenChange(false);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        {/* The portal leaves the member scope, so the menu re-enters it for the glass tokens and font. */}
        <div data-surface="glass" className={cn(plusJakarta.variable, "contents font-glass")}>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2.5px] duration-350 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 text-fg outline-none">
            {/* The scrim: the whole screen behind the panel closes the menu (Figma: tap scrim to dismiss). */}
            <div aria-hidden className="absolute inset-0" onClick={close} />
            <div className="pointer-events-none absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.25rem+4rem+1rem)] flex justify-center px-4">
              {/* Figma 20:597 tints this panel 35 % white; over the navy overlay that leaves white labels near 3.3:1. 20 % keeps them above 4.5:1 (WCAG AA wins, D-F5-3). */}
              <section className="pointer-events-auto flex max-h-[calc(100dvh-env(safe-area-inset-bottom)-7.5rem)] w-full max-w-[22.5625rem] flex-col gap-4 overflow-y-auto rounded-[32px] border border-border-strong bg-glass-float px-[1.125rem] pt-5 pb-[1.125rem] shadow-glass-strong backdrop-blur-[12px] duration-350 ease-out-quart animate-in fade-in-0 slide-in-from-bottom-6 zoom-in-95 motion-reduce:animate-none">
                <header className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Dialog.Title className="truncate text-glass-label">{name}</Dialog.Title>
                    {memberCode && <p className="text-glass-caption text-fg-muted">{memberCode}</p>}
                  </div>
                  <p className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent-fg py-1.5 ps-2.5 pe-3 text-glass-caption">
                    <span aria-hidden className="size-[7px] rounded-full bg-live shadow-live" />
                    Active
                  </p>
                </header>

                <nav aria-label="Menu" className="flex flex-col gap-4">
                  <ul className="grid grid-cols-3 gap-2">
                    {memberDestinations.map(({ label, href, icon: Icon }) => {
                      const current = isWithin(pathname, href);
                      return (
                        <li key={href}>
                          <Link
                            href={href}
                            aria-current={current ? "page" : undefined}
                            onClick={close}
                            className={cn(
                              "flex h-[5.75rem] flex-col items-center justify-center gap-2 rounded-[22px] border backdrop-blur-[6px] transition-colors duration-150",
                              current ? "border-border-selected bg-glass-selected shadow-glass-selected" : "border-border bg-surface hover:bg-surface-raised",
                            )}
                          >
                            <span className={cn("grid size-11 place-items-center rounded-full", current ? "bg-accent text-accent-fg" : "border border-border bg-surface")}>
                              <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                            </span>
                            <span className={cn("text-glass-caption", current ? "font-semibold text-fg" : "text-fg-muted")}>{label}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <div aria-hidden className="h-px bg-linear-to-r from-transparent via-border-strong to-transparent" />
                  <ul className="flex flex-col gap-1">
                    {memberLinks.map(({ label, href }) => {
                      const Icon = linkIcons[href] ?? BookOpen;
                      const current = isWithin(pathname, href);
                      return (
                        <li key={href}>
                          <Link
                            href={href}
                            aria-current={current ? "page" : undefined}
                            onClick={close}
                            className={cn(row, current ? "border-border-selected bg-glass-selected" : "border-border bg-surface hover:bg-surface-raised")}
                          >
                            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
                            {label}
                          </Link>
                        </li>
                      );
                    })}
                    <li>
                      {/* Not in Figma 20:597: kept so a member can always sign out (F5 deviation D-F5-2). */}
                      <button type="button" onClick={onSignOut} className={cn(row, "w-full cursor-pointer border-border bg-surface text-start hover:bg-surface-raised")}>
                        <LogOut aria-hidden className="size-5" strokeWidth={1.75} />
                        Sign out
                      </button>
                    </li>
                  </ul>
                </nav>
              </section>
            </div>
            {/* The dock again, open: the launcher becomes the close key (Figma State=Open). */}
            <div className={cn(dockPosition, "pointer-events-none z-auto")}>
              <DockBar
                pathname={pathname}
                onNavigate={close}
                launcher={
                  <Dialog.Close aria-label="Close menu" className={launcherClass}>
                    <X aria-hidden className="size-5" strokeWidth={1.75} />
                  </Dialog.Close>
                }
              />
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
