"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import type { Gate } from "@/features/auth/components/SessionGate";
import { AdminMobileNav } from "./AdminMobileNav";
import { adminTitleFor, type AdminNavGroup } from "./nav";

const roleLabel = { owner: "Owner", receptionist: "Receptionist", trainer: "Trainer" } as const;

/**
 * Sticky glass top bar (COMPONENT-SYSTEM § AdminTopBar): page title, theme toggle, profile menu.
 * shortcut: no ⌘K palette or notifications yet; they arrive with the features they search and report.
 */
export function AdminTopBar({ gate, groups }: { gate: Gate; groups: AdminNavGroup[] }) {
  const pathname = usePathname();
  const { session, signOut } = gate;
  const [menuOpen, setMenuOpen] = useState(false);
  const name = session.fullName ?? session.email;
  const roles = session.staffRoles.map((r) => roleLabel[r]).join(", ");

  return (
    <header className="glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border px-4 sm:px-6 lg:px-8">
      <AdminMobileNav
        open={menuOpen}
        onOpenChange={setMenuOpen}
        groups={groups}
        pathname={pathname}
        trigger={
          <button
            type="button"
            aria-label="Open menu"
            className="grid size-10 shrink-0 place-items-center rounded-sm text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring md:hidden pointer-coarse:size-11"
          >
            <Menu aria-hidden className="size-5" />
          </button>
        }
      />

      <p className="min-w-0 flex-1 truncate text-adm-section">{adminTitleFor(pathname)}</p>

      <ThemeToggle />

      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={`Account: ${name}`}
          className="flex h-10 items-center gap-2 rounded-full border border-border bg-surface ps-1 pe-2 text-adm-body-sm text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:h-11"
        >
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-accent text-label text-accent-fg">
            {name.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden max-w-40 truncate lg:inline">{name}</span>
          <ChevronDown aria-hidden className="size-4 text-fg-muted" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          {/* The portal leaves the admin scope; re-enter it for admin tokens and theme. */}
          <div data-surface="admin" className="contents">
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-40 w-64 rounded-md border border-border bg-surface-raised p-1.5 text-adm-body-sm text-fg shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
          >
            <div className="px-2.5 py-2">
              <p className="truncate font-medium">{name}</p>
              <p className="truncate text-fg-muted">{roles}</p>
            </div>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              onSelect={() => void signOut()}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-sm px-2.5 outline-none data-highlighted:bg-bg-subtle"
            >
              <LogOut aria-hidden className="size-4" />
              Sign out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
          </div>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}
