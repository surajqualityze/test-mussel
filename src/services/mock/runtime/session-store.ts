// MOCK RUNTIME: UI emulation only. The authoritative implementation is Supabase Auth (Phase 1B).
//
// The demo session, saved under `musclehub:demo:v1:session` (C-35). It holds who is signed in
// and when they were last active, plus recent failed sign-ins for the emulated rate limit
// (C-53 D3). Anyone can edit it with browser dev tools: it protects nothing.

import type { GymId, IsoInstant, UserId } from "@/types/primitives";
import { demoKey, type KeyValueStorage } from "../store/storage";

export interface StoredSession {
  credentialVersion?: string;
  userId: UserId;
  gymId: GymId;
  signedInAt: IsoInstant;
  /** Moved forward by every authenticated call; idle expiry counts from here (AU-4). */
  lastActiveAt: IsoInstant;
}

export interface SessionState {
  session: StoredSession | null;
  /** Failed sign-in times per lower-cased email, for the emulated rate limit. */
  failures: Record<string, IsoInstant[]>;
}

const KEY = demoKey("session");
const EMPTY: SessionState = { session: null, failures: {} };

export function readSessionState(storage: KeyValueStorage): SessionState {
  try {
    const raw = JSON.parse(storage.get(KEY) ?? "null") as Partial<SessionState> | null;
    if (!raw || typeof raw !== "object") return { ...EMPTY, failures: {} };
    const s = raw.session;
    const session = s && typeof s.userId === "string" && typeof s.gymId === "string" && typeof s.lastActiveAt === "string" && typeof s.signedInAt === "string" ? s : null;
    const failures = raw.failures && typeof raw.failures === "object" ? raw.failures : {};
    return { session, failures };
  } catch {
    return { ...EMPTY, failures: {} };
  }
}

export function writeSessionState(storage: KeyValueStorage, state: SessionState): void {
  storage.set(KEY, JSON.stringify(state));
}

/** Tells other tabs the session changed. In the browser: `storage` events on the session key. */
export interface SessionChannel {
  post(): void;
  onMessage(handler: () => void): void;
  close(): void;
}

export const SESSION_KEY = KEY;
