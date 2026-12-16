import { Plus_Jakarta_Sans } from "next/font/google";

/**
 * Plus Jakarta Sans: the Member and Trainer typeface in Figma (C-81, DESIGN-TOKENS §5). Self-hosted
 * by next/font at build time. Put `plusJakarta.variable` on a surface, then use `font-glass`.
 */
export const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});
