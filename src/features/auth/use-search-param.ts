"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * A query parameter, read only after hydration: `undefined` on the server and in the first client
 * render, then the value (or null). Keeps the sign-in pages fully prerendered without a Suspense
 * boundary around `useSearchParams` (cacheComponents).
 */
export function useSearchParam(name: string): string | null | undefined {
  return useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get(name),
    () => undefined,
  );
}
