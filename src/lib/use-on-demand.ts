"use client";

import { useCallback, useRef, useState } from "react";

export type OnDemand<T> = { status: "idle" } | { status: "loading" } | { status: "ready"; value: T } | { status: "error" };

/**
 * Code loaded with `import()` when first needed (C-63), with a state a screen can show: idle,
 * loading, ready or a failed download. `start()` begins a load; after a failure it tries again
 * (the bundler drops a failed chunk, so the next `import()` downloads it afresh). Only a call to
 * `start()` loads, so a lasting failure never loops. Unlike `React.lazy`, a failure is a state
 * to show, not an error thrown at the page.
 */
export function useOnDemand<T>(load: () => Promise<T>): [OnDemand<T>, () => void] {
  const [state, setState] = useState<OnDemand<T>>({ status: "idle" });
  const busy = useRef(false);
  const done = useRef(false);
  const start = useCallback(() => {
    if (busy.current || done.current) return;
    busy.current = true;
    setState({ status: "loading" });
    load().then(
      (value) => {
        done.current = true;
        busy.current = false;
        setState({ status: "ready", value });
      },
      () => {
        busy.current = false;
        setState({ status: "error" });
      },
    );
  }, [load]);
  return [state, start];
}
