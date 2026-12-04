import Link from "next/link";
import { cacheLife } from "next/cache";
import { prefetchFor, siteCtas } from "@/content/site/home";
import { footer } from "@/content/site/story";
import { ArrowPill } from "./ArrowPill";

// Copyright year: cached for the long term so the footer stays prerendered (Next 16 guidance,
// messages/blocking-prerender-current-time). It refreshes with the next build or cache expiry.
async function currentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

const linkClass = "text-body-sm text-fg-muted transition-colors duration-150 hover:text-fg";

/**
 * Website footer (PUBLIC-WEBSITE §3 row 16, owner-approved 2026-12-04). Black canvas, lime
 * used only for the brand dot, column labels and the trial CTA. Contact details and social
 * accounts are labelled placeholders until the owner supplies them (Q-01) [C-03].
 */
export async function SiteFooter() {
  const year = await currentYear();
  return (
    <footer data-tone="inverse" data-header-dark className="mt-3 rounded-t-xl bg-bg text-fg md:rounded-t-2xl">
      <div className="mx-auto max-w-[1680px] px-5 pt-20 sm:px-8 md:pt-24 lg:px-12 lg:pt-28">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end lg:gap-8">
          <p className="text-display-lg text-balance lg:col-span-7">{footer.statement}</p>
          <div className="lg:col-span-4 lg:col-start-9">
            <p className="max-w-sm text-body text-pretty text-fg-muted">{footer.positioning}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ArrowPill href={siteCtas.freeTrial.href}>{siteCtas.freeTrial.label}</ArrowPill>
              <ArrowPill href={siteCtas.login.href} tone="glass" arrow={false}>
                Member login
              </ArrowPill>
            </div>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-2 gap-x-6 gap-y-12 border-t border-border pt-12 md:grid-cols-3 lg:mt-20 lg:grid-cols-12 lg:gap-8">
          {footer.columns.map((col) => (
            <nav key={col.title} aria-label={col.title} className="lg:col-span-2">
              <h2 className="text-eyebrow text-accent-text uppercase">{col.title}</h2>
              <ul className="mt-5 flex flex-col gap-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} prefetch={prefetchFor(l.href)} className={linkClass}>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="col-span-2 md:col-span-3 lg:col-span-5 lg:col-start-8">
            <h2 className="text-eyebrow text-accent-text uppercase">Visit and contact</h2>
            <dl data-placeholder="contact" className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {footer.contact.map((c) => (
                <div key={c.label}>
                  <dt className="text-label text-fg">{c.label}</dt>
                  <dd className="mt-1 text-body-sm text-fg-muted">{c.value ?? "To be confirmed"}</dd>
                </div>
              ))}
            </dl>
            <ul aria-label="Social media" className="mt-8 flex flex-wrap gap-2">
              {footer.socials.map((s) =>
                s.href ? (
                  <li key={s.label}>
                    <a href={s.href} rel="noopener" className="inline-flex h-9 items-center rounded-full border border-border-strong px-3.5 text-label hover:bg-fg/10">
                      {s.label}
                    </a>
                  </li>
                ) : (
                  <li key={s.label} className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3.5 text-label text-fg-muted">
                    {s.label}
                    <span className="text-eyebrow uppercase">Soon</span>
                  </li>
                ),
              )}
            </ul>
            <p className="mt-6 text-body-sm text-fg-muted">
              Placeholder: address, phone, email, hours and social accounts appear here once the gym confirms them.
            </p>
          </div>
        </div>

        {/* Giant wordmark (decorative; the accessible brand name is in the header logo). */}
        <p
          aria-hidden
          className="mt-20 flex items-baseline gap-[0.04em] text-[min(19.5rem,calc((100vw-3rem)/5.1))] sm:text-[min(19.5rem,calc((100vw-4.5rem)/5.1))] lg:text-[min(19.5rem,calc((100vw-7.5rem)/5.1))] leading-[0.78] font-bold tracking-[-0.06em] whitespace-nowrap select-none lg:mt-28"
        >
          <span className="inline-block size-[0.16em] translate-y-[-0.02em] rounded-full bg-accent" />
          mussel hub
        </p>

        <div className="mt-10 flex flex-col gap-4 border-t border-border py-8 text-body-sm text-fg-muted md:flex-row md:items-center md:justify-between">
          <p>© {year} Mussel Hub. All rights reserved.</p>
          <ul className="flex gap-6">
            {footer.legal.map((l) => (
              <li key={l.label}>
                <Link href={l.href} prefetch={prefetchFor(l.href)} className={linkClass}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
