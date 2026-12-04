import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";
import { prefetchFor } from "@/content/site/home";

type Tone = "lime" | "white" | "glass" | "ink";

const tones: Record<Tone, { pill: string; dot: string }> = {
  // Primary CTA (COMPONENT-SYSTEM `arrow-pill`): lime fill, ink text, ink circle.
  lime: {
    pill: "bg-accent text-accent-fg hover:bg-accent-hover active:bg-accent-pressed",
    dot: "bg-bg-inverse text-fg-inverse",
  },
  // Nav CTA over the hero photo (PUBLIC-WEBSITE §3 row 1).
  white: { pill: "bg-fg-inverse text-bg-inverse", dot: "bg-bg-inverse text-fg-inverse" },
  // Secondary CTA over photos: translucent dark pill.
  // Secondary CTA on white sections: ink pill, lime circle.
  ink: { pill: "bg-bg-inverse text-fg-inverse hover:bg-bg-inverse/85", dot: "bg-accent text-accent-fg" },
  glass: { pill: "glass-site-dark border border-border-strong text-fg-inverse hover:bg-bg-inverse", dot: "" },
};

const sizes = {
  md: { pill: "h-11 gap-2.5 pl-5 pr-1.5 text-label", dot: "size-8", icon: "size-4" },
  lg: { pill: "h-13 gap-3 pl-6 pr-1.5 text-body-sm font-medium", dot: "size-10", icon: "size-[18px]" },
} as const;

/**
 * Website pill link. With `arrow`, a trailing circle holds ArrowUpRight (ref 1).
 * Press feedback is CSS (`scale 0.97`, 100 ms) so it works without JS.
 */
export function ArrowPill({
  href,
  children,
  tone = "lime",
  size = "lg",
  arrow = true,
  className,
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  tone?: Tone;
  size?: keyof typeof sizes;
  arrow?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const t = tones[tone];
  const s = sizes[size];
  return (
    <Link
      href={href}
      prefetch={prefetchFor(href)}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out-quart select-none active:scale-[0.97]",
        s.pill,
        !arrow && "pr-5",
        t.pill,
        className,
      )}
    >
      {children}
      {arrow && (
        <span aria-hidden className={cn("grid place-items-center rounded-full", s.dot, t.dot)}>
          <ArrowUpRight className={s.icon} strokeWidth={2} />
        </span>
      )}
    </Link>
  );
}
