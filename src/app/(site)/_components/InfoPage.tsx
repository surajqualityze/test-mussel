import { clsx as cn } from "clsx";

/**
 * Frame shared by the informational and support pages (Figma Web · 01 and 02): a 1120 px column with
 * eyebrow, `h1` and intro. The fixed header (64/72 px) is part of the top padding.
 */
export function InfoPage({
  eyebrow,
  title,
  intro,
  spacious = false,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  /** Informational pages leave more room between sections than support pages. */
  spacious?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto flex max-w-[1216px] flex-col px-5 pt-26 pb-18 sm:px-8 lg:px-12 lg:pt-42 lg:pb-32", spacious ? "gap-12 lg:gap-20" : "gap-10 lg:gap-16")}>
      <header className="flex flex-col gap-3.5 lg:gap-5">
        <p className="text-web-eyebrow text-accent-text uppercase">{eyebrow}</p>
        <h1 className="max-w-[860px] text-web-display">{title}</h1>
        <p className="max-w-[720px] text-body text-fg-muted lg:text-body-lg">{intro}</p>
      </header>
      {children}
    </div>
  );
}

/** Tinted note line (Figma: r16, p20, info pair). */
export function InfoNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-[16px] bg-info-bg p-5 text-body-sm text-info">{children}</p>;
}
