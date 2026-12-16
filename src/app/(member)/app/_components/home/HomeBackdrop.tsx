import Image from "next/image";
import { siteImages } from "@/content/site/images";

const photo = siteImages.memberHome;

/**
 * Home's photo and scrim (Figma 142:5642 photo, 142:5643 "Scrim · lower half"). A server
 * component passed into the client Home, so the photo manifest stays out of the client bundle
 * (C-63). Phones and tablets: full width behind the first screen. Desktop: the athlete stands on
 * the right and fades into navy, so the portrait photo isn't stretched across a wide screen.
 * Decorative: the text on top carries the message.
 */
export function HomeBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[max(100svh,40rem)] lg:start-auto lg:w-[62%]">
      <Image src={photo.src} alt="" fill priority sizes="(min-width: 1024px) 62vw, 100vw" className="object-cover object-[50%_18%]" />
      <div className="absolute inset-0 bg-linear-to-b from-transparent from-30% to-scrim" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-linear-to-b from-transparent to-bg" />
      <div className="absolute inset-y-0 start-0 hidden w-2/3 bg-linear-to-r from-bg to-transparent lg:block" />
    </div>
  );
}
