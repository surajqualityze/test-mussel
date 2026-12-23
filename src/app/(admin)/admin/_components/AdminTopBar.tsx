"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DropdownMenu, Popover } from "radix-ui";
import { LogOut, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { markRead, useNotices } from "@/features/admin-activity/data";
import { Avatar, noticeIcon } from "../(shell)/desk";
import type { Gate } from "@/features/auth/components/SessionGate";
import { NavIcon } from "./AdminNavList";
import { AdminMobileNav } from "./AdminMobileNav";
import { adminTitleFor, type AdminNavGroup } from "./nav";

const roleLabel = { owner: "Owner", receptionist: "Receptionist", trainer: "Trainer" } as const;

const menuItem = "flex min-h-10 cursor-pointer items-center gap-3 rounded-[10px] px-3 outline-none data-highlighted:bg-bg-subtle pointer-coarse:min-h-11";
const iconButton =
  "relative grid size-10 shrink-0 place-items-center rounded-[10px] border border-border text-fg-muted shadow-xs hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:size-11";

/** The demo has one persona per role; the switch signs in as the other one and opens their home. */
async function switchDemo(owner: boolean) {
  const { signInAs } = await import("@/features/demo/data");
  const result = await signInAs(owner ? "receptionist" : "owner");
  if (result.ok) window.location.assign(owner ? "/admin/scanner" : "/admin");
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button type="button" aria-label={dark ? "Use light theme" : "Use dark theme"} onClick={() => setTheme(dark ? "light" : "dark")} className={iconButton}>
      {dark ? <Sun aria-hidden className="size-5" /> : <NavIcon name="Moon" />}
    </button>
  );
}

/** Figma 269:25684: the latest notices, with the full centre one click away. */
function Notices({ gate }: { gate: Gate }) {
  const query = useNotices(gate);
  const [open, show] = useState(false);
  const all = query.status === "ready" ? query.data : [];
  const unread = all.filter((n) => !n.read);
  return (
    <Popover.Root open={open} onOpenChange={show}>
      <Popover.Trigger aria-label={"Open notifications" + (unread.length ? ", " + unread.length + " unread" : "")} className={iconButton}>
        <NavIcon name="DeskBell" />
        {unread.length > 0 && <span aria-hidden className="absolute end-2 top-2 size-2 rounded-full bg-accent-text ring-2 ring-surface" />}
      </Popover.Trigger>
      <Popover.Portal>
        <div data-surface="admin" className="contents">
          <Popover.Content align="end" sideOffset={8} collisionPadding={12} aria-label="Notifications" className="z-40 w-94 max-w-[calc(100vw-24px)] rounded-[20px] border border-border bg-(--admin-modal) p-3 text-adm-body text-fg shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 px-2 pb-3">
              <h2 className="text-adm-title">Notifications</h2>
              {unread.length > 0 && (
                <button type="button" onClick={() => void markRead(gate, unread.map((n) => n.key))} className="min-h-8 text-xs font-medium text-accent-text hover:underline pointer-coarse:min-h-11">
                  Mark all read
                </button>
              )}
            </div>
            {query.status === "error" && <p role="alert" className="p-3">{query.failure.message}</p>}
            {query.status === "loading" && <p role="status" className="p-3 text-fg-muted">Loading…</p>}
            {query.status === "ready" && !all.length && <p className="p-3 text-fg-muted">All caught up</p>}
            {all.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-surface">
                {(unread.length ? unread : all).slice(0, 4).map((n) => (
                  <li key={n.key}>
                    <Link href={n.href} onClick={() => { show(false); if (!n.read) void markRead(gate, [n.key]); }} className="flex items-center gap-3 px-3 py-2.5 hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-accent-subtle text-accent-text"><NavIcon name={noticeIcon(n.heading)} /></span>
                      <span className="min-w-0"><span className="block truncate font-medium">{n.heading}</span><span className="block truncate text-xs text-fg-muted">{n.message}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/notifications" onClick={() => show(false)} className="mt-3 grid min-h-8 place-items-center text-xs font-medium text-accent-text hover:underline pointer-coarse:min-h-11">
              View all notifications
            </Link>
          </Popover.Content>
        </div>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * Sticky top bar (COMPONENT-SYSTEM § AdminTopBar): page title, search, theme, notices, account menu.
 * Keyboard search opens the permission-checked directory.
 */
export function AdminTopBar({ gate, groups }: { gate: Gate; groups: AdminNavGroup[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const group = groups.find(({ items }) => items.some((item) => item.href === pathname));
  const { session, signOut } = gate;
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!gate.permissions.includes("members.view")) return;
    function shortcut(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k" ||
        event.defaultPrevented ||
        document.querySelector('[role="dialog"]') ||
        (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches("input,textarea,select")))
      )
        return;
      event.preventDefault();
      router.push("/admin/members?search=1");
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [gate.permissions, router]);
  const name = session.fullName ?? session.email;
  const roles = session.staffRoles.map((r) => roleLabel[r]).join(", ");

  return (
    <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b border-border bg-surface px-4 shadow-(--admin-navigation) md:top-3 md:h-16 md:rounded-[12px] md:border md:px-5">
      <AdminMobileNav
        owner={session.staffRoles.includes("owner")}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        groups={groups}
        pathname={pathname}
        trigger={
          <button
            type="button"
            aria-label="Open menu"
            className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-border text-fg-muted shadow-xs hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring md:hidden pointer-coarse:size-11"
          >
            <NavIcon name="Menu" />
          </button>
        }
      />

      <p className="min-w-0 flex-1 truncate text-adm-section md:text-adm-body md:font-medium">
        {group && <span className="me-2 hidden font-normal text-fg-muted md:inline">{group.label} /</span>}
        {adminTitleFor(pathname)}
      </p>
      {gate.permissions.includes("members.view") && pathname !== "/admin/members" && (
        <button
          type="button"
          onClick={() => router.push("/admin/members?search=1")}
          className="hidden h-10 items-center gap-2.5 rounded-[12px] bg-bg-subtle px-3.5 text-adm-body text-fg-muted shadow-inner xl:flex"
        >
          <NavIcon name="Search" /> Search members, codes, phone… <kbd className="ms-3 font-sans text-xs">⌘K</kbd>
        </button>
      )}

      <ThemeButton />
      {session.staffRoles.includes("owner") && <Notices gate={gate} />}

      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          className="flex items-center gap-2.5 rounded-full border border-border bg-surface p-1 md:pe-2.5 text-adm-body-sm text-fg hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:h-11"
        >
          <span className="sr-only">Account: {name.split(" ")[0]} {roles}</span>
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-full border border-border bg-accent-subtle text-xs font-medium text-accent-text"
          >
            {name
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => word.charAt(0))
              .join("")
              .toUpperCase()}
          </span>
          <span aria-hidden className="hidden max-w-40 truncate text-start text-adm-body font-medium lg:block">
            {name.split(" ")[0]}
            <span className="block text-xs font-normal text-fg-muted">{roles}</span>
          </span>
          <span className="hidden text-fg-muted lg:block">
            <NavIcon name="Dropdown" />
          </span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          {/* The portal leaves the admin scope; re-enter it for admin tokens and theme. */}
          <div data-surface="admin" className="contents">
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-40 w-68 rounded-[20px] border border-border bg-(--admin-modal) p-2 text-adm-body text-fg shadow-lg backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
            >
              <div className="flex items-center gap-3 p-2">
                <Avatar name={name} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{name}</p>
                  <p className="truncate text-xs text-fg-muted">{roles} · MuscleHub (demo)</p>
                </div>
              </div>
              {gate.permissions.includes("settings.manage") && (
                <>
                  <DropdownMenu.Item asChild className={menuItem}>
                    <Link href="/admin/settings?section=My+account">
                      <NavIcon name="Icon2" />
                      My account
                    </Link>
                  </DropdownMenu.Item>
                  <DropdownMenu.Item asChild className={menuItem}>
                    <Link href="/admin/settings">
                      <NavIcon name="Icon15" />
                      Gym settings
                    </Link>
                  </DropdownMenu.Item>
                </>
              )}
              <DropdownMenu.Item onSelect={() => void switchDemo(session.staffRoles.includes("owner"))} className={menuItem}>
                <NavIcon name="DeskRenew" />
                Switch to {session.staffRoles.includes("owner") ? "receptionist" : "owner"} demo
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => void signOut()} className={menuItem + " text-danger"}>
                <LogOut aria-hidden className="size-5" />
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </div>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </header>
  );
}
