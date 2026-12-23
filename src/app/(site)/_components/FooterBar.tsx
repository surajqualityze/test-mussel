import Link from "next/link";
import { clsx as cn } from "clsx";
import { footer } from "@/content/site/story";

export const footerLink = "text-body-sm text-fg-muted transition-colors duration-150 hover:text-fg";

/**
 * Copyright and legal row. Alone it is Figma's slim footer (sent states, error pages); under the full
 * footer it closes the page. No server-only code, so the client error screen can use it.
 */
export function FooterBar({ year, slim = false }: { year: number; slim?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col text-body-sm text-fg-muted md:flex-row md:items-center md:justify-between md:gap-6",
        slim ? "mx-auto max-w-[1680px] gap-4 px-5 py-6 md:px-8 lg:px-12" : "border-t border-border pt-7 pb-7 md:pb-8 group-has-[[data-sent]]/site:gap-4 group-has-[[data-sent]]/site:border-0 group-has-[[data-sent]]/site:py-6",
      )}
    >
      <div className="flex flex-col gap-1.5">
        <p>© {year} MuscleHub. All rights reserved.</p>
        <p className="text-web-caption">{footer.credit}</p>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-2.5 md:gap-x-6">
        {footer.legal.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={footerLink}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
