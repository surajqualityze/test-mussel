"use client";

// White glass sign-in pieces (Figma C-81: Text field 19:75/19:79, Primary button 19:18/96:4910,
// sign-in notes 22:453, 311:38307, 311:38356). Member and Trainer screens share them.

import Image from "next/image";
import { useId } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SignInProblem } from "../use-portal-sign-in";

type InputProps = React.ComponentProps<"input"> & { label: string; error?: string | undefined };

/** Label over a 54 px glass input; the border turns 1.5 px white on focus (19:79). */
export function GlassField({ label, error, className, ...input }: InputProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <label htmlFor={id} className="text-glass-label text-fg-muted">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="h-[54px] w-full rounded-[16px] border border-border-strong bg-surface-raised px-4 text-glass-body text-fg outline-none backdrop-blur-[12px] pointer-coarse:text-[16px] transition-[border-color] placeholder:text-fg-subtle focus:border-[1.5px] focus:border-accent focus:px-[15.5px] aria-invalid:border-danger"
        {...input}
      />
      {error && (
        <p id={errorId} className="text-glass-body-sm text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}

/** White pill with the black arrow circle (52 px member, 56 px trainer). */
export function GlassSubmit({ busy, disabled, size, children }: { busy: boolean; disabled?: boolean; size: "member" | "trainer"; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className={cn(
        "flex w-full shrink-0 cursor-pointer items-center justify-between rounded-full bg-accent py-1.5 pr-1.5 pl-6 text-accent-fg transition-colors outline-offset-2 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-ring active:bg-accent-pressed disabled:cursor-not-allowed aria-busy:cursor-wait",
        size === "member" ? "h-[52px] text-glass-body font-medium" : "h-14 text-glass-button",
      )}
    >
      <span>{children}</span>
      <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-accent-fg text-accent">
        {busy ? <LoaderCircle size={20} className="animate-spin motion-reduce:animate-none" /> : size === "member" ? <Image alt="" src="/images/member/auth/arrow.svg" width={20} height={20} /> : <ArrowRight size={20} strokeWidth={1.75} absoluteStrokeWidth />}
      </span>
    </button>
  );
}

/**
 * The note above the form. Member (22:453): white text, 20 px icon, radius 16. Trainer (311:38307,
 * 311:38356): tinted text, 18 px icon, radius 18.
 */
export function GlassNote({ problem, look, children }: { problem: SignInProblem; look: "member" | "trainer"; children?: React.ReactNode }) {
  const warning = problem.tone === "warning";
  return (
    <div
      role="alert"
      className={cn(
        "flex w-full items-start",
        warning ? "bg-warning-bg" : "bg-danger-bg",
        look === "member" ? "gap-3 rounded-[16px] p-3.5 text-glass-body-sm text-fg" : cn("gap-2.5 rounded-[18px] px-3.5 py-3 text-glass-note", warning ? "text-warning-text" : "text-danger-text"),
      )}
    >
      {look === "member" && !warning ? <Image alt="" src="/images/member/auth/alert.svg" width={20} height={20} /> : <TriangleAlert aria-hidden size={look === "member" ? 20 : 18} strokeWidth={1.75} className={cn("shrink-0", warning ? "text-warning" : "text-danger")} />}
      <p className="min-w-0">
        {problem.text}
        {problem.tone === "warning" && (
          <>
            {" "}
            <Link href={problem.href} className="font-semibold underline underline-offset-2">
              {problem.linkLabel}
            </Link>
          </>
        )}
        {children}
      </p>
    </div>
  );
}
