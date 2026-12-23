import Link from "next/link";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";

/**
 * Interim wordmark (BRAND-IDENTITY § Interim wordmark): lowercase Geist 700 with the lime dot.
 * Inherits text colour, so it reads white over the hero and ink on light surfaces. The dot stays
 * lime on every surface, the member app included (C-20). `web`: Figma Web/Logo in 191:7165, 22 px SemiBold.
 */
export function Logo({ className, href = "/", label = "MuscleHub home", web = false }: { className?: string; href?: string; label?: string; web?: boolean }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        "inline-flex rounded-xs tracking-[-0.04em]",
        web ? "items-center gap-1.5 text-[1.375rem] leading-[1.3] font-semibold" : "items-baseline gap-1 text-heading-md font-bold",
        className,
      )}
    >
      <span aria-hidden className="inline-block size-2.5 translate-y-px rounded-full bg-brand-dot" />
      <span aria-hidden>musclehub</span>
    </Link>
  );
}
