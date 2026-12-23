"use client";

import { errorReference, systemStates } from "@/content/site/system-states";
import { FooterBar } from "../FooterBar";
import { SiteButton, buttonClass } from "../SiteButton";
import { SystemState } from "./SystemState";

/** 500, for the root error files. The reference card appears only when Next.js gives a digest to quote. */
export function ServerError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <SystemState
      state={systemStates.serverError}
      info={digest ? errorReference(digest) : undefined}
      actions={
        <>
          <button type="button" className={buttonClass("dark")} onClick={() => retry()}>
            Try again
          </button>
          <SiteButton href="/">Return home</SiteButton>
        </>
      }
      help={
        <SiteButton href="/report" tone="link">
          Report a problem
        </SiteButton>
      }
      footer={
        <footer data-tone="inverse" className="bg-bg text-fg">
          <FooterBar year={new Date().getFullYear()} slim />
        </footer>
      }
    />
  );
}
