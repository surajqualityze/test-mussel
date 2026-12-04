import Image from "next/image";
import Link from "next/link";
import { clsx as cn } from "clsx";
import { prefetchFor, siteCtas } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { firstDay } from "@/content/site/story";
import { ArrowPill } from "./ArrowPill";
import { PlaceholderNote } from "./PlaceholderNote";

/** Photos step up towards the last stage on desktop, so the row reads as a climb. */
const rise = ["lg:mt-32", "lg:mt-20", "lg:mt-8"];

/**
 * Home §15 "Your first day starts here" (owner-approved 2026-12-04 [C-42]; replaces the old
 * final CTA). Three stages on a drawn line: horizontal on desktop, a vertical timeline on
 * phones. Ends in the lime free-trial band.
 */
export function FirstDay() {
  const steps = firstDay.steps;
  return (
    <section aria-labelledby="first-day-title" className="mx-auto max-w-[1680px] px-5 py-24 sm:px-8 md:py-32 lg:px-12 lg:py-40">
      <header className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-8">
        <div className="lg:col-span-8">
          <p className="text-eyebrow text-accent-text uppercase">{firstDay.eyebrow}</p>
          <h2 id="first-day-title" data-reveal="words" className="mt-4 text-display-xl text-balance">
            {firstDay.title}
          </h2>
        </div>
        <p className="text-label text-fg-muted lg:col-span-3 lg:col-start-10 lg:text-right">
          {steps.length} steps from first visit to first session
        </p>
      </header>

      <ol className="relative mt-14 grid gap-12 pl-8 lg:mt-20 lg:grid-cols-3 lg:gap-8 lg:pl-0">
        {/* The journey line: vertical on phones, horizontal from lg. GSAP draws it in. */}
        <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-px bg-border lg:top-[5px] lg:right-0 lg:bottom-auto lg:left-0 lg:h-px lg:w-auto">
          <span data-draw className="absolute inset-0 origin-top bg-fg lg:origin-left" />
        </span>

        {steps.map((step, i) => {
          const image = siteImages[step.image];
          const last = i === steps.length - 1;
          return (
            <li key={step.title} className="relative lg:pt-12">
              <span
                aria-hidden
                className={cn(
                  "absolute top-1.5 -left-8 size-[11px] rounded-full ring-4 ring-bg lg:top-0 lg:left-0",
                  last ? "bg-accent" : "bg-fg",
                )}
              />
              <p className="text-label text-fg-muted tabular-nums">Step {String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-2 text-heading-xl">{step.title}</h3>
              <p className="mt-3 max-w-sm text-body text-pretty text-fg-muted">{step.line}</p>
              <div data-reveal="clip" className={cn("mt-8 max-w-md", rise[i])}>
                <div className="relative aspect-16/10 overflow-hidden rounded-xl bg-bg-subtle lg:aspect-4/5">
                  <div data-reveal-media className="absolute inset-0">
                    <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1704px) 520px, (min-width: 1024px) 30vw, 90vw" className="object-cover" />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Final CTA band. */}
      <div
        data-reveal="up"
        className="mt-20 grid gap-8 rounded-2xl bg-accent px-6 py-10 text-accent-fg sm:px-10 md:py-14 lg:mt-28 lg:grid-cols-12 lg:items-end lg:px-14 lg:py-16"
      >
        <div className="lg:col-span-8">
          <p className="text-display-lg text-balance">{firstDay.cta.title}</p>
          <p className="mt-4 text-body-lg">{firstDay.cta.body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 lg:col-span-4 lg:justify-end">
          <ArrowPill href={siteCtas.freeTrial.href} tone="ink">
            {siteCtas.freeTrial.label}
          </ArrowPill>
          <Link
            href={firstDay.cta.secondary.href}
            prefetch={prefetchFor(firstDay.cta.secondary.href)}
            className="text-label underline decoration-1 underline-offset-4 hover:decoration-2"
          >
            {firstDay.cta.secondary.label}
          </Link>
        </div>
      </div>
      {firstDay.unconfirmed && (
        <PlaceholderNote id="first-day" className="mt-6">
          {firstDay.unconfirmed}
        </PlaceholderNote>
      )}
    </section>
  );
}
