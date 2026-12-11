"use client";

import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { Logo } from "@/components/shared/Logo";
import { AdminNavList } from "./AdminNavList";
import type { AdminNavGroup } from "./nav";

/**
 * Phones (< 768 px): the sidebar as an off-canvas sheet (RESPONSIVE-DESIGN § Admin). Radix Dialog
 * traps focus, closes on Escape and returns focus to the menu button.
 */
export function AdminMobileNav({
  open,
  onOpenChange,
  groups,
  pathname,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groups: AdminNavGroup[];
  pathname: string;
  /** The menu button: a Radix trigger, so focus returns to it when the sheet closes. */
  trigger: React.ReactElement;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        {/* The portal leaves the admin scope, so the sheet re-enters it to keep admin tokens and theme. */}
        <div data-surface="admin" className="contents">
          <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 start-0 z-50 flex w-[min(86vw,20rem)] flex-col border-e border-border bg-surface text-fg shadow-lg data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none"
          >
            <div className="flex h-16 shrink-0 items-center justify-between px-4">
              <Dialog.Title className="sr-only">Admin menu</Dialog.Title>
              <Logo href="/admin" label="MuscleHub admin home" className="text-fg" />
              <Dialog.Close
                aria-label="Close menu"
                className="grid size-11 place-items-center rounded-sm text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X aria-hidden className="size-5" />
              </Dialog.Close>
            </div>
            <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-2 pb-6 [scrollbar-width:thin]">
              <AdminNavList groups={groups} pathname={pathname} compact={false} onNavigate={() => onOpenChange(false)} />
            </nav>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
