import type { Viewport } from "next";
import { plusJakarta } from "@/lib/fonts/plus-jakarta";
import { cn } from "@/lib/utils";

export const metadata = { robots: { index: false, follow: false } };
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

/** The Trainer Portal (Figma C-81): White glass surface, Plus Jakarta Sans. */
export default function TrainerLayout({ children }: LayoutProps<"/trainer">) {
  return (
    <div data-surface="glass" className={cn(plusJakarta.variable, "min-h-dvh font-glass")}>
      {children}
    </div>
  );
}
