import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { clsx as cn } from "clsx";
import { freeTrialHref } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { programBySlug, programs, programsPage } from "@/content/site/programs";
import { PageCta } from "../../_components/PageCta";
import { PageHero } from "../../_components/PageHero";
import { PlaceholderNote } from "../../_components/PlaceholderNote";
import { SiteMotion } from "../../_components/SiteMotion";

export function generateStaticParams() {
  return programs.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/programs/[slug]">): Promise<Metadata> {
  const program = programBySlug((await params).slug);
  // Unknown slugs 404 here too: metadata resolves before the response starts, so the status is a
  // real 404 on the first request (the page body alone would stream with a 200).
  if (!program) notFound();
  return { title: `${program.name} Program`, description: program.summary };
}

/** /programs/[slug] (PUBLIC-WEBSITE §2): who it's for, a sample week, exercises from the library. */
export default async function ProgramPage({ params }: PageProps<"/programs/[slug]">) {
  const program = programBySlug((await params).slug);
  if (!program) notFound();
  const others = programs.filter((p) => p.slug !== program.slug);

  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Programs", href: "/programs" },
          { label: program.name, href: `/programs/${program.slug}` },
        ]}
        eyebrow="Program"
        title={`${program.name}.`}
        titleMuted={program.tagline}
        intro={program.summary}
        image={siteImages[program.image]}
      />

      <div className="mx-auto grid max-w-[1680px] gap-20 px-5 py-20 sm:px-8 md:py-28 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-24 lg:px-12">
        <section aria-labelledby="who-title" className="lg:col-span-5">
          <h2 id="who-title" className="text-heading-xl">
            Who it’s for
          </h2>
          <ul className="mt-8 border-b border-border">
            {program.forWho.map((line) => (
              <li key={line} className="border-t border-border py-5 text-body-lg text-pretty">
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="exercises-title" className="lg:col-span-6 lg:col-start-7">
          <h2 id="exercises-title" className="text-heading-xl">
            Exercises you’ll learn
          </h2>
          <ul className="mt-8 flex flex-wrap gap-2">
            {program.exercises.map((e) => (
              <li key={e.name} className="inline-flex h-10 items-center gap-3 rounded-full border border-border-strong pr-2 pl-4 text-body-sm">
                {e.name}
                <span className="rounded-full bg-bg-subtle px-2.5 py-0.5 text-label text-fg-muted">{e.level}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="week-title" className="lg:col-span-12">
          <h2 id="week-title" className="text-heading-xl">
            A sample week
          </h2>
          <ol className="mt-8 grid gap-2 sm:grid-cols-7 lg:gap-3">
            {program.week.map((d) => (
              <li
                key={d.day}
                data-day={d.focus ? "training" : "rest"}
                className={cn(
                  "flex gap-4 rounded-lg p-4 sm:min-h-52 sm:flex-col sm:justify-between lg:p-5",
                  d.focus ? "bg-bg-inverse text-fg-inverse" : "border border-dashed border-border-strong text-fg-muted",
                )}
              >
                <span className="w-10 shrink-0 text-label uppercase sm:w-auto">{d.day}</span>
                <span>
                  <span className="block text-body font-medium text-balance">{d.focus ?? (d.detail ? "Easy day" : "Rest")}</span>
                  {d.detail && <span className={cn("mt-1 block text-body-sm", d.focus && "opacity-75")}>{d.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
          <PlaceholderNote id="program" className="mt-8">
            {programsPage.unconfirmed}
          </PlaceholderNote>
        </section>
      </div>

      <nav aria-label="Other programs" className="mx-auto max-w-[1680px] px-5 pb-20 sm:px-8 md:pb-28 lg:px-12">
        <h2 className="text-label text-fg-muted">Other programs</h2>
        <ul className="mt-4 grid border-b border-border sm:grid-cols-3">
          {others.map((p) => (
            <li key={p.slug} className="border-t border-border sm:border-t-0 sm:border-l sm:first:border-l-0">
              <Link href={`/programs/${p.slug}`} className="group flex items-center justify-between gap-4 py-6 sm:px-6 sm:first:pl-0">
                <span>
                  <span className="block text-heading-lg">{p.name}</span>
                  <span className="mt-1 block text-body-sm text-fg-muted">{p.tagline}</span>
                </span>
                <ArrowUpRight aria-hidden className="size-5 shrink-0 transition-transform duration-200 group-hover:rotate-45" strokeWidth={1.75} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <PageCta title="Start with a free trial." label="Try for free" href={freeTrialHref} />
      <SiteMotion />
    </>
  );
}
