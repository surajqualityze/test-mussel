import type { Metadata } from "next";
import Image from "next/image";
import { clsx as cn } from "clsx";
import { siteImages } from "@/content/site/images";
import { facilitiesPage } from "@/content/site/pages";
import { facilityAreas, placeholderNote, trainingZones } from "@/content/site/space";
import { AmenitiesBento } from "../_components/AmenitiesBento";
import { PageCta } from "../_components/PageCta";
import { PageHero } from "../_components/PageHero";
import { PlaceholderNote } from "../_components/PlaceholderNote";
import { SiteMotion } from "../_components/SiteMotion";

export const metadata: Metadata = {
  title: "Gym Facilities & Equipment",
  description: "Strength, muscle building, functional and conditioning zones, the equipment in each, and the amenities around them.",
};

/**
 * /facilities (PUBLIC-WEBSITE §2): zones with their full equipment lists, the amenities bento
 * from home §9 in its dark frame, and a gallery. Same placeholder content as home §7–9 (Q-17d).
 */
export default function FacilitiesPage() {
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Facilities", href: "/facilities" },
        ]}
        eyebrow={facilitiesPage.eyebrow}
        title={facilitiesPage.title}
        titleMuted={facilitiesPage.titleMuted}
        intro={facilitiesPage.intro}
        image={siteImages[facilitiesPage.image]}
      />

      <section aria-labelledby="zones-title" className="mx-auto max-w-[1680px] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <h2 id="zones-title" className="text-heading-xl">
          Training zones
        </h2>
        <ol className="mt-10 grid gap-16 md:gap-24">
          {trainingZones.map((z, i) => {
            const image = siteImages[z.image];
            return (
              <li key={z.name} className="grid items-center gap-8 md:grid-cols-12 md:gap-8">
                <div
                  data-reveal="clip"
                  className={cn("relative aspect-4/3 overflow-hidden rounded-xl bg-bg-subtle md:col-span-7", i % 2 === 1 && "md:order-2 md:col-start-6")}
                >
                  <div data-reveal-media className="absolute inset-0">
                    <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1704px) 940px, (min-width: 768px) 56vw, 100vw" className="object-cover" />
                  </div>
                </div>
                <div className={cn("md:col-span-4", i % 2 === 1 ? "md:order-1 md:col-start-1" : "md:col-start-9")}>
                  <p className="text-label text-fg-muted tabular-nums">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-3 text-display-lg md:max-lg:text-heading-xl">{z.name}</h3>
                  <p className="mt-4 text-body-lg text-pretty text-fg-muted">{z.line}</p>
                  <ul className="mt-6 border-b border-border">
                    {z.equipment.map((e) => (
                      <li key={e} className="border-t border-border py-3 text-body">
                        {e}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="px-3">
        <div data-tone="inverse" data-header-dark className="mx-auto max-w-[1680px] rounded-xl bg-bg text-fg md:rounded-2xl">
          <AmenitiesBento />
        </div>
      </div>

      <section aria-labelledby="gallery-title" className="mx-auto max-w-[1680px] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <h2 id="gallery-title" className="text-heading-xl">
          {facilitiesPage.galleryTitle}
        </h2>
        <ul className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-6 lg:gap-4">
          {facilityAreas.map((a, i) => {
            const image = siteImages[a.image];
            return (
              <li key={a.name} data-reveal="up" className={cn(i < 2 ? "col-span-2 lg:col-span-3" : "lg:col-span-2", i === 4 && "col-span-2 lg:col-span-2")}>
                <figure>
                  <div className={cn("relative overflow-hidden rounded-xl bg-bg-subtle", i < 2 ? "aspect-16/10" : "aspect-4/5")}>
                    <Image src={image.src} alt={image.alt} fill sizes={i < 2 ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 33vw, 50vw"} className="object-cover" />
                  </div>
                  <figcaption className="mt-3 text-body-sm">
                    <span className="font-medium">{a.name}</span> <span className="text-fg-muted">{a.caption}</span>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
        <PlaceholderNote id="facilities" className="mt-8">
          {placeholderNote}
        </PlaceholderNote>
      </section>

      <PageCta {...facilitiesPage.cta} />
      <SiteMotion />
    </>
  );
}
