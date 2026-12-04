"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * A two-step action (reset, clear): the first press shows "Confirm" and "Cancel". Keyboard focus
 * follows: it moves to Confirm when asked, and back to the first button after Cancel or Confirm,
 * so it never drops to the page body.
 */
export function ConfirmAction({ label, icon, confirmLabel, onConfirm, disabled = false }: { label: string; icon?: ReactNode; confirmLabel: string; onConfirm: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  /** Where focus should go after the next render: set only by a user action, never on mount. */
  const focusNext = useRef<"start" | "confirm" | null>(null);

  useEffect(() => {
    if (focusNext.current === "confirm") confirmRef.current?.focus();
    if (focusNext.current === "start") startRef.current?.focus();
    focusNext.current = null;
  }, [asking]);

  const ask = (next: boolean) => {
    focusNext.current = next ? "confirm" : "start";
    setAsking(next);
  };

  if (!asking) {
    return (
      <Button ref={startRef} size="sm" variant="secondary" disabled={disabled} onClick={() => ask(true)}>
        {icon}
        {label}
      </Button>
    );
  }
  return (
    <span role="group" aria-label={label} className="inline-flex flex-wrap gap-2">
      <Button
        ref={confirmRef}
        size="sm"
        variant="destructive"
        onClick={() => {
          onConfirm();
          ask(false);
        }}
      >
        {confirmLabel}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => ask(false)}>
        Cancel
      </Button>
    </span>
  );
}
