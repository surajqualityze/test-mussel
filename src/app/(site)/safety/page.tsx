import type { Metadata } from "next";
import { safetyPage } from "@/content/site/informational";
import { InfoNote, InfoPage } from "../_components/InfoPage";

export const metadata: Metadata = { title: "Safety Guidelines", description: "General guidance for training safely at the gym." };

/** /safety (Figma 203:8960, 203:9338). */
export default function SafetyPage() {
  return (
    <InfoPage eyebrow={safetyPage.eyebrow} title={safetyPage.title} intro={safetyPage.intro} spacious>
      <ul className="grid items-start gap-4 md:grid-cols-2 lg:gap-6">
        {safetyPage.topics.map((t) => (
          <li key={t.title} className="flex flex-col gap-2.5 rounded-xl bg-bg-subtle p-6 lg:p-8">
            <span aria-hidden className="size-2.5 rounded-full bg-accent" />
            <h2 className="text-web-h3">{t.title}</h2>
            <p className="text-body text-fg-muted">{t.body}</p>
          </li>
        ))}
      </ul>
      <InfoNote>{safetyPage.note}</InfoNote>
    </InfoPage>
  );
}
