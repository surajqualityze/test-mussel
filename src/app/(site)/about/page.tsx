import type { Metadata } from "next";
import { plansHref } from "@/content/site/home";
import { aboutPage } from "@/content/site/informational";
import { InfoPage } from "../_components/InfoPage";
import { SiteButton } from "../_components/SiteButton";

export const metadata: Metadata = { title: "About", description: aboutPage.intro };

/** /about (Figma 203:8668, 203:9076). */
export default function AboutPage() {
  const { principles } = aboutPage;
  return (
    <InfoPage eyebrow={aboutPage.eyebrow} title={aboutPage.title} intro={aboutPage.intro} spacious>
      <ul className="grid gap-4 md:grid-cols-3 lg:gap-6">
        {aboutPage.parts.map((p) => (
          <li key={p.title} className="flex flex-col gap-2.5 rounded-xl bg-bg-subtle p-6 lg:p-8">
            <span aria-hidden className="size-2.5 rounded-full bg-accent" />
            <h2 className="text-web-h3">{p.title}</h2>
            <p className="text-body text-fg-muted">{p.body}</p>
          </li>
        ))}
      </ul>

      <section aria-labelledby="principles-title" data-tone="inverse" data-header-dark className="flex flex-col gap-5 rounded-xl bg-bg p-7 text-fg lg:gap-7 lg:rounded-2xl lg:p-14">
        <p className="text-web-eyebrow text-accent-text uppercase">{principles.eyebrow}</p>
        <h2 id="principles-title" className="text-web-h2 lg:text-web-title">
          {principles.title}
        </h2>
        <ul className="grid gap-5 md:grid-cols-3 lg:gap-10">
          {principles.items.map((p) => (
            <li key={p.title} className="flex flex-col gap-2">
              <h3 className="text-web-h4">{p.title}</h3>
              <p className="text-body-sm text-fg-muted">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-cta" className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <h2 id="about-cta" className="text-web-h2">
          {aboutPage.cta}
        </h2>
        <div className="flex flex-wrap gap-2.5">
          <SiteButton href="/contact" tone="dark">
            Contact us
          </SiteButton>
          <SiteButton href={plansHref}>View plans</SiteButton>
        </div>
      </section>
    </InfoPage>
  );
}
