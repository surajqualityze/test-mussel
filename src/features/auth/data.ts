"use client";

// The auth feature's data layer (FRONTEND-DATA-STRATEGY §3, AUTHENTICATION §7a): the only route
// from the sign-in screens and the app shells to AuthService and PermissionsService. Phase 1B
// swaps the implementation behind these hooks and commands; screens don't change.
//
// Hooks are hydration-safe: the server render and the first client render see "loading", and the
// browser session is read only after mount (§5). Commands return an ActionResult.
// Phase 1A: a browser demo sign-in with public demo passwords. It protects nothing (C-36, C-37, C-84). The demo runtime is loaded
// on demand (C-63), so every call awaits it; the hooks stay "loading" until it has arrived.

import { useEffect, useState } from "react";
import { toActionResult, type ActionResult } from "@/lib/result";
import type { PermissionKey } from "@/lib/permissions/keys";
import type { FirstPasswordInput, OnboardingAction, AcceptInviteInput, RequestResetInput, ResetPasswordInput, SignInInput } from "@/services/contracts/auth";
import { loadMockRuntime, subscribeToMockRuntime, whenMockRuntimeLoads } from "@/services/mock/load";
import type { Session } from "@/types/domain/identity";

const auth = async () => (await loadMockRuntime()).mock.services.auth;

export type SessionState =
  | { status: "loading" }
  | { status: "ready"; session: Session | null }
  /** The demo runtime couldn't be downloaded (C-63). `retry` tries the same shared loader again. */
  | { status: "error"; retry: () => void };

/** Who is signed in, kept current across tabs, sign-in changes and the demo clock (idle expiry). */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    let offRecovered: (() => void) | null = null;
    const again = () => {
      if (!live) return;
      setState({ status: "loading" });
      setAttempt((n) => n + 1);
    };
    const off = subscribeToMockRuntime(
      ({ mock, clockStore, store }) => {
        const authService = mock.services.auth;
        const refresh = () => void authService.getSession().then((session) => live && setState({ status: "ready", session }));
        refresh();
        const offs = [authService.subscribe(refresh), clockStore.subscribe(refresh), store.subscribe(refresh)];
        return () => offs.forEach((o) => o());
      },
      () => {},
      // Only a person's "Try again" starts another attempt, so a lasting failure can't loop. If
      // another caller loads the runtime meanwhile (a sign-in, say), the session resumes by itself.
      () => {
        if (!live) return;
        setState({ status: "error", retry: again });
        offRecovered = whenMockRuntimeLoads(again);
      },
    );
    return () => {
      live = false;
      off();
      offRecovered?.();
    };
  }, [attempt]);
  return state;
}

export type PermissionsState = { status: "loading" } | { status: "ready"; permissions: PermissionKey[] };

/**
 * The signed-in user's permissions at their gym (the union of their staff roles; empty for
 * members). Reloads when the user or their roles change.
 */
export function usePermissions(session: Session | null): PermissionsState {
  const gymId = session?.gymId ?? null;
  const key = session ? `${session.userId}|${session.gymId}|${session.staffRoles.join(",")}` : null;
  const [state, setState] = useState<{ key: string | null; permissions: PermissionKey[] } | null>(null);
  useEffect(() => {
    if (key === null || gymId === null) return;
    let live = true;
    void toActionResult(async () => (await loadMockRuntime()).mock.services.permissions.myPermissions(gymId), "mock").then(
      // A failed lookup grants nothing: the menu shows only what needs no permission.
      (result) => live && setState({ key, permissions: result.ok ? result.data : [] }),
    );
    return () => {
      live = false;
    };
  }, [key, gymId]);
  if (key === null) return { status: "ready", permissions: [] };
  return state?.key === key ? { status: "ready", permissions: state.permissions } : { status: "loading" };
}

// Commands ---------------------------------------------------------------------------------------

/**
 * INVALID_CREDENTIALS (never says which part was wrong), RATE_LIMITED, or FORBIDDEN with
 * `details.account` when the account belongs on another sign-in screen (`input.portal`, C-84).
 */
export const signIn = (input: SignInInput): Promise<ActionResult<Session>> => toActionResult(async () => (await auth()).signIn(input), "mock");

/** Signs out on this device only. Never triggered by gym check-out (AU-7). */
export const signOut = (): Promise<ActionResult<void>> => toActionResult(async () => (await auth()).signOut(), "mock");

/** Always succeeds the same way, whether or not the account exists (no account enumeration). */
export const requestReset = (input: RequestResetInput): Promise<ActionResult<void>> => toActionResult(async () => (await auth()).requestReset(input), "mock");

/** VALIDATION with `details.token`: "invalid", "replaced" or "expired". */
export const resetPassword = (input: ResetPasswordInput): Promise<ActionResult<void>> => toActionResult(async () => (await auth()).resetPassword(input), "mock");

export const inspectInvite = (token: string) => toActionResult(async () => (await auth()).inspectInvite({ token }), "mock");

/** INVITE_EXPIRED (details say if already accepted or replaced), or VALIDATION for an unknown link. */
export const acceptInvite = (input: AcceptInviteInput): Promise<ActionResult<Session>> => toActionResult(async () => (await auth()).acceptInvite(input), "mock");

export const setFirstPassword = (input: FirstPasswordInput) => toActionResult(async () => (await auth()).setFirstPassword(input), "mock");
export const advanceOnboarding = (action: OnboardingAction) => toActionResult(async () => (await auth()).advanceOnboarding(action), "mock");
