import Image from "next/image";
import { siteImages } from "@/content/site/images";
import { trainingZones, zonesHeading } from "@/content/site/space";
import { SnapCarousel } from "./SnapCarousel";

/**
 * Home §8 (PUBLIC-WEBSITE §3 row 8). Ref 4's outlined word behind ref 3's two-tone heading;
 * numbered zone panels with photos of men and women training.
 *
 * Phones, short screens, reduced motion and no-JS: a native snap row with controls.
 * Desktop with motion: `lib/gsap/sections` pins the section once and moves the row sideways
 * (scroll distance ≤ 150 % of the viewport), then marks it `data-pinned` (site.css hides the
 * controls and the scrollbar while it drives the row).
 */
export function TrainingZones() {
  return (
    <section
      data-zones
      aria-labelledby="zones-title"
      className="relative overflow-x-clip pt-20 pb-16 md:pt-28 lg:flex lg:min-h-svh lg:flex-col lg:justify-center lg:pt-24 lg:pb-10"
    >
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-4 overflow-hidden select-none md:top-8">
        <p
          data-zones-ghost
          className="text-outline pl-3 text-[24vw] leading-[0.8] font-semibold tracking-[-0.05em] whitespace-nowrap md:pl-6 lg:text-[19vw]"
        >
          ZONES
        </p>
      </div>

      <div className="relative grid gap-6 px-5 sm:px-8 lg:grid-cols-12 lg:items-end lg:gap-8 lg:px-12">
        <div className="lg:col-span-7">
          <p className="text-eyebrow text-accent-text uppercase">{zonesHeading.eyebrow}</p>
          <h2 id="zones-title" className="mt-4 text-display-lg text-balance">
            {zonesHeading.title} <span className="text-fg-muted">{zonesHeading.titleMuted}</span>
          </h2>
        </div>
        <p className="max-w-md text-body text-pretty text-fg-muted lg:col-span-4 lg:col-start-9">{zonesHeading.body}</p>
      </div>

      <SnapCarousel
        label="Training zones"
        count={trainingZones.length}
        listClassName="mt-12 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:scroll-px-8 sm:px-8 lg:mt-14 lg:scroll-px-12 lg:gap-6 lg:px-12"
        controlsClassName="mt-8 px-5 sm:px-8 lg:px-12"
        listProps={{ "data-zones-track": "" }}
        controlsProps={{ "data-zones-controls": "" }}
      >
        {trainingZones.map((zone, i) => {
          const image = siteImages[zone.image];
          const n = String(i + 1).padStart(2, "0");
          return (
            <li
              key={zone.name}
              data-zone
              className="w-[84%] max-w-[520px] shrink-0 snap-start sm:w-[60%] lg:w-[min(34vw,560px)] lg:max-w-none"
            >
              <article aria-labelledby={`zone-${i}`}>
                <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-surface lg:aspect-video">
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(min-width: 1024px) 560px, (min-width: 640px) 60vw, 84vw"
                    className="object-cover"
                  />
                </div>
                <div className="mt-5 grid grid-cols-[auto_1fr] gap-x-5">
                  <span aria-hidden className="text-outline text-display-lg tabular-nums lg:text-stat-xl">
                    {n}
                  </span>
                  <div className="pt-1">
                    <h3 id={`zone-${i}`} className="text-heading-lg">
                      <span className="sr-only">Zone {i + 1}: </span>
                      {zone.name}
                    </h3>
                    <p className="mt-2 text-body-sm text-pretty text-fg-muted">{zone.line}</p>
                    <ul aria-label="Equipment" className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-label">
                      {zone.equipment.map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <span aria-hidden className="size-1.5 rounded-full bg-accent" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </SnapCarousel>
    </section>
  );
}
