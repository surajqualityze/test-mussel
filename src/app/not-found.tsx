import type { Metadata } from "next";
import { systemStates } from "@/content/site/system-states";
import { SiteButton } from "./(site)/_components/SiteButton";
import { SlimFooter } from "./(site)/_components/SiteFooter";
import { GoBack } from "./(site)/_components/system/actions";
import { SystemState } from "./(site)/_components/system/SystemState";

export const metadata: Metadata = { title: "Page not found" };

/** 404 (Figma 192:7289, 192:7323) for every address no route matches. The apps have their own. */
export default function NotFound() {
  return (
    <SystemState
      state={systemStates.notFound}
      actions={
        <>
          <SiteButton href="/" tone="dark">
            Go home
          </SiteButton>
          <GoBack />
        </>
      }
      help={
        <SiteButton href="/contact" tone="link">
          Contact us
        </SiteButton>
      }
      footer={<SlimFooter />}
    />
  );
}
