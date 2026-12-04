"use client";

import { gsap } from "./client";
import { distance, duration, gsapEase, stagger } from "@/lib/motion/tokens";

/**
 * Home hero entrance and parallax (SCROLL-ANIMATIONS § Home rows 1–5, GSAP-GUIDELINES inventory).
 *
 * The hero is server-rendered and readable without JS. While JS is on and motion is allowed,
 * `site.css` hides the animated parts until `data-hero-ready` is set here, so there is no
 * flash of visible-then-hidden text (G-4). A CSS failsafe reveals everything after 3 s if
 * this module never runs.
 *
 * Returns a cleanup that reverts every tween and ScrollTrigger it created (G-1).
 */
export function animateHero(root: HTMLElement): () => void {
  const header = document.querySelector<HTMLElement>("[data-site-header]");
  const mm = gsap.matchMedia(root);

  // Entrance: once per mount. Re-runs only if the reduced-motion preference flips.
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const q = gsap.utils.selector(root);
    const lines = q("[data-hero-line]");
    const after = q("[data-hero-after]");
    const cards = q("[data-hero-card]");
    const media = q("[data-hero-media]");

    // Initial states are set by GSAP at runtime, then the CSS hide is released (G-4).
    gsap.set(lines, { yPercent: 100, opacity: 0, filter: desktop ? "blur(8px)" : "blur(0px)" });
    gsap.set(after, { y: distance.enterYSection / 2, opacity: 0 });
    gsap.set(cards, { y: distance.enterYSection, opacity: 0 });
    gsap.set(media, { scale: 1.06 });
    if (header) gsap.set(header, { opacity: 0 });
    root.dataset.heroReady = "";

    const tl = gsap.timeline({ defaults: { ease: gsapEase.editorial } });
    tl.to(media, { scale: 1, duration: duration.cinematic, ease: "power2.out" }, 0);
    if (header) tl.to(header, { opacity: 1, duration: 0.4, ease: "power1.out", clearProps: "opacity" }, 0);
    tl.to(
      lines,
      {
        yPercent: 0,
        opacity: 1,
        filter: "blur(0px)",
        // Mobile: shorter, no blur (GSAP-GUIDELINES inventory).
        duration: desktop ? duration.editorial : 0.65,
        stagger: stagger.lines,
        clearProps: "filter",
      },
      0.15,
    );
    // Supporting copy and CTAs: 200 ms after the last line starts; cards follow the copy.
    const lastLineStart = 0.15 + stagger.lines * Math.max(lines.length - 1, 0);
    tl.to(after, { y: 0, opacity: 1, duration: duration.slow }, lastLineStart + 0.2);
    tl.to(cards, { y: 0, opacity: 1, duration: duration.slow, stagger: stagger.cards }, lastLineStart + 0.3);
  });

  // Parallax on the image's inner wrapper only, desktop only (G-2, G-7).
  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    gsap.to(root.querySelectorAll("[data-hero-parallax]"), {
      yPercent: distance.parallaxMaxPercent,
      ease: gsapEase.linear,
      scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
    });
  });

  // Reduced motion: the CSS hide never applied; mark ready so state is consistent.
  if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) root.dataset.heroReady = "";

  return () => {
    mm.revert();
    delete root.dataset.heroReady;
  };
}
