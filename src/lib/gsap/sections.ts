"use client";

import { gsap, ScrollTrigger, SplitText } from "./client";
import { distance, duration, gsapEase, stagger } from "@/lib/motion/tokens";

/**
 * Scroll choreography for home sections 7–9 (SCROLL-ANIMATIONS § Home, GSAP-GUIDELINES).
 *
 * Every section is server-rendered and complete without JS. Elements below the fold get their
 * start states here at runtime, so nothing is hidden by CSS and nothing flashes. All motion
 * sits inside `prefers-reduced-motion: no-preference`; with reduced motion this does nothing.
 *
 * Hooks (data attributes):
 * - `data-reveal="words"`: heading words rise into place once, inside word masks.
 * - `data-reveal="clip"`: card unmasks upward once, its `data-reveal-media` settles from 1.12.
 * - `data-reveal="up"`: fades up once, batched with a tight stagger.
 * - `data-glyph`: the bento's `.MH` mark grows from 0.9 to 1 (scrubbed).
 * - `data-draw`: a journey line that draws in (scaleX from lg, scaleY on phones), scrubbed.
 * - `data-parallax`: an oversized photo wrapper drifts ±4 % (desktop).
 * - `data-zones`: pinned horizontal row on desktop (one pin, ≤ 150 % viewport of scroll).
 *
 * Returns a cleanup that reverts every tween, split and ScrollTrigger (G-1).
 */
export function animateSections(root: HTMLElement): () => void {
  const mm = gsap.matchMedia(root);
  const q = gsap.utils.selector(root);

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    // Words rise once on entry and rest at full contrast (a scrubbed dim state fails 1.4.3).
    for (const el of q<HTMLElement>('[data-reveal="words"]')) {
      const split = SplitText.create(el, { type: "words", mask: "words" });
      gsap.from(split.words, {
        yPercent: 100,
        opacity: 0,
        duration: duration.editorial,
        ease: gsapEase.editorial,
        stagger: stagger.words * 2,
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    }

    const clips = q<HTMLElement>('[data-reveal="clip"]');
    gsap.set(clips, { clipPath: "inset(100% 0% 0% 0%)" });
    gsap.set(q("[data-reveal-media]"), { scale: 1.12 });
    ScrollTrigger.batch(clips, {
      start: "top 88%",
      once: true,
      onEnter: (batch) => {
        gsap.to(batch, {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: duration.cinematic,
          ease: gsapEase.editorial,
          stagger: stagger.cards * 2,
          clearProps: "clipPath",
        });
        gsap.to(
          batch.map((el) => el.querySelector("[data-reveal-media]")),
          { scale: 1, duration: duration.cinematic * 1.2, ease: gsapEase.editorial, stagger: stagger.cards * 2 },
        );
      },
    });

    const ups = q<HTMLElement>('[data-reveal="up"]');
    gsap.set(ups, { opacity: 0, y: distance.enterYSection });
    ScrollTrigger.batch(ups, {
      start: "top 90%",
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration: duration.slow,
          ease: gsapEase.out,
          stagger: stagger.cards,
          clearProps: "transform",
        }),
    });

    for (const glyph of q<HTMLElement>("[data-glyph]")) {
      gsap.fromTo(
        glyph,
        { scale: 0.9 },
        { scale: 1, ease: gsapEase.linear, scrollTrigger: { trigger: glyph, start: "top 95%", end: "top 45%", scrub: true } },
      );
    }
  });

  // Journey line (home §15): drawn as the steps scroll through; vertical on phones.
  mm.add(
    { lg: "(min-width: 1024px)", motion: "(prefers-reduced-motion: no-preference)" },
    (ctx) => {
      if (!ctx.conditions?.motion) return;
      const axis = ctx.conditions.lg ? "scaleX" : "scaleY";
      for (const line of q<HTMLElement>("[data-draw]")) {
        gsap.fromTo(
          line,
          { [axis]: 0 },
          {
            [axis]: 1,
            ease: gsapEase.linear,
            scrollTrigger: { trigger: line.closest("ol") ?? line, start: "top 75%", end: "bottom 65%", scrub: true },
          },
        );
      }
    },
  );

  // Photo parallax on inner wrappers that are taller than their frame (G-7), desktop only.
  mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
    for (const el of q<HTMLElement>("[data-parallax]")) {
      gsap.fromTo(
        el,
        { yPercent: -distance.parallaxMaxPercent / 2 },
        {
          yPercent: distance.parallaxMaxPercent / 2,
          ease: gsapEase.linear,
          scrollTrigger: { trigger: el.parentElement ?? el, start: "top bottom", end: "bottom top", scrub: true },
        },
      );
    }
  });

  // One pin on the page (G-3): desktop, tall enough to show a whole panel, motion allowed.
  mm.add("(min-width: 1024px) and (min-height: 700px) and (prefers-reduced-motion: no-preference)", () => {
    const section = root.querySelector<HTMLElement>("[data-zones]");
    const track = section?.querySelector<HTMLElement>("[data-zones-track]");
    if (!section || !track) return;
    const panels = Array.from(track.children) as HTMLElement[];
    const travel = () => track.scrollWidth - track.clientWidth;
    if (travel() <= 0) return;

    track.scrollLeft = 0;
    section.dataset.pinned = "";
    const end = () => `+=${Math.min(travel(), window.innerHeight * 1.5)}`;

    gsap.to(panels, {
      x: () => -travel(),
      ease: gsapEase.linear,
      scrollTrigger: { trigger: section, start: "top top", end, pin: true, scrub: 0.6, invalidateOnRefresh: true },
    });
    gsap.to(section.querySelector("[data-zones-ghost]"), {
      xPercent: -14,
      ease: gsapEase.linear,
      scrollTrigger: { trigger: section, start: "top top", end, scrub: true, invalidateOnRefresh: true },
    });

    return () => {
      delete section.dataset.pinned;
    };
  });

  return () => mm.revert();
}
