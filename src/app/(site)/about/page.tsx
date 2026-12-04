import type { Metadata } from "next";
import Image from "next/image";
import { siteImages } from "@/content/site/images";
import { aboutPage } from "@/content/site/pages";
import { community } from "@/content/site/story";
import { ArrowPill } from "../_components/ArrowPill";
import { PageCta } from "../_components/PageCta";
import { PageHero } from "../_components/PageHero";
import { PlaceholderNote } from "../_components/PlaceholderNote";
import { SiteMotion } from "../_components/SiteMotion";

export const metadata: Metadata = {
  title: "About",
  description: "Mussel Hub is a strength gym for everyone who walks in, from first session to personal best.",
};

/**
 * /about (PUBLIC-WEBSITE §2): story (placeholder), values (3, shared with home §12b), the space,
 * timeline (hidden until the owner supplies real milestones) [C-03].
 */
export default function AboutPage() {
  const { story, space, timeline } = aboutPage;
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
        ]}
        eyebrow={aboutPage.eyebrow}
        title={aboutPage.title}
        titleMuted={aboutPage.titleMuted}
        intro={aboutPage.intro}
        image={siteImages[aboutPage.image]}
      />

      <section aria-labelledby="story-title" className="mx-auto grid max-w-[1680px] gap-8 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-12 lg:px-12">
        <h2 id="story-title" className="text-heading-xl lg:col-span-4">
          {story.title}
        </h2>
        <div className="lg:col-span-7 lg:col-start-6">
          <p className="rounded-xl border border-dashed border-border-strong p-6 text-body-lg text-pretty text-fg-muted md:p-8">{story.placeholder}</p>
        </div>
      </section>

      <section aria-labelledby="values-title" className="mx-auto max-w-[1680px] px-5 pb-20 sm:px-8 md:pb-28 lg:px-12">
        <h2 id="values-title" className="text-heading-xl">
          What we value
        </h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-xl bg-border md:grid-cols-3">
          {community.values.map((v, i) => (
            <li key={v.title} data-reveal="up" className="flex flex-col gap-10 bg-bg-subtle p-6 md:p-8">
              <span className="text-stat-xl tabular-nums text-fg-muted">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="block text-heading-lg">{v.title}</span>
                <span className="mt-2 block text-body text-pretty text-fg-muted">{v.line}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {timeline.length > 0 && (
        <section aria-labelledby="timeline-title" className="mx-auto max-w-[1680px] px-5 pb-20 sm:px-8 md:pb-28 lg:px-12">
          <h2 id="timeline-title" className="text-heading-xl">
            Along the way
          </h2>
          <ol className="mt-10 border-b border-border">
            {timeline.map((t) => (
              <li key={t.year} className="grid gap-2 border-t border-border py-6 md:grid-cols-12">
                <span className="text-heading-lg tabular-nums md:col-span-3">{t.year}</span>
                <span className="text-body-lg md:col-span-9">{t.line}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="space-title" className="mx-auto max-w-[1680px] px-5 pb-20 sm:px-8 md:pb-28 lg:px-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 id="space-title" className="text-heading-xl">
              {space.title}
            </h2>
            <p className="mt-3 max-w-lg text-body-lg text-fg-muted">{space.body}</p>
          </div>
          <ArrowPill href={space.cta.href} tone="ink" className="self-start md:self-auto">
            {space.cta.label}
          </ArrowPill>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-12 lg:gap-4">
          {space.images.map((key, i) => {
            const image = siteImages[key];
            return (
              <li
                key={key}
                data-reveal="up"
                className={i === 0 ? "relative col-span-2 aspect-4/3 overflow-hidden rounded-xl md:col-span-6 md:row-span-2 md:aspect-auto" : "relative aspect-4/3 overflow-hidden rounded-xl md:col-span-6"}
              >
                <Image src={image.src} alt={image.alt} fill sizes={i === 0 ? "(min-width: 768px) 50vw, 100vw" : "(min-width: 768px) 50vw, 50vw"} className="object-cover" />
              </li>
            );
          })}
        </ul>
        <PlaceholderNote id="about" className="mt-8">
          {aboutPage.unconfirmed}
        </PlaceholderNote>
      </section>

      <PageCta title={aboutPage.cta.title} label={aboutPage.cta.label} href={aboutPage.cta.href} />
      <SiteMotion />
    </>
  );
}
