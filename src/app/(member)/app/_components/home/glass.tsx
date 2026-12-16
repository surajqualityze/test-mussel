import Link from "next/link";
import type { Query } from "@/features/member/data";
import { cn } from "@/lib/utils";
import { BlockError, BlockSkeleton } from "./BlockState";

// White Glass building blocks for the member app (F5, Figma Member components 96:4901 Icon
// circle, 96:4910 Primary button, Home cards 142:5641). Tokens only: see DESIGN-TOKENS § Member.

const cards = {
  /** Figma core/glass-strong + Member/Glass: the stat and section cards. */
  strong: "rounded-[24px] border border-border-strong bg-surface-glass shadow-glass backdrop-blur-[10px]",
  /** Figma core/glass-prominent + Member/Glass strong: the today card, the weekly activity card. */
  prominent: "rounded-[32px] border border-border-strong bg-glass-prominent shadow-glass-strong backdrop-blur-[12px]",
};

export function GlassCard({ tone = "strong", className, ...props }: React.HTMLAttributes<HTMLElement> & { tone?: keyof typeof cards }) {
  return <section className={cn(cards[tone], className)} {...props} />;
}

/** A Home section title, its one-line context and an optional "see more" link (Figma 142:5705). */
export function SectionHeading({ id, title, subtitle, link }: { id: string; title: string; subtitle?: string; link?: { label: string; href: string } }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h2 id={id} className="text-glass-section">
          {title}
        </h2>
        {subtitle && <p className="text-glass-body-sm text-fg-muted">{subtitle}</p>}
      </div>
      {link && (
        <Link href={link.href} className="shrink-0 py-2 text-glass-label underline underline-offset-4 hover:text-fg-muted">
          {link.label}
        </Link>
      )}
    </div>
  );
}

/** Figma Member/Icon circle: 44 px, 20 px glyph. Glass by default; white for the selected or primary one. */
export function IconCircle({ white, className, children }: { white?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full", white ? "bg-accent text-accent-fg" : "border border-border bg-surface backdrop-blur-[6px]", className)}>
      {children}
    </span>
  );
}

/** A progress ring (Figma "Ring · 1 of 3"): white arc on a faint track, starting at 12 o'clock. */
export function Ring({ value, of, size, stroke, children }: { value: number; of: number; size: number; stroke: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const part = of > 0 ? Math.min(1, value / of) : 0;
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-track" />
        {part > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} className="stroke-fg" />}
      </svg>
      {children}
    </span>
  );
}

/** A query's three states in a card: soft bars while loading, a retry on failure, else the content. */
export function Loaded<T>({ query, what, lines = 2, children }: { query: Query<T>; what: string; lines?: number; children: (data: T) => React.ReactNode }) {
  if (query.status === "loading") return <BlockSkeleton lines={lines} />;
  if (query.status === "error") return <BlockError what={what} onRetry={query.retry} />;
  return <>{children(query.data)}</>;
}

/** Two reads one card needs: loading until both arrive; the first failure is the card's error. */
export function both<A, B>(a: Query<A>, b: Query<B>): Query<[A, B]> {
  if (a.status === "error") return a;
  if (b.status === "error") return b;
  if (a.status === "loading" || b.status === "loading") return { status: "loading" };
  return { status: "ready", data: [a.data, b.data] };
}

/** Turn one read into another shape, keeping its loading and error states. */
export function map<A, B>(q: Query<A>, f: (a: A) => B): Query<B> {
  return q.status === "ready" ? { status: "ready", data: f(q.data) } : q;
}
