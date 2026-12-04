"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";
import { usePrefersReducedMotion } from "@/lib/motion/use-prefers-reduced-motion";

const FIRST_ADVANCE_MS = 4000 + 5000; // starts 4 s after the hero settles, then 5 s per tip
const ADVANCE_MS = 5000;

const iconButton =
  "grid size-10 place-items-center rounded-full border border-border-strong text-fg transition-[background-color,transform] duration-150 hover:bg-fg/10 active:scale-[0.97]";

/**
 * Dark glass card with rotating training tips (PUBLIC-WEBSITE §3 row 5b).
 *
 * Auto-advance pauses on hover, keyboard focus, when off-screen, when the visitor presses
 * Pause, and never runs under reduced motion (WCAG 2.2.2). Previous/next buttons always work.
 * While rotating, the live region is off so screen readers are not interrupted; when it is
 * paused, manual changes are announced politely.
 */
export function HeroTipsCard({ tips, className }: { tips: readonly string[]; className?: string }) {
  const reduceMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [inView, setInView] = useState(true);
  const [advanced, setAdvanced] = useState(false);

  const rotating = !reduceMotion && !userPaused && !interacting && inView && tips.length > 1;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const id = window.setTimeout(
      () => {
        setIndex((i) => (i + 1) % tips.length);
        setAdvanced(true);
      },
      advanced ? ADVANCE_MS : FIRST_ADVANCE_MS,
    );
    return () => window.clearTimeout(id);
  }, [rotating, index, advanced, tips.length]);

  const go = (step: number) => setIndex((i) => (i + step + tips.length) % tips.length);

  return (
    <section
      ref={ref}
      aria-roledescription="carousel"
      aria-label="Training tips"
      onPointerEnter={() => setInteracting(true)}
      onPointerLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setInteracting(false);
      }}
      className={cn("glass-site-dark-strong flex flex-col gap-2 p-5 text-fg", className)}
    >
      {/* Compact layout (ref 1): counter left, controls right, tip below. */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-eyebrow text-fg/70 uppercase">
          Tip <span className="tabular-nums">{index + 1}</span> of <span className="tabular-nums">{tips.length}</span>
        </p>
        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="Previous tip" onClick={() => go(-1)} className={iconButton}>
            <ArrowLeft aria-hidden className="size-4" />
          </button>
          {!reduceMotion && tips.length > 1 && (
            <button
              type="button"
              aria-label={userPaused ? "Play tips" : "Pause tips"}
              onClick={() => setUserPaused((p) => !p)}
              className={iconButton}
            >
              {userPaused ? <Play aria-hidden className="size-3.5" /> : <Pause aria-hidden className="size-3.5" />}
            </button>
          )}
          <button type="button" aria-label="Next tip" onClick={() => go(1)} className={iconButton}>
            <ArrowRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>

      <div aria-live={rotating ? "off" : "polite"} aria-atomic className="relative grid flex-1 items-center">
        {/* Keyed so each tip enters with a short CSS fade-up (tw-animate-css); reduced motion
            collapses it to an instant swap via the global rule. No JS animation library needed. */}
        <p
          key={index}
          className="animate-in fade-in-0 slide-in-from-bottom-2 text-body-sm text-pretty duration-200 ease-out"
        >
          {tips[index]}
        </p>
      </div>

    </section>
  );
}
