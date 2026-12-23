"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";
import { prefetchFor, siteCtas, siteNav } from "@/content/site/home";
import { isActive } from "./nav";
import { SiteButton } from "./SiteButton";
import { Logo } from "@/components/shared/Logo";

const loadMobileMenu = () => import("./MobileMenu");
const MobileMenu = dynamic(() => loadMobileMenu().then((mod) => mod.MobileMenu), { ssr: false });

const SCROLL_THRESHOLD = 80;
/** Where the header reads its backdrop: the middle of its 64 px bar. */
const PROBE_Y = 32;

type Surface = "top" | "light" | "dark";

function subscribeSurface(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}
/**
 * What the header sits over: the top of the page (hero state), a light section, or a dark band
 * that opts in with `data-header-dark` (the zones band, the community frame, the footer).
 * Three rect reads per scroll event; returns a string so React re-renders only on change.
 */
function getSurface(): Surface {
  if (window.scrollY <= SCROLL_THRESHOLD) return "top";
  for (const el of document.querySelectorAll("[data-header-dark]")) {
    const r = el.getBoundingClientRect();
    if (r.top <= PROBE_Y && r.bottom >= PROBE_Y) return "dark";
  }
  return "light";
}
const getServerSurface = (): Surface => "top";

/**
 * Website header (Figma Web/Header 191:7165): 72 px on desktop, 64 px with a "Menu" pill below 1024 px.
 *
 * Over the home hero it is transparent with white text (an inverse scope, so focus rings turn
 * lime); after 80 px of scroll, or on any page without a hero, it becomes light glass with ink
 * text; over a dark band marked `data-header-dark` it becomes dark glass with white text. The state change is a class toggle: a pre-blurred layer cross-fades (GLASSMORPHISM §4);
 * the blur itself never animates. Below 1024 px the links move into a full-screen sheet.
 *
 * Keyboard: links and buttons in DOM order. The sheet (MobileMenu) is a Radix Dialog: focus is
 * trapped, Escape closes it, focus returns to the menu button and the page behind is hidden from AT.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const surface = useSyncExternalStore(subscribeSurface, getSurface, getServerSurface);
  const [open, setOpen] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const hasHero = pathname === "/";
  const onHero = hasHero && surface === "top";
  // Over a dark band the bar turns to dark glass with white text, so it never reads as a light
  // strip pasted onto black. Pages without a hero start light ("top" counts as light there).
  const onDark = !onHero && surface === "dark";

  // The sheet is a mobile pattern: close it if the viewport grows to the desktop nav.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => desktop.matches && setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return (
    <header
      data-site-header
      data-tone={onHero || onDark ? "inverse" : undefined}
      data-header-state={onHero ? "hero" : onDark ? "dark" : "light"}
      data-tone-canvas="none"
      className="fixed inset-x-0 top-0 z-40"
    >
      {/* Pre-blurred glass layers, light and dark; only their opacity changes (the blur never
          animates). `invisible` as well as transparent, so a hidden layer is never treated as
          the backdrop of the text by the browser or by contrast checks. */}
      <div
        aria-hidden
        className={cn(
          "glass-site-light invisible absolute inset-0 border-b border-border opacity-0 transition-[opacity,visibility] duration-200 ease-out-quart",
          !onHero && !onDark && "visible opacity-100",
        )}
      />
      <div
        aria-hidden
        className={cn(
          "glass-site-dark-strong invisible absolute inset-0 border-b border-border opacity-0 transition-[opacity,visibility] duration-200 ease-out-quart",
          onDark && "visible opacity-100",
        )}
      />
      <div
        className={cn(
          "relative mx-auto flex h-16 max-w-[1680px] items-center justify-between gap-6 px-5 text-fg transition-[transform,color] duration-200 ease-out-quart sm:px-8 lg:h-18 lg:px-12",
          onHero && "translate-y-3",
        )}
      >
        <Logo web className="shrink-0" />

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {siteNav.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={prefetchFor(link.href)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-xs py-2 text-web-label transition-colors duration-150",
                      active ? "text-fg" : onHero || onDark ? "text-fg/75 hover:text-fg" : "text-fg-muted hover:text-fg",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2.5">
          <SiteButton href={siteCtas.login.href} className="max-lg:hidden">
            {siteCtas.login.label}
          </SiteButton>
          <SiteButton href={siteCtas.trialDay.href} tone="primary" className="max-lg:hidden">
            {siteCtas.trialDay.label}
          </SiteButton>

          <button
            ref={triggerRef}
            type="button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={open}
            // Start fetching the sheet's code on intent, before the click lands.
            onPointerDown={() => void loadMobileMenu()}
            onFocus={() => void loadMobileMenu()}
            onClick={() => {
              setMenuLoaded(true);
              setOpen(true);
            }}
            className="relative inline-flex h-[42px] cursor-pointer items-center rounded-full border border-border-strong px-4 text-web-label text-fg transition-transform duration-150 after:absolute after:-inset-1 active:scale-[0.97] lg:hidden"
          >
            Menu
          </button>
          {/* Radix Dialog + Motion load only once the menu is first opened (PERFORMANCE § JavaScript). */}
          {menuLoaded && (
            <MobileMenu open={open} onOpenChange={setOpen} pathname={pathname} returnFocusTo={triggerRef} />
          )}
        </div>
      </div>
    </header>
  );
}
