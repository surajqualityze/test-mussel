import { siteImages } from "@/content/site/images";
import { StatusPhoto } from "./_components/MemberStatus";
import type { Viewport } from "next";
import { plusJakarta } from "@/lib/fonts/member-jakarta";
import { cn } from "@/lib/utils";

// Phones: draw under the notch and home indicator (the shell pads with safe-area insets), and let
// the keyboard resize the page so fixed footers rise above it (RESPONSIVE-DESIGN § Member app).
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export default function MemberLayout({ children }: LayoutProps<"/app">) {
  return (
    // Plus Jakarta Sans is loaded for the member app's White Glass screens (F5: Home, dock, menu).
    <div data-surface="member" className={cn(plusJakarta.variable, "min-h-dvh")}>
      <StatusPhoto value={siteImages.signInMember.src}>{children}</StatusPhoto>
    </div>
  );
}
