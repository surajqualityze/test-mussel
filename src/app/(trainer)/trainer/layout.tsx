import type { Viewport } from "next";
import { plusJakarta } from "@/lib/fonts/plus-jakarta";
import { cn } from "@/lib/utils";

export const metadata = { title: { default: "Trainer portal", template: "%s · Trainer portal" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

/** The Trainer Portal (Figma C-81): White glass over the ambient navy, Plus Jakarta Sans. */
export default function TrainerLayout({ children }: LayoutProps<"/trainer">) {
  return (
    <div data-surface="glass" data-portal="trainer" className={cn(plusJakarta.variable, "relative isolate min-h-dvh overflow-x-clip font-glass text-fg")}>
      <div aria-hidden className="trainer-ambient fixed inset-0 -z-20" />
      {children}
    </div>
  );
}
