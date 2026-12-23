import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our type tokens (text-adm-body, text-app-title…) are font sizes. Without this,
// tailwind-merge treats them as colours and drops `text-fg` when both are present.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display-2xl", "display-xl", "display-lg", "heading-xl", "heading-lg", "heading-md",
            "body-lg", "body", "body-sm", "label", "eyebrow", "stat-xl",
            "app-hero", "app-title", "app-heading", "app-body", "app-body-sm", "app-caption",
            "app-stat-xl", "app-stat-lg", "app-stat-md", "app-unit",
            "adm-page-title", "adm-section", "adm-body", "adm-body-sm", "adm-caption",
            "adm-kpi", "adm-kpi-hero", "adm-mono", "adm-display", "adm-title", "adm-brand", "adm-label", "adm-note",
            "glass-title", "glass-mark", "glass-heading", "glass-body", "glass-label", "glass-lead", "glass-body-sm",
            "glass-note", "glass-caption", "glass-chip", "glass-button", "glass-section", "glass-stat", "glass-row", "glass-overline", "glass-number", "glass-count",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
