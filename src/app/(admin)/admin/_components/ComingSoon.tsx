import type { LucideIcon } from "lucide-react";

/**
 * A page heading plus an honest empty state (COMPONENT-SYSTEM § Empty states: icon in a 48 px
 * circle, one-sentence title, one-sentence explanation) for shell pages whose feature isn't built.
 */
export function ComingSoon({ icon: Icon, title, badge, children }: { icon: LucideIcon; title: string; badge?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-adm-page-title">{title}</h1>
      <section aria-label={`${title}: not built yet`} className="rounded-lg border border-border bg-surface px-6 py-12 text-center shadow-xs">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-subtle text-accent-text">
          <Icon aria-hidden className="size-5" />
        </span>
        <p className="mt-4 text-adm-section">{badge ?? "Not built yet"}</p>
        <p className="mx-auto mt-2 max-w-md text-adm-body text-fg-muted">{children}</p>
      </section>
    </div>
  );
}
