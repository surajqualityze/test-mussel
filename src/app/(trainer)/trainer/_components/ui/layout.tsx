import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { RoundButton } from "./base";

/** A sub-screen: back (or close) key, centred title, optional key on the right, then the content. */
export function Page({ title, back, close, end, wide, pane, children }: { title: string; /** The heading when this screen sits beside its list, which needs no back key. */ pane?: string; back: string; close?: boolean; end?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn("space-y-4", !wide && "mx-auto max-w-[640px] lg:mx-0")}>
      {pane && <h2 className="text-glass-section max-lg:hidden">{pane}</h2>}
      <div className={cn("grid grid-cols-[44px_1fr_44px] items-center gap-2", pane !== undefined && "lg:hidden")}>
        <RoundButton icon={close ? "close" : "chevron-left"} label={close ? "Close" : "Back"} href={back} />
        <h1 className="text-center text-glass-heading text-balance">{title}</h1>
        {end}
      </div>
      {children}
    </div>
  );
}

/** Two columns from 1024 px (Figma tablet and desktop frames); one below the other before that. */
export function Split({ left, right, className }: { left: ReactNode; right: ReactNode; className?: string }) {
  return (
    <div className={cn("grid items-start gap-4 lg:gap-5 xl:gap-6", className ?? "lg:grid-cols-[520fr_510fr] xl:grid-cols-[680fr_568fr]")}>
      <div className="min-w-0 space-y-4">{left}</div>
      <div className="min-w-0 space-y-4">{right}</div>
    </div>
  );
}

/** Big figures side by side. */
export function Tiles({ items, cols = 3, className }: { className?: string; items: readonly { value: ReactNode; label: string; sub?: string | undefined }[]; cols?: 2 | 3 | 4 }) {
  return (
    <dl className={cn("grid items-start gap-2", { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[cols])}>
      {items.map((t) => (
        <div key={t.label} className={cn("flex min-w-0 flex-col rounded-[24px] border border-border-strong bg-surface px-3.5 py-[15px] backdrop-blur-[24px]", cols === 4 && "rounded-[20px] px-3 py-[13px]", className)}>
          <dt className="order-2 text-glass-caption text-fg-muted">{t.label}{t.sub && <span className="block text-fg-subtle">{t.sub}</span>}</dt>
          <dd className="order-1 text-glass-stat tracking-tight">{t.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "7:00" over "am" at the start of a row. */
export function TimeCol({ children, muted }: { children: string; muted?: boolean }) {
  const [time, half] = children.split(" ");
  return <span className={cn("w-14 shrink-0", muted && "text-fg-subtle")}><span className="block text-glass-body font-medium">{time}</span><span className="block text-glass-caption text-fg-subtle">{half}</span></span>;
}
