import Link from "next/link";
import { QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { isWithin, type MemberNavItem } from "./nav";

/**
 * Floating glass tab bar plus the QR button (COMPONENT-SYSTEM § MemberBottomNav): a 64 px pill
 * inset 12 px, above the home indicator. Labels show under the active icon only; the others are
 * there for screen readers. Unbuilt tabs and the QR button (F9) are disabled, never links.
 * shortcut: the active pill doesn't slide (Motion layoutId) while only Home is built; add it in F9.
 */
export function MemberBottomNav({ tabs, pathname }: { tabs: MemberNavItem[]; pathname: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-120 items-center gap-3 px-3">
      <nav aria-label="Primary" className="glass pointer-events-auto flex h-16 flex-1 items-center justify-around rounded-full border border-border px-2 shadow-md">
        {tabs.map(({ label, href, icon: Icon, built }) => {
          const current = isWithin(pathname, href);
          const cell = "flex h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-full px-2";
          return built ? (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
              className={cn(cell, "text-fg-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-ring", current && "bg-accent-subtle text-accent-text")}
            >
              <Icon aria-hidden className="size-6" />
              <span className={cn("text-[0.6875rem] leading-none font-medium", !current && "sr-only")}>{label}</span>
            </Link>
          ) : (
            <span key={href} aria-disabled="true" className={cn(cell, "text-fg-muted opacity-50")}>
              <Icon aria-hidden className="size-6" />
              <span className="sr-only">{label}, not built yet</span>
            </span>
          );
        })}
      </nav>
      <span
        role="img"
        aria-label="QR check-in card, not built yet"
        className="pointer-events-auto grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-fg opacity-50 shadow-md"
      >
        <QrCode aria-hidden className="size-6" />
      </span>
    </div>
  );
}
