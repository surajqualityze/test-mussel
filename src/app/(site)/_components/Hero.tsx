import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import { gymSettings, heroCopy, prefetchFor, siteCtas, trainingTips } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { ArrowPill } from "./ArrowPill";
import { HeroStage } from "./HeroStage";
import { HeroTipsCard } from "./HeroTipsCard";

const image = siteImages.hero;

/** Floating card: compact, inset inside the photo frame from lg (ref 1); a snap row below it on phones. */
const card = "h-40 shrink-0 snap-start overflow-hidden rounded-xl w-[85%] sm:w-[calc(50%-6px)] md:w-auto lg:h-40";

/**
 * Home sections 2–5 (PUBLIC-WEBSITE §3): inset rounded photo frame, three-line headline,
 * CTAs and three floating cards in different materials. Server-rendered and fully readable
 * without JS; HeroStage adds the GSAP entrance and parallax after hydration.
 */
export function Hero() {
  return (
    <HeroStage className="relative px-3 pt-3">
      <div
        data-tone="inverse"
        className="relative mx-auto flex min-h-[max(min(calc(100svh-24px),920px),37.5rem)] max-w-[1680px] lg:min-h-[max(min(calc(100svh-24px),920px),47.5rem)] flex-col justify-end overflow-hidden rounded-xl bg-bg text-fg md:rounded-2xl"
      >
        {/* Parallax wrapper is taller than the frame so moving it down 8% never shows a gap (G-7). */}
        <div data-hero-parallax className="absolute inset-x-0 -top-[10%] bottom-0">
          <div data-hero-media className="relative size-full">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              loading="eager"
              fetchPriority="high"
              // Portrait screens crop a landscape photo with object-cover: its rendered width is
              // about 1.9x the frame height (frame ≈ 100svh, parallax wrapper 110%).
              sizes="(orientation: portrait) 190vh, (min-width: 1704px) 1680px, calc(100vw - 24px)"
              className="object-cover object-[42%_35%] lg:object-[50%_35%]"
            />
          </div>
        </div>
        <div aria-hidden className="scrim-hero absolute inset-0" />

        {/* From lg the cards sit inside the frame's bottom band, so the copy clears them. */}
        <div className="relative px-5 pt-24 pb-10 sm:px-8 md:pb-14 lg:px-12 lg:pb-56">
          <h1 id="hero-title" className="text-display-2xl text-balance text-fg">
            {heroCopy.lines.map((line) => (
              // The mask clips the rising line; padding keeps descenders (p, y) inside it.
              <span key={line} className="-mb-[0.08em] block overflow-hidden pb-[0.08em]">
                <span data-hero-line className="block">
                  {line}
                </span>
              </span>
            ))}
          </h1>

          <div data-hero-after className="mt-6 flex flex-col gap-7 md:mt-8">
            <p className="max-w-md text-body-lg text-pretty text-fg/75">{heroCopy.supporting}</p>
            <div className="flex flex-wrap items-center gap-3">
              <ArrowPill href={siteCtas.freeTrial.href}>{siteCtas.freeTrial.label}</ArrowPill>
              <ArrowPill href={siteCtas.seeTheSpace.href} tone="glass" arrow={false}>
                {siteCtas.seeTheSpace.label}
              </ArrowPill>
            </div>
          </div>
        </div>
      </div>

      {/* Floating info cards: a snap row below the frame on phones and tablets; inset inside the
          frame's bottom edge from lg, as in ref 1 (owner decision 2026-12-03). */}
      <ul
        aria-label="At a glance"
        className="relative z-10 -mx-3 mt-3 flex max-w-[1680px] snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pb-1 md:mx-auto md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:absolute lg:inset-x-3 lg:bottom-0 lg:mt-0 lg:gap-4 lg:px-12 lg:pb-8"
      >
        {/* (a) White solid: today's hours from settings. Hidden values are never invented [C-03]. */}
        <li data-hero-card className={`${card} flex flex-col justify-between border border-border-strong bg-surface p-5 text-fg lg:border-transparent`}>
          <div className="flex items-center gap-2 text-label text-fg-muted">
            <Clock aria-hidden className="size-4" />
            Opening hours
          </div>
          {gymSettings.hoursSummary ? (
            <p className="text-heading-lg">Open today · {gymSettings.hoursSummary}</p>
          ) : (
            <div data-placeholder="hours">
              <p className="text-heading-md">Timings coming soon</p>
              <p className="mt-1 text-body-sm text-fg-muted">Published here once the gym confirms them.</p>
            </div>
          )}
        </li>

        {/* (b) Dark glass: rotating training tips. */}
        <li data-hero-card data-tone="inverse" data-tone-canvas="none" className={card}>
          <HeroTipsCard tips={trainingTips} className="h-full" />
        </li>

        {/* (c) Lime solid: free-trial offer. */}
        <li data-hero-card className={card}>
          <Link
            href={siteCtas.freeTrial.href}
            prefetch={prefetchFor(siteCtas.freeTrial.href)}
            className="group flex h-full flex-col justify-between rounded-xl bg-accent p-5 text-accent-fg transition-[background-color,transform] duration-150 ease-out-quart hover:bg-accent-hover active:scale-[0.98]"
          >
            <span className="grid size-9 shrink-0 place-items-center self-end rounded-full bg-bg-inverse text-fg-inverse transition-transform duration-200 group-hover:rotate-45">
              <ArrowUpRight aria-hidden className="size-4" />
            </span>
            <span>
              <span className="block text-heading-md">Get a free trial day</span>
              <span className="mt-1 block text-body-sm">Request a day pass and see the space.</span>
            </span>
          </Link>
        </li>
      </ul>
    </HeroStage>
  );
}
