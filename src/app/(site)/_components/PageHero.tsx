import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { prefetchFor } from "@/content/site/home";
import type { SiteImage } from "@/content/site/images";

export type Crumb = { label: string; href: string };

/**
 * Visible breadcrumbs for inner pages (SEO §1; `BreadcrumbList` JSON-LD arrives in F3.5d).
 * The last crumb is the current page: plain text with `aria-current`.
 */
export function Breadcrumbs({ trail }: { trail: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-label text-fg-muted">
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={c.href} className="flex items-center gap-1.5">
              {last ? (
                <span aria-current="page" className="text-fg">
                  {c.label}
                </span>
              ) : (
                <>
                  <Link href={c.href} prefetch={prefetchFor(c.href)} className="underline-offset-4 hover:text-fg hover:underline">
                    {c.label}
                  </Link>
                  <ChevronRight aria-hidden className="size-3.5" strokeWidth={2} />
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Inner-page hero (SCROLL-ANIMATIONS § Inner pages): breadcrumbs, eyebrow, `h1` with a word
 * reveal, an intro, and an optional wide photo with a clip reveal. Light page, so the header
 * shows its light glass from the top.
 */
export function PageHero({
  trail,
  eyebrow,
  title,
  titleMuted,
  intro,
  image,
  children,
}: {
  trail: readonly Crumb[];
  eyebrow: string;
  title: string;
  titleMuted?: string;
  intro: string;
  image?: SiteImage;
  children?: React.ReactNode;
}) {
  return (
    <header className="mx-auto max-w-[1680px] px-5 pt-28 sm:px-8 md:pt-32 lg:px-12 lg:pt-36">
      <Breadcrumbs trail={trail} />
      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-8">
          <p className="text-eyebrow text-accent-text uppercase">{eyebrow}</p>
          <h1 data-reveal="words" className="mt-4 text-display-xl text-balance">
            {title}
            {titleMuted && <span className="text-fg-muted"> {titleMuted}</span>}
          </h1>
        </div>
        <div className="lg:col-span-4 lg:pb-2">
          <p className="max-w-md text-body-lg text-pretty text-fg-muted">{intro}</p>
          {children}
        </div>
      </div>
      {image && (
        <div data-reveal="clip" className="relative mt-12 aspect-4/3 overflow-hidden rounded-xl bg-bg-subtle sm:aspect-16/9 md:mt-16 md:rounded-2xl lg:aspect-21/9">
          <div data-reveal-media className="absolute inset-0">
            <Image src={image.src} alt={image.alt} fill priority sizes="(min-width: 1704px) 1600px, 100vw" className="object-cover" />
          </div>
        </div>
      )}
    </header>
  );
}
