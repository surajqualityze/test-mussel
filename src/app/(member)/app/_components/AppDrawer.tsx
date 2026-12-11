"use client";

import Link from "next/link";
import { Dialog } from "radix-ui";
import { Award, BellRing, CircleHelp, History, IdCard, Library, LogOut, Megaphone, Ruler, Settings, Target, Trophy, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DrawerItem } from "./nav";

/** Drawer row icons by route. Here rather than in nav.ts so they load with the drawer (C-63). */
const icons: Record<string, LucideIcon> = {
  "/app/membership": IdCard,
  "/app/library": Library,
  "/app/workout/history": History,
  "/app/progress/records": Trophy,
  "/app/progress/body": Ruler,
  "/app/achievements": Award,
  "/app/goals": Target,
  "/app/notifications": BellRing,
  "/app/announcements": Megaphone,
  "/app/settings": Settings,
  "/app/help": CircleHelp,
};

/**
 * The glass drawer (COMPONENT-SYSTEM § AppDrawer, AC-APP-04): a sheet from the left, 86% wide up
 * to 360 px. Radix Dialog traps focus, closes on Escape and returns focus to the menu button; the
 * rest of the app is inert while it is open. Reduced motion: no slide. The shell loads it on the
 * menu button's first press (C-63), so Radix Dialog isn't in the app's first JavaScript.
 */
export function AppDrawer({
  open,
  onOpenChange,
  groups,
  pathname,
  name,
  onSignOut,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: { label: string; items: DrawerItem[] }[];
  pathname: string;
  name: string;
  onSignOut: () => void;
  /** The menu button: a Radix trigger, so focus returns to it when the drawer closes. */
  trigger: React.ReactElement;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        {/* The portal leaves the member scope, so the drawer re-enters it for member tokens. */}
        <div data-surface="member" className="contents">
          <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
          <Dialog.Content
            aria-describedby={undefined}
            className="glass fixed inset-y-0 start-0 z-50 flex w-[86%] max-w-90 flex-col overflow-y-auto border-e border-border pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-fg shadow-lg duration-400 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none"
          >
            <div className="flex h-14 shrink-0 items-center justify-between ps-5 pe-2">
              <Dialog.Title className="truncate text-app-heading">{name}</Dialog.Title>
              <Dialog.Close aria-label="Close menu" className="grid size-11 place-items-center rounded-full text-fg hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring">
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>
            <nav aria-label="Menu" className="flex-1 space-y-5 px-3 py-3">
              {groups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-3 text-app-caption text-fg-muted uppercase">{group.label}</p>
                  <ul>
                    {group.items.map(({ label, href, built }) => {
                      const Icon = icons[href] ?? IdCard;
                      const row = "flex min-h-12 items-center gap-3 rounded-md px-3 text-app-body";
                      return (
                        <li key={href}>
                          {built ? (
                            <Link
                              href={href}
                              aria-current={pathname === href ? "page" : undefined}
                              onClick={() => onOpenChange(false)}
                              className={cn(row, "hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring", pathname === href && "bg-accent-subtle text-accent-text")}
                            >
                              <Icon aria-hidden className="size-5" />
                              {label}
                            </Link>
                          ) : (
                            <span aria-disabled="true" className={cn(row, "text-fg-muted")}>
                              <Icon aria-hidden className="size-5 opacity-60" />
                              <span className="min-w-0 flex-1 truncate">{label}</span>
                              <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-app-caption">Not built yet</span>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="sticky bottom-0 border-t border-border bg-surface-raised p-3">
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-app-body hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring"
              >
                <LogOut aria-hidden className="size-5" />
                Sign out
              </button>
            </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
