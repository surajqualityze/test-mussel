"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A native modal dialog: a bottom sheet on phones and a centred panel from 768 px, or always a small
 * centred dialog with `center`. The browser keeps focus inside, Escape closes it, and focus returns.
 */
export function Sheet({ title, onClose, center, hideTitle, children }: { title: string; onClose: () => void; center?: boolean; hideTitle?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    // The click handler only closes on the backdrop; the keyboard has Escape and the Cancel button.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={cn(
        "max-h-[92dvh] overflow-y-auto overscroll-contain border border-border bg-sheet text-fg backdrop:bg-overlay",
        center ? "m-auto w-[min(345px,calc(100%-2rem))] rounded-[28px]" : "mx-auto mt-auto mb-0 w-full max-w-none rounded-t-[28px] sm:max-w-[480px] md:mb-auto md:rounded-[28px]",
      )}
    >
      <div className={cn("flex flex-col gap-3.5", center ? "p-[22px] pt-6" : "px-5 pt-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom))]")}>
        {!center && <span aria-hidden className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-border-strong md:hidden" />}
        {!hideTitle && <h2 className="text-glass-heading md:pt-2">{title}</h2>}
        {children}
      </div>
    </dialog>
  );
}
