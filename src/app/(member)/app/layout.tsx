import type { Viewport } from "next";

// Phones: draw under the notch and home indicator (the shell pads with safe-area insets), and let
// the keyboard resize the page so fixed footers rise above it (RESPONSIVE-DESIGN § Member app).
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function MemberLayout({ children }: LayoutProps<"/app">) {
  return (
    <div data-surface="member" className="min-h-dvh">
      {children}
    </div>
  );
}
