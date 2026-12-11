import Link from "next/link";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";

/**
 * Interim wordmark (BRAND-IDENTITY § Interim wordmark): lowercase Geist 700 with the lime dot.
 * Inherits text colour, so it reads white over the hero and ink on light surfaces. The dot stays
 * lime on every surface, the member app included (C-20).
 */
export function Logo({ className, href = "/", label = "MuscleHub home" }: { className?: string; href?: string; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn("inline-flex items-baseline gap-1 rounded-xs text-heading-md font-bold tracking-[-0.04em]", className)}
    >
      <span aria-hidden className="inline-block size-2.5 translate-y-px rounded-full bg-brand-dot" />
      <span aria-hidden>musclehub</span>
    </Link>
  );
}
