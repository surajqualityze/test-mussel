"use client";

import { useState } from "react";
import type { Failure } from "@/features/member/data";
import type { TrainerAction } from "@/services/contracts/trainer";
import { usePortal } from "./portal";

/** The first thing to tell the trainer about a failed action. */
export const problemText = (f: Failure) => Object.values(f.fieldErrors ?? {})[0] ?? f.message;

/** Runs actions for one form or button group and keeps the last problem for it to show. */
export function useRun() {
  const { run, busy } = usePortal();
  const [failure, setFailure] = useState<Failure | null>(null);
  const go = async (action: TrainerAction, done?: string) => {
    setFailure(null);
    const result = await run(action, done);
    setFailure(result);
    return !result;
  };
  return { go, busy, problem: failure && problemText(failure), errors: (failure?.fieldErrors ?? {}) as Partial<Record<string, string>>, clear: () => setFailure(null) };
}
