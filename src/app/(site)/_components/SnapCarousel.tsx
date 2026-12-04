"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
// clsx, not cn(): keeps tailwind-merge out of the home page bundle (PERFORMANCE budget).
import { clsx as cn } from "clsx";
import { usePrefersReducedMotion } from "@/lib/motion/use-prefers-reduced-motion";

/**
 * Native scroll-snap row with previous/next controls and a position counter (home §7, ref 1).
 * The slides are server-rendered `<li>`s passed as children, so this island only ships the
 * controls. Without JS the row still swipes and scrolls; the buttons simply do nothing.
 */
export function SnapCarousel({
  label,
  count,
  children,
  listClassName,
  controlsClassName,
  listProps,
  controlsProps,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
  listClassName?: string;
  controlsClassName?: string;
  /** Extra attributes, e.g. data hooks for the GSAP pin (home §8). */
  listProps?: Record<`data-${string}`, string>;
  controlsProps?: Record<`data-${string}`, string>;
}) {
  const id = useId();
  const ref = useRef<HTMLUListElement>(null);
  const reduceMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
      const items = Array.from(el.children) as HTMLElement[];
      let nearest = 0;
      let best = Infinity;
      items.forEach((item, i) => {
        const d = Math.abs(item.offsetLeft - pad - el.scrollLeft);
        if (d < best) [best, nearest] = [d, i];
      });
      setIndex(nearest);
      setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const go = (step: number) => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.children) as HTMLElement[];
    const target = items[Math.min(Math.max(index + step, 0), items.length - 1)];
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    el.scrollTo({ left: target.offsetLeft - pad, behavior: reduceMotion ? "auto" : "smooth" });
  };

  // When the last slides fit on screen together the row cannot scroll further: count it as the end.
  const shown = atEnd ? count : index + 1;
  const pad2 = (n: number) => String(n).padStart(2, "0");

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label}>
      {/* Focusable so keyboard users can scroll a row that has no links in it (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scroll container (axe scrollable-region-focusable) */}
      <ul id={id} ref={ref} tabIndex={0} className={cn("relative", listClassName)} {...listProps}>
        {children}
      </ul>
      <div className={cn("flex items-center gap-3", controlsClassName)} {...controlsProps}>
        <button
          type="button"
          aria-label="Previous"
          aria-controls={id}
          aria-disabled={index === 0}
          onClick={() => go(-1)}
          className="grid size-12 place-items-center rounded-full border border-border-strong text-fg transition-[background-color,transform,opacity] duration-150 hover:bg-fg/10 active:scale-[0.97] aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100"
        >
          <ArrowLeft aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          aria-label="Next"
          aria-controls={id}
          aria-disabled={atEnd}
          onClick={() => go(1)}
          className="grid size-12 place-items-center rounded-full bg-fg text-bg transition-[background-color,transform,opacity] duration-150 hover:bg-fg/85 active:scale-[0.97] aria-disabled:opacity-40 aria-disabled:active:scale-100"
        >
          <ArrowRight aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
        <p className="ml-2 text-label text-fg-muted tabular-nums" aria-live="polite">
          <span className="text-fg">{pad2(shown)}</span> / {pad2(count)}
        </p>
      </div>
    </div>
  );
}
