import Image from "next/image";
import { siteImages } from "@/content/site/images";
import { coaching } from "@/content/site/membership";
import { ArrowPill } from "./ArrowPill";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * Home §11 trainer introduction (PUBLIC-WEBSITE §3 row 11). A soft `bg-subtle` panel that sets
 * it apart from §10's open white spread: large photo left, copy right (from xl; stacked below, so the
 * photo keeps both coach and client in frame), three numbered points.
 * Trainer cards appear only when real profiles exist, so none are shown here [C-03].
 */
export function Coaching() {
  const image = siteImages[coaching.image];
  return (
    <section aria-labelledby="coaching-title" className="px-3">
      <div className="mx-auto grid max-w-[1680px] gap-3 rounded-xl bg-bg-subtle p-3 md:rounded-2xl xl:grid-cols-12 xl:gap-8">
        <div data-reveal="clip" className="relative aspect-4/5 overflow-hidden rounded-lg sm:aspect-16/11 md:rounded-xl lg:aspect-16/9 xl:col-span-6 xl:aspect-auto xl:min-h-[44rem]">
          <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1704px) 820px, (min-width: 1280px) 48vw, 96vw" className="object-cover object-[45%_40%]" />
        </div>

        <div className="flex flex-col justify-between gap-12 px-3 py-10 sm:px-5 md:py-14 lg:px-9 xl:col-span-6 xl:py-16 xl:pr-12 xl:pl-0">
          <header>
            <p className="text-eyebrow text-accent-text uppercase">{coaching.eyebrow}</p>
            <h2 id="coaching-title" data-reveal="words" className="mt-4 text-display-lg text-balance">
              {coaching.title}
            </h2>
            <p className="mt-6 max-w-lg text-body-lg text-pretty text-fg-muted">{coaching.body}</p>
          </header>

          <ol className="grid gap-px overflow-hidden rounded-lg bg-border sm:grid-cols-3">
            {coaching.points.map((p, i) => (
              <li key={p.title} data-reveal="up" className="flex flex-col gap-6 bg-surface p-5">
                <span className="text-label text-fg-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="block text-heading-md">{p.title}</span>
                  <span className="mt-1.5 block text-body-sm text-pretty text-fg-muted">{p.line}</span>
                </span>
              </li>
            ))}
          </ol>

          <div className="flex flex-col gap-6">
            <ArrowPill href={coaching.cta.href} tone="ink" className="self-start">
              {coaching.cta.label}
            </ArrowPill>
            {coaching.unconfirmed && <PlaceholderNote id="coaching">{coaching.unconfirmed}</PlaceholderNote>}
          </div>
        </div>
      </div>
    </section>
  );
}
