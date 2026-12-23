import type { LegalDoc } from "@/content/site/legal";
import { legalDates, legalDraftNote } from "@/content/site/legal";
import { SelectMark } from "./FormParts";
import { LegalToc } from "./LegalToc";

/** "2. Information we collect" → "information-we-collect": stays the same if sections are renumbered. */
const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/^\d+\.\s*/, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-");

/** One layout for the six legal pages (Figma Web · 03, 201:7756 and siblings). */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const sections = doc.sections.map((s) => ({ ...s, id: slug(s.title) }));
  const toc = sections.map(({ id, title }) => ({ id, title }));
  return (
    <div className="mx-auto max-w-[1216px] px-5 pt-26 pb-18 sm:px-8 lg:px-12 lg:pt-42 lg:pb-30">
      <header className="flex flex-col gap-3.5 pb-8 lg:gap-4.5 lg:pb-14">
        <p className="text-web-eyebrow text-accent-text uppercase">Legal</p>
        <h1 className="text-web-h2 lg:text-web-display">{doc.title}</h1>
        <p className="text-body text-fg-muted lg:text-body-lg">{doc.intro}</p>
        <div className="flex flex-col gap-1 text-body-sm text-fg-muted md:flex-row md:gap-6">
          {legalDates.map((d) => (
            <p key={d}>{d}</p>
          ))}
        </div>
        <p data-placeholder="legal" className="flex gap-3 rounded-md bg-warning-bg p-4 text-body-sm text-warning">
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" />
          {legalDraftNote}
        </p>
      </header>

      <div className="flex flex-col gap-7 pt-2 lg:flex-row lg:gap-20 lg:pt-6">
        <nav aria-label="On this page" className="hidden w-60 shrink-0 self-start lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-3">
          <p className="text-web-eyebrow text-fg-muted uppercase">On this page</p>
          <LegalToc sections={toc} />
        </nav>
        <details className="group rounded-md border border-border-strong lg:hidden">
          <summary className="flex h-11 cursor-pointer list-none items-center justify-between rounded-md px-4 text-web-label [&::-webkit-details-marker]:hidden">
            On this page
            <SelectMark className="transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <nav aria-label="On this page" className="border-t border-border p-4">
            <LegalToc sections={toc} />
          </nav>
        </details>

        <article className="flex max-w-[720px] flex-col gap-8 lg:gap-10">
          {sections.map((s) => (
            <section key={s.id} aria-labelledby={s.id} className="flex flex-col gap-3 text-body-sm text-fg-muted lg:text-body">
              <h2 id={s.id} className="scroll-mt-24 text-web-h4 text-fg lg:text-web-h3">
                {s.title}
              </h2>
              {s.text?.map((t) => (
                <p key={t}>{t}</p>
              ))}
              {s.bullets && (
                <ul className="flex flex-col gap-3">
                  {s.bullets.map((b) => (
                    <li key={b} className="flex gap-2.5">
                      <span aria-hidden className="text-accent-text">
                        •
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
