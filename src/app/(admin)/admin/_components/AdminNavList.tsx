"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "./nav";

/**
 * The grouped admin nav, used by the sidebar and the phone sheet. `compact` is the 72 px icon rail:
 * labels stay for screen readers. Unbuilt items are not links: they show "Not built yet".
 */
export function AdminNavList({ groups, pathname, compact, onNavigate }: { groups: AdminNavGroup[]; pathname: string; compact: boolean; onNavigate?: () => void }) {
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.label ?? "main"} className="space-y-1">
          {group.label && <p className={cn("px-3 text-adm-caption text-fg-muted uppercase", compact && "sr-only")}>{group.label}</p>}
          <ul className="space-y-0.5">
            {group.items.map(({ label, href, icon: Icon, built }) => {
              const current = pathname === href;
              const row = cn("flex min-h-10 items-center gap-2 rounded-sm px-2.5 text-adm-body-sm pointer-coarse:min-h-11", compact && "justify-center px-0");
              return (
                <li key={href}>
                  {built ? (
                    <Link
                      href={href}
                      aria-current={current ? "page" : undefined}
                      onClick={onNavigate}
                      title={compact ? label : undefined}
                      className={cn(
                        row,
                        "text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg focus-visible:outline-2 focus-visible:outline-ring",
                        current && "bg-accent-subtle font-medium text-fg",
                      )}
                    >
                      <Icon aria-hidden className={cn("size-4.5 shrink-0", current && "text-accent-text")} />
                      <span className={cn("truncate", compact && "sr-only")}>{label}</span>
                    </Link>
                  ) : (
                    <span aria-disabled="true" title={compact ? `${label}: not built yet` : undefined} className={cn(row, "cursor-not-allowed text-fg-muted")}>
                      <Icon aria-hidden className="size-4.5 shrink-0 opacity-60" />
                      <span className={cn("min-w-0 flex-1 truncate", compact && "sr-only")}>{label}</span>
                      <span className={cn("shrink-0 rounded-full bg-bg-subtle px-1.5 py-px text-adm-caption", compact && "sr-only")}>Not built yet</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
