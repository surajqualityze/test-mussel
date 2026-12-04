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
        if (!cancelled) cleanup = animateSections(root);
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
