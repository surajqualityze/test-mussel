"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type InputProps = Omit<React.ComponentProps<"input">, "id">;

/** A labelled input with its hint and error wired to `aria-describedby` (AUTHENTICATION §4). */
export function Field({ label, error, hint, ...input }: InputProps & { label: string; error?: string | undefined; hint?: string }) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-label">
        {label}
      </Label>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)} {...input} />
      <Messages id={id} hint={hint} error={error} />
    </div>
  );
}

/** A password input with a show/hide toggle and a Caps Lock hint (AUTHENTICATION §4). */
export function PasswordField({ label, error, hint, ...input }: InputProps & { label: string; error?: string | undefined; hint?: string }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-label">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          className="pe-12"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, capsLock ? "caps" : hint, error)}
          onKeyDown={onKey}
          onKeyUp={onKey}
          {...input}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 end-0 grid w-12 place-items-center rounded-e-sm text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-ring"
        >
          {shown ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
        </button>
      </div>
      <Messages id={id} hint={capsLock ? "Caps Lock is on." : hint} error={error} />
    </div>
  );
}

const describedBy = (id: string, hint: string | undefined, error: string | undefined) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

function Messages({ id, hint, error }: { id: string; hint: string | undefined; error: string | undefined }) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="text-body-sm text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </>
  );
}

/** A form-level message, announced when it appears. */
export function FormAlert({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-md border border-danger-border bg-danger-bg p-4 text-body-sm text-danger"
          : "rounded-md border border-success-border bg-success-bg p-4 text-body-sm text-fg"
      }
    >
      {children}
    </div>
  );
}
