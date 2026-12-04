import Image from "next/image";
import { siteImages } from "@/content/site/images";
import { community } from "@/content/site/story";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * Home §12b "More than a gym" (owner-approved 2026-12-04). A dark inset frame like the hero's.
 * Composition: a tall lead photo with a second photo overlapping its lower corner (cut out by
 * a canvas-coloured ring), values set as a typographic list, a third photo closing the column.
 * No invented quotes, names or member counts [C-03].
 */
export function Community() {
  const lead = siteImages[community.images.lead];
  const top = siteImages[community.images.top];
  const bottom = siteImages[community.images.bottom];
  return (
    <section aria-labelledby="community-title" className="px-3">
      <div
        data-tone="inverse"
        data-header-dark
        className="mx-auto max-w-[1680px] overflow-hidden rounded-xl bg-bg px-5 py-20 text-fg sm:px-8 md:rounded-2xl md:py-28 lg:px-12 lg:py-32"
      >
        <header className="max-w-5xl">
          <p className="text-eyebrow text-accent-text uppercase">{community.eyebrow}</p>
          <h2 id="community-title" data-reveal="words" className="mt-4 text-display-xl text-balance">
            {community.title}
          </h2>
          <p className="mt-3 max-w-3xl text-heading-xl text-balance text-fg-muted">{community.titleMuted}</p>
        </header>

        <div className="mt-14 grid gap-y-16 lg:mt-20 lg:grid-cols-12 lg:gap-x-8">
          {/* Lead photo + overlapping support photo. */}
          <div className="relative mr-6 lg:col-span-7 lg:mr-16">
            <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-surface lg:aspect-5/6">
              <div data-parallax className="absolute inset-x-0 -top-[8%] -bottom-[8%]">
                <Image src={lead.src} alt={lead.alt} fill sizes="(min-width: 1704px) 900px, (min-width: 1024px) 52vw, 90vw" className="object-cover object-[50%_35%]" />
              </div>
            </div>
            <div
              data-reveal="up"
              className="absolute -right-6 -bottom-10 w-[48%] overflow-hidden rounded-xl ring-8 ring-bg lg:-right-16 lg:-bottom-14 lg:w-[42%]"
            >
              <div className="relative aspect-square">
                <Image src={bottom.src} alt={bottom.alt} fill sizes="(min-width: 1024px) 24vw, 45vw" className="object-cover" />
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:col-span-4 lg:col-start-9 lg:pt-4">
            <p data-reveal="up" className="text-body-lg text-pretty text-fg-muted">
              {community.body}
            </p>
            {community.unconfirmed && (
              <PlaceholderNote id="community" className="mt-5">
                {community.unconfirmed}
              </PlaceholderNote>
            )}
            <ol className="mt-10 border-b border-border">
              {community.values.map((v, i) => (
                <li key={v.title} data-reveal="up" className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-border py-5">
                  <span className="pt-1 text-label text-accent-text tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block text-heading-md">{v.title}</span>
                    <span className="mt-1 block text-body-sm text-fg-muted">{v.line}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div data-reveal="up" className="relative mt-10 aspect-4/3 overflow-hidden rounded-xl bg-surface lg:mt-auto">
              <Image src={top.src} alt={top.alt} fill sizes="(min-width: 1024px) 30vw, 90vw" className="object-cover" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
