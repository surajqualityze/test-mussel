import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { siteCtas } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { programs, programsPage } from "@/content/site/programs";
import { PageCta } from "../_components/PageCta";
import { PageHero } from "../_components/PageHero";
import { PlaceholderNote } from "../_components/PlaceholderNote";
import { SiteMotion } from "../_components/SiteMotion";

export const metadata: Metadata = {
  title: "Training Programs",
  description: "Strength, fat loss, beginners and functional training: who each program is for and what a week looks like.",
};

/** /programs (PUBLIC-WEBSITE §2): the four programs as large photo cards, two by two. */
export default function ProgramsPage() {
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Programs", href: "/programs" },
        ]}
        eyebrow={programsPage.eyebrow}
        title={programsPage.title}
        titleMuted={programsPage.titleMuted}
        intro={programsPage.intro}
      />

      <section aria-label="Programs" className="mx-auto max-w-[1680px] px-5 pt-14 pb-24 sm:px-8 md:pt-20 md:pb-32 lg:px-12">
        <ul className="grid gap-3 md:grid-cols-2 lg:gap-4">
          {programs.map((p, i) => {
            const image = siteImages[p.image];
            return (
              <li key={p.slug} data-reveal="up">
                <Link
                  href={`/programs/${p.slug}`}
                  className="group relative flex aspect-4/5 flex-col justify-end overflow-hidden rounded-xl bg-bg-inverse text-fg-inverse sm:aspect-4/3 md:rounded-2xl"
                >
                  <Image
                    src={image.src}
                    alt=""
                    fill
                    sizes="(min-width: 1704px) 820px, (min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.03]"
                  />
                  <span aria-hidden className="scrim-caption absolute inset-0" />
                  <span className="relative flex items-end justify-between gap-6 p-6 md:p-8">
                    <span>
                      <span className="text-label tabular-nums opacity-80">{String(i + 1).padStart(2, "0")}</span>
                      <span className="mt-2 block text-display-lg">{p.name}</span>
                      <span className="mt-2 block max-w-sm text-body text-pretty opacity-85">{p.tagline}</span>
                    </span>
                    <span
                      aria-hidden
                      className="grid size-12 shrink-0 place-items-center rounded-full bg-fg-inverse text-bg-inverse transition-transform duration-200 group-hover:rotate-45"
                    >
                      <ArrowUpRight className="size-5" strokeWidth={1.75} />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <PlaceholderNote id="programs" className="mt-8">
          {programsPage.unconfirmed}
        </PlaceholderNote>
      </section>

      <PageCta title="Not sure which fits? Try a session and ask a coach." label={siteCtas.freeTrial.label} href={siteCtas.freeTrial.href} />
      <SiteMotion />
    </>
  );
}
