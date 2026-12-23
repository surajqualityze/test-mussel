import type { Metadata } from "next";
import { helpPage } from "@/content/site/support";
import { HelpSearch } from "../_components/HelpSearch";
import { InfoPage } from "../_components/InfoPage";
import { SiteButton } from "../_components/SiteButton";

export const metadata: Metadata = { title: "Help Center", description: helpPage.intro };

/** /help (Figma 205:9204, 205:9793). */
export default function HelpPage() {
  return (
    <InfoPage eyebrow={helpPage.eyebrow} title={helpPage.title} intro={helpPage.intro}>
      <HelpSearch />
      <section aria-labelledby="more-help" data-tone="inverse" data-header-dark className="flex flex-col gap-4 rounded-xl bg-bg p-6 text-fg lg:flex-row lg:items-center lg:justify-between lg:p-10">
        <div className="flex flex-col gap-1.5">
          <h2 id="more-help" className="text-web-h3">
            {helpPage.more.title}
          </h2>
          <p className="text-body-sm text-fg-muted">{helpPage.more.body}</p>
        </div>
        <div className="flex flex-col gap-2.5 md:flex-row">
          <SiteButton href="/faqs" tone="primary">
            FAQs
          </SiteButton>
          <SiteButton href="/report">Report a problem</SiteButton>
          <SiteButton href="/contact">Contact us</SiteButton>
        </div>
      </section>
    </InfoPage>
  );
}
