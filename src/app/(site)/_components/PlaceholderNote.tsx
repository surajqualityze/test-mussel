import { CircleDashed } from "lucide-react";
import { clsx as cn } from "clsx";

/**
 * Visible marker for copy the gym has not confirmed yet [C-03, C-43]. Every unverified claim on
 * the website sits in a section that shows one of these, naming the claims. When the owner
 * confirms them, set the content's `unconfirmed` to null and the note disappears.
 * `data-placeholder` lets tests and reviewers find every one.
 */
export function PlaceholderNote({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <p data-placeholder={id} className={cn("flex max-w-2xl items-start gap-2 text-body-sm text-fg-muted", className)}>
      <CircleDashed aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
      <span>
        <span className="font-medium text-fg">Placeholder.</span> {children}
      </span>
    </p>
  );
}
