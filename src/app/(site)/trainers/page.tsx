import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { coaching } from "@/content/site/membership";
import { trainersPage } from "@/content/site/pages";
import { PageCta } from "../_components/PageCta";
import { PageHero } from "../_components/PageHero";
import { PlaceholderNote } from "../_components/PlaceholderNote";
import { SiteMotion } from "../_components/SiteMotion";

export const metadata: Metadata = {
  title: "Personal Trainers",
  description: "Meet the coaching team at Mussel Hub. Trainer profiles are coming soon.",
};

/**
 * /trainers (PUBLIC-WEBSITE §2): the documented coming-soon treatment (CONTENT-PLACEHOLDERS:
 * silhouette + "Trainer profile coming soon") until real profiles exist. Trainer management is
 * Phase 2 [C-46]; no names, photos or qualifications are invented [C-03].
 */
export default function TrainersPage() {
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Trainers", href: "/trainers" },
        ]}
        eyebrow={trainersPage.eyebrow}
        title={trainersPage.title}
        titleMuted={trainersPage.titleMuted}
        intro={trainersPage.intro}
      />

      <section aria-labelledby="team-title" className="mx-auto max-w-[1680px] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <h2 id="team-title" className="sr-only">
          The team
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {Array.from({ length: trainersPage.comingSoonCards }, (_, i) => (
            <li key={i} data-trainer-placeholder className="flex flex-col rounded-xl border border-border bg-bg-subtle p-3">
              <div className="grid aspect-4/5 place-items-center rounded-lg bg-surface">
                <UserRound aria-hidden className="size-24 text-border-strong" strokeWidth={1} />
              </div>
              <p className="px-3 pt-5 pb-3 text-heading-md text-fg-muted">Trainer profile coming soon</p>
            </li>
          ))}
        </ul>
        <PlaceholderNote id="trainers" className="mt-8">
          {trainersPage.unconfirmed}
        </PlaceholderNote>
      </section>

      <section aria-labelledby="coaching-points-title" className="mx-auto max-w-[1680px] px-5 pb-20 sm:px-8 md:pb-28 lg:px-12">
        <h2 id="coaching-points-title" className="max-w-3xl text-display-lg text-balance">
          {coaching.title}
        </h2>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-xl bg-border md:grid-cols-3">
          {coaching.points.map((p, i) => (
            <li key={p.title} data-reveal="up" className="flex flex-col gap-8 bg-surface p-6 md:p-8">
              <span className="text-label text-fg-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="block text-heading-lg">{p.title}</span>
                <span className="mt-2 block text-body text-pretty text-fg-muted">{p.line}</span>
              </span>
            </li>
          ))}
        </ol>
        <PlaceholderNote id="coaching" className="mt-8">
          {coaching.unconfirmed}
        </PlaceholderNote>
      </section>

      <PageCta {...trainersPage.cta} />
      <SiteMotion />
    </>
  );
}
