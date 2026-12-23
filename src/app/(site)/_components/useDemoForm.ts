"use client";

import { useEffect, useRef, useState } from "react";

export type Values = Record<string, string>;
/** One check per field name: the message to show, or undefined when the value is fine. */
export type Rules = Record<string, (value: string) => string | undefined>;

export const required = (message: string) => (value: string) => (value.trim() ? undefined : message);
export const email =
  (options: { optional?: boolean } = {}) =>
  (value: string) => {
    const v = value.trim();
    if (!v) return options.optional ? undefined : "Enter your email address.";
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? undefined : "Enter an email address like name@example.com.";
  };

/**
 * DEMO, NOT CONNECTED: the website's contact, report and feedback forms have no backend (C-31). This
 * checks the fields in the browser and hands the values to the result screen. It sends nothing and
 * stores nothing, and the result screen must say so. Replace `setSent` with the real command later.
 */
export function useDemoForm(rules: Rules) {
  const ref = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Values>({});
  const [sent, setSent] = useState<Values | null>(null);

  const values = (form: HTMLFormElement): Values =>
    Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, typeof v === "string" ? v : v.name]));

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = values(event.currentTarget);
    const found: Values = {};
    for (const [name, check] of Object.entries(rules)) {
      const message = check(current[name] ?? "");
      if (message) found[name] = message;
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (!first) return setSent(current);
    const field = event.currentTarget.elements.namedItem(first);
    (field instanceof RadioNodeList ? (field[0] as HTMLElement) : (field as HTMLElement | null))?.focus();
  }

  /** A field that already shows an error is checked again as it changes. */
  function onChange(event: React.ChangeEvent<HTMLFormElement>) {
    const { name } = event.target as unknown as HTMLInputElement;
    if (!errors[name]) return;
    const message = rules[name]?.(values(event.currentTarget)[name] ?? "");
    const next = { ...errors };
    if (message) next[name] = message;
    else delete next[name];
    setErrors(next);
  }

  // `method="dialog"` outside a dialog does nothing, so a click before the page is interactive can
  // never put what was typed into the address bar.
  return { errors, sent, again: () => setSent(null), formProps: { ref, noValidate: true, method: "dialog", onSubmit, onChange } as const };
}

/** Moves focus to an element that replaces what the user was on, so screen readers follow. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}
