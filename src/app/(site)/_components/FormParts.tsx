"use client";

import { useId } from "react";
import { clsx as cn } from "clsx";
import { useFocusOnMount } from "./useDemoForm";

// Figma Web/Field (190:7206). 16 px text on touch screens, so iOS doesn't zoom the page.
const control = "w-full rounded-md border bg-surface px-4 text-[1rem] leading-[1.55] text-fg placeholder:text-fg-muted lg:text-body-sm";

type Shared = { label: string; name: string; error?: string; help?: string; defaultValue?: string };
type Kind =
  | { kind?: "text"; type?: "text" | "email"; autoComplete?: string; placeholder?: string }
  | { kind: "area"; placeholder?: string }
  | { kind: "select"; options: readonly string[] };

/** Labelled text field, text area or select with its help and error text tied to it. */
export function Field(props: Shared & Kind) {
  const { label, name, error, help, defaultValue } = props;
  const id = useId();
  const shared = {
    id,
    name,
    defaultValue,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(" ") || undefined,
  };
  const look = cn(control, error ? "border-danger" : "border-border-strong");
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <label htmlFor={id} className="text-web-label">
        {label}
      </label>
      {props.kind === "area" ? (
        <textarea {...shared} placeholder={props.placeholder} className={cn(look, "h-37 resize-y py-3.5")} />
      ) : props.kind === "select" ? (
        <div className="relative">
          <select {...shared} className={cn(look, "h-13 cursor-pointer appearance-none pr-10")}>
            {props.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <SelectMark className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2" />
        </div>
      ) : (
        <input {...shared} type={props.type} autoComplete={props.autoComplete} placeholder={props.placeholder} className={cn(look, "h-13")} />
      )}
      <FieldError id={`${id}-error`} error={error} />
      {help && (
        <p id={`${id}-help`} className="text-web-caption text-fg-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} className="text-web-caption text-danger">
      {error}
    </p>
  );
}

/** Figma's "▾". */
export function SelectMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 6 4" className={cn("h-1 w-1.5 fill-current text-fg-muted", className)}>
      <path d="M0 0h6L3 4z" />
    </svg>
  );
}

/** Says, next to the button, that the form is not connected (C-31). */
export function DemoFormNote() {
  return (
    <p data-demo-form className="rounded-[16px] bg-info-bg p-5 text-body-sm text-info">
      Demo form: it isn’t connected yet, so nothing you enter is sent or saved.
    </p>
  );
}

/**
 * Figma's sent states (203:8922, 205:9593, 205:9755), same layout. Figma's success tick and "sent"
 * wording wait for a backend: until then the card says that nothing was sent. `data-sent` also
 * switches the page to the slim footer (SiteFooter).
 */
export function SentCard({ title, children, note, actions }: { title: string; children: React.ReactNode; note: string; actions: React.ReactNode }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <div data-sent className="flex flex-col items-center px-5 pt-26 pb-18 lg:pt-42 lg:pb-32">
      <div className="flex w-full max-w-[640px] flex-col items-start gap-4 rounded-[28px] bg-bg-subtle p-7 md:items-center md:p-14 md:text-center">
        <span aria-hidden className="grid size-14 place-items-center rounded-full bg-info-bg text-web-h3 text-info">
          i
        </span>
        <h1 ref={heading} tabIndex={-1} className="text-web-h2 lg:text-web-title outline-none">
          {title}
        </h1>
        <p className="text-body text-fg-muted">{children}</p>
        <div className="flex w-full flex-col gap-2.5 pt-2 md:w-auto md:flex-row">{actions}</div>
        <p className="text-web-caption text-fg-muted">{note}</p>
      </div>
    </div>
  );
}
