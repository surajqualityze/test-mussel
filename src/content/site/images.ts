import register from "@/content/placeholders.json";

export type SiteImage = {
  src: string;
  alt: string;
  author: string;
  source: string;
  licence: string;
  licenceUrl: string;
  usedIn: string[];
  /** True until replaced with the gym's own photography (CONTENT-PLACEHOLDERS). */
  placeholder: boolean;
};

/** Single source for website imagery; components never hard-code image URLs. */
export const siteImages: Record<keyof typeof register.images, SiteImage> = register.images;
