import type { LegalPage } from "@/content/site/pages";
import { PageHero } from "./PageHero";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * /privacy and /terms until the legal text exists (Q-04, DPDP Act 2023). States what the page
 * will cover; never stands in for the policy itself [C-03].
 */
export function LegalPlaceholder({ page, href }: { page: LegalPage; href: string }) {
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: page.title, href },
        ]}
        eyebrow={page.eyebrow}
        title={page.title}
        intro={page.intro}
      />
      <section aria-labelledby="covers-title" className="mx-auto max-w-[1680px] px-5 py-20 sm:px-8 md:py-28 lg:px-12">
        <div className="max-w-3xl">
          <h2 id="covers-title" className="text-heading-xl">
            What it will cover
          </h2>
          <ul className="mt-8 border-b border-border">
            {page.covers.map((c) => (
              <li key={c} className="border-t border-border py-4 text-body-lg">
                {c}
              </li>
            ))}
          </ul>
          <PlaceholderNote id="legal" className="mt-8">
            This page is a placeholder. The final text needs legal review before launch.
          </PlaceholderNote>
        </div>
      </section>
    </>
  );
}
