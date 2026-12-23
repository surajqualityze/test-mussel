"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "./nav";

export function NavIcon({ name }: { name: string }) {
  return <span aria-hidden className={cn("block shrink-0 bg-current", name === "Close" && "rotate-45", name === "AdminIconChevronDown" ? "size-3.5" : ["Dropdown", "Next", "Prev", "Check", "Members", "Clock", "Alert"].includes(name) ? "size-4" : "size-5")}
    style={{ mask: `url(/admin/nav/${name}.svg) center no-repeat` }} />;
}

export function AdminBrand({ owner, compact, toggle }: { owner: boolean; compact: boolean; toggle?: () => void }) {
  const mark = <span className="grid size-8 place-items-center rounded-[8px] bg-accent text-adm-body font-medium text-accent-fg shadow-xs">M</span>;
  return (
    <div className={cn("flex shrink-0 items-center gap-2.5 px-6", compact && "justify-center px-0")}>
      {toggle ? (
        <button type="button" onClick={toggle} aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          className="-m-1.5 rounded-[8px] p-1.5 focus-visible:outline-2 focus-visible:outline-ring">{mark}</button>
      ) : mark}
      {!compact && <>
        <Link href="/admin" className="text-adm-section">MuscleHub</Link>
        <span className="ms-auto rounded-full bg-bg-subtle px-2.5 py-[3px] text-xs font-medium tracking-[0.2px] text-fg-muted">{owner ? "Owner" : "Desk"}</span>
      </>}
    </div>
  );
}

export function AdminNavList({ groups, pathname, compact, onNavigate }: { groups: AdminNavGroup[]; pathname: string; compact: boolean; onNavigate?: () => void }) {
  const [closed, setClosed] = useState<string[]>([]);
  return (
    <nav aria-label="Admin" className={cn("min-h-0 flex-1 overflow-y-auto pb-5 [scrollbar-width:thin]", compact ? "px-[11px]" : "space-y-1.5 px-4")}>
      {groups.map(({ label, items }, index) => {
        const open = compact || !closed.includes(label);
        return (
          <div key={label}>
            {compact ? (index > 0 && <hr className="mx-2 my-1.5 border-border" />) : (
              <button type="button" aria-expanded={open} onClick={() => setClosed(open ? [...closed, label] : closed.filter((key) => key !== label))}
                className="flex min-h-9 w-full items-center justify-between rounded-[10px] px-3 text-xs tracking-[0.6px] text-fg-muted uppercase hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11">
                {label}
                <span className={cn(!open && "-rotate-90")}><NavIcon name="AdminIconChevronDown" /></span>
              </button>
            )}
            {open && <ul className={compact ? "space-y-1.5" : "space-y-[3px]"}>
              {items.map(({ label, href, icon, built }) => {
                const current = pathname === href || (href !== "/admin" && pathname.startsWith(href + "/"));
                const row = cn("flex min-h-[37px] items-center gap-3 rounded-[10px] px-3 text-adm-body text-fg-muted pointer-coarse:min-h-11",
                  compact && "justify-center px-0", current && "bg-(--admin-selected) font-medium text-fg shadow-xs");
                const content = <><NavIcon name={icon} /><span className={compact ? "sr-only" : undefined}>{label}</span></>;
                return <li key={href}>
                  {built ? (
                    <Link href={href} aria-current={current ? "page" : undefined} onClick={onNavigate} title={compact ? label : undefined}
                      className={cn(row, "hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring")}>{content}</Link>
                  ) : (
                    <span aria-disabled="true" title={`${label}: not built yet`} className={cn(row, "cursor-not-allowed")}>{content}</span>
                  )}
                </li>;
              })}
            </ul>}
          </div>
        );
      })}
    </nav>
  );
}
