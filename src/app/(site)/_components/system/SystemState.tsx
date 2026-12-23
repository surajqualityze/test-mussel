import { clsx as cn } from "clsx";
import { Logo } from "@/components/shared/Logo";
import type { SystemStateCopy } from "@/content/site/system-states";
import { SiteButton } from "../SiteButton";

const tones = {
  info: "bg-info-bg text-info",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  accent: "bg-accent-subtle text-accent-text",
};

/**
 * The one screen behind every shared system state (Figma 190:7174): minimal header, status, large
 * mark, message, actions, optional card and help line. Used by the root not-found and error files,
 * the /errors routes and the website's offline guard. The apps keep their own in-shell states.
 */
export function SystemState({
  state,
  info = state.info,
  actions,
  help,
  footer,
}: {
  state: SystemStateCopy;
  info?: SystemStateCopy["info"];
  actions: React.ReactNode;
  help: React.ReactNode;
  footer: React.ReactNode;
}) {
  const number = /^\d+$/.test(state.code);
  return (
    <div data-surface="site" className="flex min-h-dvh flex-col bg-bg text-fg">
      <header className="mx-auto flex h-16 w-full max-w-[1680px] shrink-0 items-center justify-between px-5 md:px-8 lg:h-18 lg:px-12">
        <Logo web />
        <SiteButton href="/help" tone="link">
          Help center
        </SiteButton>
      </header>
      <main id="main" tabIndex={-1} className="flex min-h-[720px] flex-1 flex-col items-start justify-center gap-5 px-5 pt-4 pb-6 outline-none md:items-center md:px-12 md:pt-10 md:pb-12 md:text-center lg:min-h-[828px] lg:gap-6 lg:pt-16 lg:pb-20">
        <p className={cn("inline-flex min-h-7 items-center gap-2 rounded-full px-3 py-1.5 text-web-eyebrow uppercase", tones[state.tone])}>
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" />
          {state.status}
        </p>
        {/* A word or a clock only repeats the message, so screen readers skip it. */}
        <p
          aria-hidden={!number}
          className={cn(
            "flex items-center leading-[0.9] font-semibold tracking-[-0.06em]",
            number ? "gap-3.25 text-[7.5rem] lg:gap-6.75 lg:text-[13.75rem]" : "gap-2.5 text-[4.5rem] lg:gap-6 lg:text-[10.5rem]",
          )}
        >
          {state.code}
          <span aria-hidden className={cn("shrink-0 rounded-full bg-accent", number ? "size-5 lg:size-9" : "size-3.5 lg:size-7.5")} />
        </p>
        <h1 tabIndex={-1} className="max-w-[720px] text-web-h2 lg:text-web-title outline-none">
          {state.title}
        </h1>
        <p className="max-w-[600px] text-body text-fg-muted lg:text-body-lg">{state.body}</p>
        <div className="flex flex-col items-start gap-3 pt-2 md:flex-row">{actions}</div>
        {info && (
          <div className="flex w-full max-w-[560px] flex-col gap-1.5 rounded-[16px] border border-border bg-bg-subtle p-5 text-left">
            <h2 className="text-web-h4">{info.title}</h2>
            <p className="text-body-sm text-fg-muted">{info.body}</p>
          </div>
        )}
        <p className="flex flex-wrap items-center gap-x-1.5 text-body-sm text-fg-muted md:justify-center">
          {state.helpLead} {help}
        </p>
      </main>
      {footer}
    </div>
  );
}
