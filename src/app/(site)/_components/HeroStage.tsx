"use client";

import { useEffect, useRef } from "react";

/**
 * Client island around the server-rendered hero. It loads the GSAP choreography after
 * hydration (dynamic import, so GSAP is not in the LCP path) and reverts it on unmount.
 */
export function HeroStage({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    import("@/lib/gsap/hero")
      .then(({ animateHero }) => {
        if (!cancelled) cleanup = animateHero(root);
      })
      .catch(() => {
        // Animation is an enhancement: if it fails to load, show the static hero.
        root.dataset.heroReady = "";
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return (
    <section ref={ref} data-hero aria-labelledby="hero-title" className={className}>
      {children}
    </section>
  );
}
