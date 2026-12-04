import { ArrowPill } from "./ArrowPill";

/** Closing lime band for inner pages, echoing home §15's CTA (PUBLIC-WEBSITE §2 primary CTAs). */
export function PageCta({ title, label, href }: { title: string; label: string; href: string }) {
  return (
    <section aria-label="Next step" className="mx-auto max-w-[1680px] px-5 pb-24 sm:px-8 md:pb-32 lg:px-12">
      <div className="flex flex-col gap-8 rounded-2xl bg-accent px-6 py-10 text-accent-fg sm:px-10 md:flex-row md:items-end md:justify-between md:py-14 lg:px-14 lg:py-16">
        <p className="max-w-2xl text-display-lg text-balance">{title}</p>
        <ArrowPill href={href} tone="ink" className="self-start md:self-auto">
          {label}
        </ArrowPill>
      </div>
    </section>
  );
}
