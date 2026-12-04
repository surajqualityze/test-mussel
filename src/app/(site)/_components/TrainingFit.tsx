import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { prefetchFor } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { fitHeading, trainingFormats } from "@/content/site/story";
import { ActiveRows } from "./ActiveRows";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * Home §10 "Training that fits you" (owner-approved 2026-12-04; ref 2/3 numbered editorial list).
 * Desktop: one large sticky photo on the left follows the active row on the right, so the
 * section reads as a single editorial spread rather than a grid of cards. Phones: the same list
 * with a square thumbnail on every row.
 */
export function TrainingFit() {
  return (
    <section aria-labelledby="fit-title" className="mx-auto max-w-[1680px] px-5 py-24 sm:px-8 md:py-32 lg:px-12 lg:py-40">
      <ActiveRows className="grid gap-12 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-14">
        <header className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:pl-6">
          <p className="text-eyebrow text-accent-text uppercase">{fitHeading.eyebrow}</p>
          <h2 id="fit-title" className="mt-4 text-display-lg text-balance">
            {fitHeading.title} <span className="text-fg-muted">{fitHeading.titleMuted}</span>
          </h2>
          <p data-reveal="up" className="mt-6 max-w-lg text-body-lg text-pretty text-fg-muted">
            {fitHeading.body}
          </p>
          {fitHeading.unconfirmed && (
            <PlaceholderNote id="training-formats" className="mt-6">
              {fitHeading.unconfirmed}
            </PlaceholderNote>
          )}
        </header>

        {/* Desktop photo: every format's image is stacked; CSS shows the active one. */}
        <div
          aria-hidden
          className="relative hidden overflow-hidden rounded-2xl bg-bg-subtle lg:sticky lg:top-24 lg:col-span-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:block lg:aspect-4/5 lg:max-h-[calc(100svh-8rem)] lg:w-full lg:self-start"
        >
          {trainingFormats.map((f, i) => {
            const image = siteImages[f.image];
            return (
              <div key={f.name} data-fit-img={i} className="absolute inset-0">
                <Image src={image.src} alt="" fill sizes="(min-width: 1704px) 820px, 48vw" className="object-cover" />
                <div className="scrim-caption absolute inset-0" />
                <p className="absolute bottom-6 left-6 flex items-baseline gap-3 text-fg-inverse">
                  <span className="text-stat-xl tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-heading-md">{f.name}</span>
                </p>
              </div>
            );
          })}
        </div>

        <ol className="border-b border-border lg:col-span-6 lg:col-start-7 lg:row-start-2 lg:pl-6">
          {trainingFormats.map((f, i) => {
            const image = siteImages[f.image];
            return (
              <li key={f.name} data-row={i} className="border-t border-border">
                <Link
                  href={f.href}
                  prefetch={prefetchFor(f.href)}
                  className="group grid grid-cols-[1fr_auto] items-start gap-x-5 py-6 lg:py-8"
                >
                  <span>
                    <span
                      data-row-num
                      className="inline-grid h-7 min-w-11 place-items-center rounded-full border border-border-strong px-2 text-label tabular-nums transition-colors duration-200"
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span data-row-name className="mt-3 block text-heading-lg transition-colors duration-200">
                      {f.name}
                    </span>
                    <span className="mt-2 block max-w-md text-body-sm text-pretty text-fg-muted lg:text-body">{f.line}</span>
                    <span className="mt-3 flex items-center gap-2 text-label">
                      <span aria-hidden className="h-px w-4 bg-accent-text" />
                      {f.forWho}
                    </span>
                  </span>
                  {/* Phones: the photo rides with its row. Desktop: an arrow; the photo is on the left. */}
                  <span className="relative size-24 overflow-hidden rounded-lg bg-bg-subtle sm:size-32 lg:hidden">
                    <Image src={image.src} alt={image.alt} fill sizes="128px" className="object-cover" />
                  </span>
                  <span
                    aria-hidden
                    className="mt-1 hidden size-11 place-items-center rounded-full border border-border-strong transition-[background-color,color,rotate] duration-200 group-hover:rotate-45 group-hover:bg-bg-inverse group-hover:text-fg-inverse lg:grid"
                  >
                    <ArrowUpRight className="size-5" strokeWidth={1.75} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </ActiveRows>
    </section>
  );
}
