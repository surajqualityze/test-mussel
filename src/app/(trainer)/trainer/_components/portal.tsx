"use client";

import { createContext, use, useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useGate, type Gate } from "@/features/auth/components/SessionGate";
import type { Failure, Query } from "@/features/member/data";
import { updateTrainer, useTrainerQuery } from "@/features/trainer/data";
import type { TrainerAction, TrainerView } from "@/services/contracts/trainer";
import { Btn, Icon, Skeleton, StateCard } from "./ui/base";

export interface Portal {
  view: TrainerView;
  gate: Gate;
  /** Runs one action. Success shows `done` as a toast; the failure comes back for the form to show. */
  run: (action: TrainerAction, done?: string) => Promise<Failure | null>;
  busy: boolean;
  toast: (text: string) => void;
}

interface PortalContext extends Omit<Portal, "view"> { query: Query<TrainerView> }
const Context = createContext<PortalContext | null>(null);

export function PortalProvider({ gate, children }: { gate: Gate; children: ReactNode }) {
  const query = useTrainerQuery(gate.session.gymId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string } | null>(null);
  const toast = useCallback((text: string) => setMessage({ text }), []);
  const run = useCallback(async (action: TrainerAction, done?: string) => {
    setBusy(true);
    const result = await updateTrainer(gate.session.gymId, action);
    setBusy(false);
    if (!result.ok) return result;
    if (done) toast(done);
    return null;
  }, [gate.session.gymId, toast]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const value = useMemo(() => ({ query, gate, run, busy, toast }), [query, gate, run, busy, toast]);
  return (
    <Context value={value}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-[calc(6.75rem+env(safe-area-inset-bottom))] z-50 flex justify-center md:bottom-8">
        {message && <p className="flex max-w-md items-center gap-2 rounded-full border border-border-strong bg-sheet py-2.5 pr-5 pl-3.5 text-glass-body shadow-glass"><Icon name="check" size={18} className="text-success" />{message.text}</p>}
      </div>
    </Context>
  );
}

export const usePortalState = () => use(Context);

/** The portal inside a loaded screen. */
export function usePortal(): Portal {
  const context = use(Context);
  if (context?.query.status !== "ready") throw new Error("usePortal needs a screen made with portalScreen().");
  return { ...context, view: context.query.data };
}

export function LoadError({ retry }: { retry: () => void }) {
  return (
    <StateCard icon="offline" title="Couldn’t load this page" actions={<Btn onClick={retry}>Try again</Btn>}>
      <p>Your bookings and clients are safe. Check your connection and try again.</p>
    </StateCard>
  );
}

/**
 * Wraps a screen with its loading and error states. While the gate is still checking, the page is
 * prerendered hidden with no portal, so it renders nothing (see SessionGate).
 */
export function portalScreen<P extends object>(Screen: ComponentType<P>, loading?: ReactNode) {
  return function PortalScreen(props: P) {
    const gate = useGate();
    const context = use(Context);
    if (!gate || !context) return null;
    if (context.query.status === "loading") return loading ?? <Skeleton />;
    if (context.query.status === "error") return <LoadError retry={context.query.retry} />;
    return <Screen {...props} />;
  };
}

/** The trainer's photo: their upload, or the design's local demo photo in development (FQ-02). */
export const photoOf = (v: TrainerView): string | null =>
  v.profile.photo ?? (process.env.NODE_ENV === "development" && v.profile.username === "bharat.trains" ? "/local-member-photo/rohan" : null);
