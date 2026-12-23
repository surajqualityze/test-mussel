"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./base";

const box = "w-full border border-border bg-surface transition-colors focus-within:border-accent has-[[aria-invalid=true]]:border-danger";
/** Figma's three field shapes: label inside (the default), label above a taller box, and the small set/rep/rest cell. */
type Look = "inside" | "above" | "cell";
const boxes: Record<Look, string> = { inside: "rounded-[14px] px-3 py-2.5", above: "flex h-[54px] items-center rounded-[16px] border-border-strong bg-surface-raised px-4", cell: "rounded-[12px] px-2.5 py-1.5" };
const control = "block w-full bg-transparent text-glass-body font-medium text-fg outline-none placeholder:font-normal placeholder:text-fg-subtle pointer-coarse:text-[16px]";

function Labelled({ label, error, hint, className, look = "inside", foot, children }: { label: string; look?: Look | undefined; foot?: boolean; error?: string | undefined; hint?: string | undefined; className?: string | undefined; children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  const name = <label htmlFor={id} className={look === "above" ? "block text-glass-label text-fg-muted" : "block text-glass-caption text-fg-subtle"}>{label}</label>;
  const inBox = foot && !error;
  return (
    <div className={cn("min-w-0", look === "above" ? "space-y-2" : "space-y-1.5", className)}>
      {look === "above" && name}
      <div data-field className={cn(box, boxes[look], foot && "rounded-[18px] px-3.5 py-3")}>
        {look !== "above" && name}
        {children({ id, ...(error && { "aria-invalid": true as const }), ...(note && { "aria-describedby": `${id}-note` }) })}
        {inBox && <p id={`${id}-note`} className="mt-1.5 text-glass-caption text-fg-subtle">{hint}</p>}
      </div>
      {note && !inBox && <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("px-1 text-glass-caption", error ? "text-danger-text" : "text-fg-muted")}>{note}</p>}
    </div>
  );
}

type Shared = { label: string; error?: string | undefined; hint?: string | undefined; className?: string; look?: Look };
/** Label inside the box, value below it (Figma "Labelled field"). */
export function Field({ label, error, hint, className, look, value, onChange, ...input }: Shared & { value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange" | "className">) {
  return <Labelled {...{ label, error, hint, className, look }}>{(p) => <input {...input} {...p} value={value} onChange={(e) => onChange(e.target.value)} className={cn(control, "mt-0.5 h-5 leading-5 [color-scheme:dark]", look === "above" && "mt-0 h-full font-normal", look === "cell" && "mt-0 h-[19px] leading-[19px] font-normal")} />}</Labelled>;
}
export function Area({ label, error, hint, className, value, onChange, max, rows = 4, placeholder }: Shared & { value: string; onChange: (v: string) => void; max: number; rows?: number; placeholder?: string }) {
  return <Labelled foot {...{ label, error, className }} hint={hint ?? `${value.length} / ${max}`}>{(p) => <textarea {...p} rows={rows} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cn(control, "mt-1 resize-none font-normal")} />}</Labelled>;
}
export function Choice({ label, error, hint, className, look, value, onChange, options }: Shared & { value: string; onChange: (v: string) => void; options: readonly (string | readonly [value: string, label: string])[] }) {
  return (
    <Labelled {...{ label, error, hint, className, look }}>
      {(p) => (
        <span className={cn("relative block w-full", look !== "above" && "mt-0.5")}>
          <select {...p} value={value} onChange={(e) => onChange(e.target.value)} className={cn(control, "h-5 leading-5", look === "above" && "font-normal", "cursor-pointer appearance-none truncate pr-7 [&>option]:bg-sheet")}>
            {options.map((o) => { const [v, text] = typeof o === "string" ? [o, o] : o; return <option key={v} value={v}>{text}</option>; })}
          </select>
          <Icon name="chevron-down" size={16} className="pointer-events-none absolute top-0.5 right-0" />
        </span>
      )}
    </Labelled>
  );
}

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex h-12 items-center gap-2.5 rounded-full border border-border bg-surface px-3.5 backdrop-blur-[24px] focus-within:border-accent">
      <Icon name="search" size={18} className="text-fg-muted" />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(control, "min-w-0 flex-1 font-normal [&::-webkit-search-cancel-button]:hidden")} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="-mr-2 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-surface"><Icon name="close" size={16} /></button>}
    </div>
  );
}

const chip = "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-glass-label whitespace-nowrap transition-colors outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring";
const chipOn = "border-accent bg-accent font-semibold text-accent-fg";
const chipOff = "border-border bg-surface text-fg-muted hover:bg-surface-raised hover:text-fg";

/** One choice from a wrapping row of chips. */
export function Chips<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly (readonly [value: T, label: string])[] }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)} className={cn(chip, v === value ? chipOn : chipOff)}>{text}</button>)}</div>;
}
/** Several choices; each chip toggles. */
export function MultiChips({ label, value, onChange, options, error }: { label: string; value: readonly string[]; onChange: (v: string[]) => void; options: readonly string[]; error?: string | undefined }) {
  return (
    <div className="space-y-2">
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((o) => { const on = value.includes(o); return <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} className={cn(chip, on ? chipOn : chipOff)}>{on && <Icon name="check" size={14} />}{o}</button>; })}
      </div>
      {error && <p role="alert" className="text-glass-caption text-danger-text">{error}</p>}
    </div>
  );
}

/** The two-part glass switch (Calendar / Bookings, Day / Week). */
export function Segments<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: readonly { value: T; label: string; badge?: number }[] }) {
  return (
    <div role="group" aria-label={label} className="flex h-12 gap-1 rounded-full border border-border-strong bg-surface p-1 backdrop-blur-[24px]">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={cn("flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full text-glass-chip transition-colors", o.value === value ? "bg-accent text-accent-fg" : "hover:bg-surface")}>
          {o.label}{!!o.badge && <span className="rounded-full bg-warning px-1.5 py-px text-accent-fg">{o.badge}<span className="sr-only"> waiting</span></span>}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="relative h-8 w-13 shrink-0 cursor-pointer rounded-full border border-border-selected bg-glass-selected before:absolute before:-inset-1.5">
      <span aria-hidden className={cn("absolute top-0.5 left-0.5 size-[26px] rounded-full transition-transform", checked ? "translate-x-5 bg-live" : "bg-switch-off")} />
    </button>
  );
}

/** A selectable card with a radio mark (reasons, options). */
export function RadioCards<T extends string>({ label, value, onChange, options }: { label: string; value: T | null; onChange: (v: T) => void; options: readonly { value: T; label: string; sub?: string }[] }) {
  const name = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label key={o.value} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-[18px] border bg-surface p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-ring", o.value === value ? "border-accent" : "border-border")}>
          <span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{o.label}</span>{o.sub && <span className="block text-glass-caption text-fg-muted">{o.sub}</span>}</span>
          <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} className="size-[22px] shrink-0 appearance-none rounded-full border border-border-selected outline-none checked:border-6 checked:border-accent" />
        </label>
      ))}
    </fieldset>
  );
}
