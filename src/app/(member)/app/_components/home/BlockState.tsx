import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

/** A block's loading shape: soft teal bars, no spinner (MEMBER-APPLICATION §4: per-block skeletons). */
export function BlockSkeleton({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("space-y-3", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={cn("h-4 rounded-full bg-surface-raised motion-safe:animate-pulse", i === 0 ? "w-2/5" : "w-4/5")} />
      ))}
    </div>
  );
}

/** A block that couldn't load: says what, and offers to try again. Never a wrong zero (STREAKS §9). */
export function BlockError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3">
      <p className="text-app-body-sm text-fg-muted">Couldn&apos;t load {what}.</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-app-body-sm text-accent-text hover:bg-accent-subtle focus-visible:outline-2 focus-visible:outline-ring"
      >
        <RotateCw aria-hidden className="size-4" />
        Try again
      </button>
    </div>
  );
}
