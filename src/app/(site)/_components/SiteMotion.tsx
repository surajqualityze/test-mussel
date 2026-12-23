"use client";

import { useEffect } from "react";

/**
 * Loads the scroll choreography for the home sections below the hero after hydration
 * (dynamic import: GSAP shares the hero's deferred chunk and stays out of first load).
 * Renders nothing. Sections work fully without it.
 */
export function SiteMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("main");
    if (!root) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    import("@/lib/gsap/sections")
      .then(({ animateSections }) => {
        if (cancelled) return;
        // The pinned row makes the page longer. Whoever followed a link to a section below it
        // (`/#plans`) must keep that section in place.
        const target = document.getElementById(window.location.hash.slice(1));
        const before = target?.getBoundingClientRect().top ?? 0;
        cleanup = animateSections(root);
        if (target) window.scrollBy({ top: target.getBoundingClientRect().top - before, behavior: "instant" });
      })
      .catch(() => {
        // Enhancement only: the static sections are already complete.
      });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);
  return null;
}
