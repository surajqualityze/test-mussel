import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowUpRight, BadgeCheck, LockKeyhole, ShowerHead, SquareParking, Wifi, type LucideIcon } from "lucide-react";
import { clsx as cn } from "clsx";
import { prefetchFor, siteCtas } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { PlaceholderNote } from "./PlaceholderNote";
import { amenities, amenitiesHeading, placeholderNote, type AmenityIcon } from "@/content/site/space";

const icons: Record<AmenityIcon, LucideIcon> = {
  coaches: BadgeCheck,
  lockers: LockKeyhole,
  showers: ShowerHead,
  wifi: Wifi,
  parking: SquareParking,
  bodyComp: Activity,
};

/**
 * Desktop placement by list position (4 columns × 3 rows): two tiles either side of the 2×2
 * photo, then a bottom row of 1×1, 2×1 and the lime action tile. Phones use 2 columns.
 */
const slots = [
  "lg:col-start-1 lg:row-start-1",
  "lg:col-start-4 lg:row-start-1",
  "lg:col-start-1 lg:row-start-2",
  "lg:col-start-4 lg:row-start-2",
  "lg:col-start-1 lg:row-start-3",
  "lg:col-span-2 lg:col-start-2 lg:row-start-3",
];

const image = siteImages.amenitiesFeature;

/** Home §9 (PUBLIC-WEBSITE §3 row 9, ref 1 bento) inside the black band. */
export function AmenitiesBento() {
  const cta = siteCtas.freeTrial.href;
  return (
    <section aria-labelledby="amenities-title" className="px-5 pt-12 pb-16 sm:px-8 md:pt-16 lg:px-12 lg:pb-20">
      <div className="flex flex-col gap-4 border-t border-border pt-10 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-eyebrow text-accent-text uppercase">{amenitiesHeading.eyebrow}</p>
          <h2 id="amenities-title" className="mt-4 max-w-xl text-heading-xl text-balance">
            {amenitiesHeading.title}
          </h2>
        </div>
      </div>

      <ul className="mt-10 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-[repeat(3,minmax(13rem,auto))] lg:gap-4">
        <li
          data-reveal="up"
          className="relative col-span-2 aspect-4/3 overflow-hidden rounded-xl bg-surface sm:aspect-16/9 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:aspect-auto"
        >
          <Image src={image.src} alt={image.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[50%_30%]" />
          <span
            aria-hidden
            data-glyph
            className="absolute bottom-2 left-4 origin-bottom-left text-[clamp(5.5rem,14vw,13rem)] leading-[0.8] font-bold tracking-[-0.06em] text-accent lg:left-6"
          >
            .MH
          </span>
        </li>

        {amenities.map((a, i) => {
          const Icon = icons[a.icon];
          return (
            <li
              key={a.label}
              data-reveal="up"
              className={cn("flex min-h-44 flex-col justify-between gap-8 rounded-xl bg-surface p-5 lg:min-h-0 lg:p-6", slots[i])}
            >
              <Icon aria-hidden className="size-12 text-fg" strokeWidth={1.25} />
              <div>
                <h3 className="text-heading-md">{a.label}</h3>
                {a.detail && <p className="mt-1.5 max-w-sm text-body-sm text-pretty text-fg-muted">{a.detail}</p>}
              </div>
            </li>
          );
        })}

        <li data-reveal="up" className="col-span-2 lg:col-span-1 lg:col-start-4 lg:row-start-3">
          <Link
            href={cta}
            prefetch={prefetchFor(cta)}
            className="group flex h-full min-h-44 flex-col justify-between gap-8 rounded-xl bg-accent p-5 text-accent-fg transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.98] lg:p-6"
          >
            <span className="grid size-11 place-items-center self-end rounded-full bg-bg-inverse text-fg-inverse transition-transform duration-200 group-hover:rotate-45">
              <ArrowUpRight aria-hidden className="size-5" strokeWidth={1.75} />
            </span>
            <span>
              <span className="block text-heading-md">See it for yourself</span>
              <span className="mt-1.5 block text-body-sm">Train every zone on a free trial day.</span>
            </span>
          </Link>
        </li>
      </ul>

      <PlaceholderNote id="space" className="mt-8">
        {placeholderNote}
      </PlaceholderNote>
    </section>
  );
}
