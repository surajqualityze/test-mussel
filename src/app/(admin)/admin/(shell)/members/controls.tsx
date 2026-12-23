"use client";

import { Dialog } from "radix-ui";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import type { IssuedAccount } from "@/services/contracts/members";

export const panel = "min-w-0 space-y-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6";
export const secondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border-strong bg-surface px-4 text-adm-body font-medium text-fg shadow-xs hover:bg-bg-subtle disabled:opacity-50";
export const primary = cn(secondary, "border-transparent bg-accent text-accent-fg hover:bg-accent-hover");
export const inputStyle =
  "min-h-10 w-full min-w-0 rounded-[10px] border border-(--border-input) bg-surface px-3 py-2 text-adm-body text-fg focus-visible:outline-2 focus-visible:outline-ring disabled:bg-bg-subtle aria-invalid:border-danger";
export const back = (
  <Link className="inline-flex items-center gap-2 text-xs font-medium text-accent-text" href="/admin/members">
    <NavIcon name="Prev" /> All members
  </Link>
);
export const displayDate = (value: string) =>
  new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

export function Field({
  title,
  error,
  hint,
  suggestions,
  ...props
}: React.ComponentProps<"input"> & { title: string; hint?: string; error?: string; suggestions?: readonly string[] }) {
  const list = useId();
  return (
    <label className="block min-w-0 space-y-1.5 text-xs text-fg-muted">
      <span className="block font-medium">
        {title}
        {props.required && " *"}
      </span>
      <input {...props} list={suggestions && list} aria-invalid={!!error} className={inputStyle} />
      {suggestions && (
        <datalist id={list}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {error ? <span className="block text-danger">{error}</span> : hint && <span className="block">{hint}</span>}
    </label>
  );
}

const labelled = "block min-w-0 space-y-1.5 text-xs text-fg-muted";

export function Select({ title, hint, children, ...props }: React.ComponentProps<"select"> & { title: string; hint?: string }) {
  return (
    <label className={labelled}>
      <span className="block font-medium">{title}{props.required && " *"}</span>
      <select {...props} className={inputStyle}>{children}</select>
      {hint && <span className="block">{hint}</span>}
    </label>
  );
}

export function Area({ title, hint, ...props }: React.ComponentProps<"textarea"> & { title: string; hint?: string }) {
  return (
    <label className={labelled}>
      <span className="block font-medium">{title}{props.required && " *"}</span>
      <textarea rows={3} {...props} className={cn(inputStyle, "min-h-20")} />
      {hint && <span className="block">{hint}</span>}
    </label>
  );
}

/** The Figma toggle, as a native checkbox so forms and keyboards treat it as one. */
export function Toggle({ title, hint, ...props }: Omit<React.ComponentProps<"input">, "type"> & { title: string; hint?: string }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-4 py-1">
      <span className="min-w-0 font-medium">{title}{hint && <span className="block text-xs font-normal text-fg-muted">{hint}</span>}</span>
      <input
        {...props}
        type="checkbox"
        role="switch"
        className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-border-strong transition-colors before:absolute before:start-0.5 before:top-0.5 before:size-5 before:rounded-full before:bg-surface before:shadow-xs before:transition-transform checked:bg-accent checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 motion-reduce:before:transition-none"
      />
    </label>
  );
}

/** The error line and buttons at the foot of every dialog form. */
export function Actions({ error, busy, cancel, children, note }: { error?: string; busy?: boolean; cancel?: () => void; children: ReactNode; note?: ReactNode }) {
  return (
    <>
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
      <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
        {note && <span className="me-auto text-xs text-fg-muted">{note}</span>}
        {cancel && <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancel</button>}
        {children}
      </footer>
    </>
  );
}

export function Overlay({
  title,
  subtitle,
  close,
  children,
  drawer = false,
  mark = false,
}: {
  title: string;
  subtitle?: string;
  close?: () => void;
  children: ReactNode;
  drawer?: boolean;
  /** The green tick above a success title. */
  mark?: boolean;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close?.();
      }}
    >
      <Dialog.Portal>
        <div data-surface="admin" className="contents">
          <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay" />
          <Dialog.Content
            aria-describedby={undefined}
            onOpenAutoFocus={
              close
                ? undefined
                : (event) => {
                    event.preventDefault();
                    (event.target as HTMLElement).focus();
                  }
            }
            onInteractOutside={(event) => {
              if (!close) event.preventDefault();
            }}
            onEscapeKeyDown={(event) => {
              if (!close) event.preventDefault();
            }}
            className={cn(
              "fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-48px)] flex-col overflow-auto rounded-t-[20px] border border-border bg-(--admin-modal) text-adm-body text-fg shadow-lg backdrop-blur-md md:rounded-[20px]",
              drawer
                ? "md:inset-y-3 md:start-auto md:end-3 md:max-h-none md:w-[440px]"
                : "md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-[460px] md:-translate-1/2",
            )}
          >
            <div className={cn("flex items-center justify-between gap-3 px-6 py-4", close && "border-b border-border")}>
              <div className="min-w-0 wrap-anywhere">
                {mark && (
                  <span aria-hidden className="mb-4 grid size-12 place-items-center rounded-full bg-success-bg text-success">
                    <NavIcon name="Confirm" />
                  </span>
                )}
                <Dialog.Title className="text-2xl leading-tight font-semibold tracking-[-0.5px]">{title}</Dialog.Title>
                {subtitle && <p className="mt-1 text-xs text-fg-muted">{subtitle}</p>}
              </div>
              {close && (
                <Dialog.Close className={cn(secondary, "size-11 shrink-0 px-0")} aria-label="Close">
                  <NavIcon name="Close" />
                </Dialog.Close>
              )}
            </div>
            {children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function PasswordField({ error, reset = false }: { error?: string; reset?: boolean }) {
  const [visible, show] = useState(false);
  const [password, set] = useState("");
  function generate() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    let value = "";
    do {
      value = Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => chars[n % chars.length]).join("");
    } while (!/[0-9]/.test(value) || !/[a-z]/i.test(value));
    set(value);
    show(false);
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-full min-w-0 sm:flex-1">
          <Field
            title={reset ? "New temporary password" : "Temporary password"}
            required
            name="password"
            type={visible ? "text" : "password"}
            value={password}
            onChange={(e) => set(e.target.value)}
            autoComplete="new-password"
            maxLength={72}
            error={error}
            hint="10–72 characters. Not a known leaked password."
          />
          {password && (
            <meter
              className="w-full"
              aria-label="Password strength"
              min={0}
              max={4}
              value={
                password.length < 10
                  ? 1
                  : 2 + Number(/[A-Z]/.test(password) && /[a-z]/.test(password)) + Number(/\d/.test(password))
              }
            />
          )}
        </div>
        {!reset && (
          <button className={cn(secondary, "sm:mt-5")} type="button" onClick={() => show(!visible)}>
            <NavIcon name="Show" />
            {visible ? "Hide" : "Show"}
          </button>
        )}
        <button type="button" className={cn(secondary, "sm:mt-5")} onClick={generate}>
          <NavIcon name="Generate" />
          Generate
        </button>
      </div>
      <p className="flex gap-2">
        <NavIcon name="Expiry" />
        Expires 7 days after it’s issued if the member hasn’t set their own password.
      </p>
      <p className="flex gap-2">
        <NavIcon name="Lock" />
        Shown once on the next screen, then never shown again. Hand it over in person.
      </p>
    </div>
  );
}

export type Handoff = IssuedAccount & { password: string };

export function Credentials({ account, done, reset }: { account: Handoff; done: (assign: boolean) => void; reset?: boolean }) {
  const [confirmed, confirm] = useState(false);
  const [message, report] = useState("");
  const first = account.fullName.split(" ")[0];
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      report("Copied.");
    } catch {
      report("Copy failed. Select the details and copy them manually.");
    }
  }
  return (
    <Overlay mark title={reset ? "New password for " + account.fullName : first + "’s account is ready"}>
      <div className="space-y-3.5 px-6 pb-6">
        <p className="text-fg-muted">
          Give these details to {first} now. {reset ? "Any earlier password no longer works, and they choose a new one at the next sign-in." : "They sign in with the temporary password and choose their own."}
        </p>
        <dl className="space-y-3 rounded-[16px] bg-bg-subtle p-4 font-medium wrap-anywhere">
          {Object.entries({
            Member: account.fullName + " · " + account.memberCode,
            "Sign-in email": account.email,
            "Temporary password": account.password,
            Expires: displayDate(account.expiresAt) + ", if unused",
          }).map(([label, value]) => (
            <div key={label}>
              <dt className="mb-1 text-xs font-normal text-fg-muted">{label}</dt>
              <dd className={label === "Temporary password" ? "font-mono text-xl tracking-wide" : ""}>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <button
            className={secondary}
            onClick={() =>
              copy(
                [account.fullName, account.memberCode, account.email, account.password, displayDate(account.expiresAt)].join(
                  "\n",
                ),
              )
            }
          >
            Copy credentials
          </button>
          <button className={secondary} onClick={() => copy(account.password)}>
            Copy password
          </button>
        </div>
        {message && <p role="status">{message}</p>}
        <p className="flex gap-2.5 rounded-[12px] bg-warning-bg p-3 text-warning">
          <NavIcon name="Alert" /> You won’t see this password again. Give it to the member now.
        </p>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="size-5" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
          I’ve given these details to the member
        </label>
        <div className="flex flex-wrap justify-end gap-3">
          {!reset && (
            <button className={secondary} disabled={!confirmed} onClick={() => done(true)}>
              Assign membership
            </button>
          )}
          <button className={primary} disabled={!confirmed} onClick={() => done(false)}>
            Done
          </button>
        </div>
      </div>
    </Overlay>
  );
}
