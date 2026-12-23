import type { Metadata } from "next";
import Link from "next/link";
import { prefetchFor } from "@/content/site/home";
import { faqs, faqsPage } from "@/content/site/support";
import { InfoPage } from "../_components/InfoPage";
import { OpenFromHash } from "../_components/OpenFromHash";

export const metadata: Metadata = { title: "FAQs", description: faqsPage.intro };

/** Turns `[label](/path)` into links. */
function Answer({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? (
      <Link key={i} href={link[2]} prefetch={prefetchFor(link[2])} className="text-fg underline underline-offset-4">
        {link[1]}
      </Link>
    ) : (
      part
    );
  });
}

/** /faqs (Figma 205:9340, 205:9919): native disclosures, the first one open. */
export default function FaqsPage() {
  return (
    <InfoPage eyebrow={faqsPage.eyebrow} title={faqsPage.title} intro={faqsPage.intro}>
      <div className="max-w-[880px]">
        {faqs.map((f, i) => (
          <details key={f.id} id={f.id} open={i === 0} className="group scroll-mt-20 border-b border-border lg:scroll-mt-24">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 group-open:pb-3 [&::-webkit-details-marker]:hidden">
              <h2 className="text-web-h4 lg:text-web-h3">{f.q}</h2>
              <span aria-hidden className="text-web-h3 text-fg-muted group-open:text-fg">
                <span className="group-open:hidden">+</span>
                <span className="hidden group-open:inline">–</span>
              </span>
            </summary>
            <p className="pb-6 text-body text-fg-muted">
              <Answer text={f.a} />
            </p>
          </details>
        ))}
      </div>
      <OpenFromHash />
    </InfoPage>
  );
}
