import Image from "next/image";
import { siteImages } from "@/content/site/images";

const photo = siteImages.zoneRig;

/**
 * The workout hero's blurred photo and scrim (MEMBER-APPLICATION §4, ref 5). A server component,
 * passed into client screens, so the photo manifest stays out of the client bundle (C-63).
 * Decorative: the hero's text carries the message.
 */
export function HeroPhoto() {
  return (
    <>
      <Image src={photo.src} alt="" fill sizes="(min-width: 480px) 448px, 100vw" className="-z-10 object-cover object-center opacity-55 blur-[2px] saturate-50" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-bg via-bg/80 to-bg/20" />
    </>
  );
}
