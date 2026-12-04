import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  // Resolves relative canonical and Open Graph URLs (SEO §2; domain pending, Q-03).
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Mussel Hub",
    template: "%s · Mussel Hub",
  },
  description: "Mussel Hub gym platform (Phase 1A frontend build).",
  // Phase 1A: nothing is launched publicly [C-34]; keep every route out of search indexes.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: next-themes sets data-theme on <html> before hydration (THEMING).
    <html lang="en-IN" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
