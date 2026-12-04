"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tracks which `[data-row]` is active and mirrors it to `data-active` on the wrapper, so CSS
 * (site.css § Active rows) can switch the matching `[data-fit-img]` photo and row styles.
 * Hover and keyboard focus pick a row; on desktop the row crossing the middle of the viewport
 * becomes active as you scroll, except while a mouse pointer rests on a row: then the row under
 * the pointer wins, so scrolling never swaps the photo away from what is being hovered.
 * Server render and no-JS: row 0 is active.
 */
export function ActiveRows({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const hovering = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(min-width: 1024px)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (hovering.current) return;
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.row));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    el.querySelectorAll("[data-row]").forEach((row) => io.observe(row));
    return () => io.disconnect();
  }, []);

  const pick = (target: EventTarget) => {
    const row = (target as HTMLElement).closest<HTMLElement>("[data-row]");
    if (row) setActive(Number(row.dataset.row));
    return row;
  };

  return (
    <div
      ref={ref}
      data-fit=""
      data-active={active}
      onPointerOver={(e) => (hovering.current = Boolean(pick(e.target)) && e.pointerType === "mouse")}
      onPointerLeave={() => (hovering.current = false)}
      onFocus={(e) => pick(e.target)}
      className={className}
    >
      {children}
    </div>
  );
}
