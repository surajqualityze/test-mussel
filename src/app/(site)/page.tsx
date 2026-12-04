import type { Metadata } from "next";
import { AmenitiesBento } from "./_components/AmenitiesBento";
import { Coaching } from "./_components/Coaching";
import { Community } from "./_components/Community";
import { FirstDay } from "./_components/FirstDay";
import { GymStats } from "./_components/GymStats";
import { Hero } from "./_components/Hero";
import { Journal } from "./_components/Journal";
import { Plans } from "./_components/Plans";
import { SiteMotion } from "./_components/SiteMotion";
import { SpaceIntro } from "./_components/SpaceIntro";
import { TrainingFit } from "./_components/TrainingFit";
import { TrainingZones } from "./_components/TrainingZones";

// SEO title pattern is "Mussel Hub · Gym in {Locality}, {City}" (SEO §2); the locality is not
// supplied yet (Q-01), so the title stays generic until it is.
export const metadata: Metadata = {
  title: { absolute: "Mussel Hub · Premium strength gym" },
  description: "A premium strength gym for people who show up. Book a free trial day.",
};

// Home (PUBLIC-WEBSITE §3, order approved 2026-12-04 [C-42]). F3.1: 1–5. F3.2: 6–10, 12b, 15, footer.
// F3.3: trainers and plans (11–12). F3.4: blog (14). §13 transformations stays out until real,
// consented stories exist (Phase 2, P2-7; CONTENT-PLACEHOLDERS): no slot is rendered for it.
export default function HomePage() {
  return (
    <>
      <Hero />
      <GymStats />
      <SpaceIntro />
      {/* Black band (sections 8–9): an inset rounded frame, echoing the hero's. */}
      <div className="px-3">
        <div data-tone="inverse" data-header-dark className="mx-auto max-w-[1680px] rounded-xl bg-bg text-fg md:rounded-2xl">
          <TrainingZones />
          <AmenitiesBento />
        </div>
      </div>
      <TrainingFit />
      <Coaching />
      <Plans />
      <Community />
      <Journal />
      <FirstDay />
      <SiteMotion />
    </>
  );
}
