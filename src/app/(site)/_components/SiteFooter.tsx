import Link from "next/link";
import { cacheLife } from "next/cache";
import { prefetchFor, siteCtas } from "@/content/site/home";
import { footer, toBeConfirmed } from "@/content/site/story";
import { FooterBar, footerLink } from "./FooterBar";
import { SiteButton } from "./SiteButton";

// Copyright year: cached for the long term so the footer stays prerendered (Next 16 guidance,
// messages/blocking-prerender-current-time). It refreshes with the next build or cache expiry.
async function currentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

/** The one-row footer of the error pages. */
export async function SlimFooter() {
  return (
    <footer data-tone="inverse" className="bg-bg text-fg">
      <FooterBar year={await currentYear()} slim />
    </footer>
  );
}

/**
 * Website footer (Figma Web/Footer 191:7318). Contact details are labelled placeholders until the
 * owner supplies them (Q-01) [C-03]. While a form shows its sent state (`data-sent`), only the
 * closing row stays, which is Figma's slim footer.
 */
export async function SiteFooter() {
  return (
    <footer data-tone="inverse" data-header-dark className="rounded-t-xl bg-bg text-fg group-has-[[data-sent]]/site:rounded-none lg:rounded-t-2xl">
      <div className="mx-auto max-w-[1680px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-10 pt-16 pb-10 group-has-[[data-sent]]/site:hidden lg:gap-14 lg:pt-24 lg:pb-14">
          <div className="flex flex-col lg:flex-row lg:justify-between lg:gap-8">
            <p className="max-w-[720px] text-web-display">{footer.statement}</p>
            <div className="flex flex-col gap-5 lg:w-[400px] lg:shrink-0">
              <p className="text-body text-fg-muted">{footer.positioning}</p>
              <div className="flex flex-wrap gap-2.5">
                <SiteButton href={siteCtas.trialDay.href} tone="primary">
                  {siteCtas.trialDay.label}
                </SiteButton>
                <SiteButton href={siteCtas.login.href}>{siteCtas.login.label}</SiteButton>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-border pt-8 md:grid-cols-4 lg:grid-cols-[repeat(4,minmax(0,180px))_minmax(0,300px)] lg:pt-12 xl:gap-12">
            {footer.columns.map((col) => (
              <nav key={col.title} aria-label={col.title} className="flex flex-col gap-3">
                <h2 className="text-web-eyebrow text-accent-text uppercase">{col.title}</h2>
                <ul className="flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l.label} className="flex">
                      <Link href={l.href} prefetch={prefetchFor(l.href)} className={footerLink}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            <div className="col-span-2 flex flex-col gap-3 md:col-span-4 lg:col-span-1">
              <h2 className="text-web-eyebrow text-accent-text uppercase">Visit and contact</h2>
              <dl data-placeholder="contact" className="flex flex-col gap-3">
                {footer.contact.map((label) => (
                  <div key={label} className="flex flex-col gap-0.5">
                    <dt className="text-web-label">{label}</dt>
                    <dd className="text-body-sm text-fg-muted">{toBeConfirmed}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            {/* Decorative: the accessible brand name is in the header logo. */}
            <p
              aria-hidden
              className="flex items-center gap-[0.09em] text-[min(calc((100vw-2.5rem)/5.45),12.5rem)] leading-[0.9] font-semibold tracking-[-0.06em] whitespace-nowrap select-none md:gap-[0.07em]"
            >
              <span className="size-[0.1875em] shrink-0 rounded-full bg-accent md:size-[0.14em]" />
              musclehub
            </p>
            <p className="text-[1.25rem] leading-[1.55] text-fg-muted">{footer.tagline}</p>
          </div>
        </div>
        <FooterBar year={await currentYear()} />
      </div>
    </footer>
  );
}
