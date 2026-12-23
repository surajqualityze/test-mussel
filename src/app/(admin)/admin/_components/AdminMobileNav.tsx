"use client";

import { Dialog } from "radix-ui";
import { AdminBrand, AdminNavList } from "./AdminNavList";
import type { AdminNavGroup } from "./nav";

/**
 * Phones (< 768 px): the sidebar as an off-canvas sheet (RESPONSIVE-DESIGN § Admin). Radix Dialog
 * traps focus, closes on Escape and returns focus to the menu button.
 */
export function AdminMobileNav({
  owner,
  open,
  onOpenChange,
  groups,
  pathname,
  trigger,
}: {
  owner: boolean;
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
            className="fixed inset-y-2 start-2 z-50 flex w-[min(272px,calc(100vw-88px))] flex-col gap-4 rounded-[20px] border border-border bg-(--admin-modal) pt-5 text-fg shadow-(--admin-navigation) backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none"
          >
            <Dialog.Title className="sr-only">Admin menu</Dialog.Title>
            <Dialog.Close aria-label="Close menu" className="absolute start-full top-3 ms-4 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-xs font-medium pointer-coarse:min-h-11">Close</Dialog.Close>
            <AdminBrand owner={owner} compact={false} />
            <AdminNavList groups={groups} pathname={pathname} compact={false} onNavigate={() => onOpenChange(false)} />
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
