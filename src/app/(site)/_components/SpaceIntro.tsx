import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { clsx as cn } from "clsx";
import { prefetchFor } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { facilityAreas, spaceIntro } from "@/content/site/space";
import { ArrowPill } from "./ArrowPill";
import { SnapCarousel } from "./SnapCarousel";

/**
 * Home §7 (PUBLIC-WEBSITE §3 row 7, ref 1 second section with ref 3's two-tone statement).
 * 5/7 grid: the statement holds still on the left while the photo row bleeds off the right
 * edge. Cards alternate tall 4:5 and square 1:1, so the row reads as a sequence, not a grid.
 */
export function SpaceIntro() {
  const href = spaceIntro.more.href;
  return (
    <section
      id="facilities"
      aria-labelledby="space-title"
      className="mx-auto max-w-[1680px] scroll-mt-20 overflow-x-clip px-5 py-24 sm:px-8 md:py-32 lg:px-12 lg:py-40"
    >
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col lg:col-span-5 lg:pr-10">
          <p className="inline-flex h-8 w-fit items-center rounded-full border border-border-strong px-3.5 text-label">
            {spaceIntro.chip}
          </p>
          <h2 id="space-title" data-reveal="words" className="mt-6 text-heading-xl text-balance">
            {spaceIntro.statement} <span className="text-fg-muted">{spaceIntro.statementMuted}</span>
          </h2>
          <p data-reveal="up" className="mt-6 max-w-md text-body-lg text-pretty text-fg-muted">
            {spaceIntro.body}
          </p>
          <div data-reveal="up" className="mt-10">
            <ArrowPill href={href} tone="ink" size="md">
              {spaceIntro.more.label}
            </ArrowPill>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7">
          <SnapCarousel
            label="Areas of the gym"
            count={facilityAreas.length}
            // Bleeds to the screen edge on phones and to the container edge on desktop.
            listClassName="-mx-5 flex snap-x snap-mandatory scroll-px-5 items-start gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mr-[calc(-3rem-max(0px,(100vw-1680px)/2))] lg:ml-0 lg:gap-4 lg:scroll-px-0 lg:pl-0 lg:pr-12"
            controlsClassName="mt-8"
          >
            {facilityAreas.map((area, i) => {
              const tall = i % 2 === 0;
              const image = siteImages[area.image];
              return (
                <li
                  key={area.name}
                  data-reveal="clip"
                  className={cn(
                    "shrink-0 snap-start",
                    tall ? "w-[78%] sm:w-[46%] lg:w-[min(30vw,460px)]" : "w-[64%] sm:w-[38%] lg:w-[min(24vw,368px)]",
                  )}
                >
                  <Link
                    href={href}
                    prefetch={prefetchFor(href)}
                    className={cn(
                      "group relative block overflow-hidden rounded-xl bg-bg-subtle",
                      tall ? "aspect-4/5" : "aspect-square",
                    )}
                  >
                    <div data-reveal-media className="absolute inset-0">
                      <Image
                        src={image.src}
                        alt={image.alt}
                        fill
                        sizes={tall ? "(min-width: 1024px) 460px, (min-width: 640px) 46vw, 78vw" : "(min-width: 1024px) 368px, (min-width: 640px) 38vw, 64vw"}
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                    <div aria-hidden className="scrim-caption absolute inset-0" />
                    <span className="absolute top-4 left-4 inline-flex h-8 items-center rounded-full bg-surface px-3.5 text-label text-fg">
                      {area.name}
                    </span>
                    {tall && (
                      <span
                        aria-hidden
                        className="absolute top-4 right-4 grid size-11 place-items-center rounded-full bg-accent text-accent-fg transition-transform duration-200 group-hover:rotate-45"
                      >
                        <ArrowUpRight className="size-5" strokeWidth={1.75} />
                      </span>
                    )}
                    <p className="absolute inset-x-4 bottom-4 max-w-[30ch] text-body-sm text-fg-inverse">{area.caption}</p>
                  </Link>
                </li>
              );
            })}
          </SnapCarousel>
        </div>
      </div>
    </section>
  );
}
