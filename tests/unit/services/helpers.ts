// Demo services in memory, with a pinned demo clock, no latency and a fresh seed per test.

import { afterEach, expect } from "vitest";
import { ServiceError, type MhErrorCode } from "@/lib/errors";
import { createClock, gymDateOf } from "@/services/mock/clock";
import { createMockServices, type MockServices } from "@/services/mock/index";
import type { SessionChannel } from "@/services/mock/runtime/session-store";
import { generateDemoData } from "@/services/mock/seed/generate";
import { createDemoStore } from "@/services/mock/store/demo-store";
import { memoryStorage, type KeyValueStorage } from "@/services/mock/store/storage";
import { validateDemoData } from "@/services/mock/store/validate-import";
import { demoPasswordFor } from "@/services/fixtures/demo-password";
import { personas, type PersonaKey } from "@/services/fixtures/people";
import { GYM_ID } from "@/services/fixtures/gym";
import type { IdempotencyKey, IsoInstant } from "@/types/primitives";

/** Friday 4 Dec 2026, 10:30 IST: the gym is open (demo hours 06:00–22:00 Mon–Sat). */
export const START = "2026-12-04T05:00:00.000Z" as IsoInstant;
export const gymId = GYM_ID;

export interface Demo extends MockServices {
  storage: KeyValueStorage;
  store: ReturnType<typeof createDemoStore>;
  clock: { now: IsoInstant; set(iso: string): void; advance(ms: number): void };
  signIn(persona: PersonaKey): Promise<void>;
}

/**
 * Every demo a test creates is checked afterwards (F2e, C-57): whatever the services wrote must
 * pass the strict record schemas, integrity and business-rule checks, so a scenario exported
 * from the demo can always be imported again.
 */
const created: { store: { getSnapshot(): { data: unknown } } }[] = [];
afterEach(() => {
  const all = created.splice(0);
  for (const d of all) {
    const check = validateDemoData(d.store.getSnapshot().data);
    expect(check.ok ? [] : check.problems.slice(0, 5), "demo data left by this test must stay valid").toEqual([]);
  }
});

export function demo(options: { storage?: KeyValueStorage; now?: string; sessionChannel?: SessionChannel } = {}): Demo {
  const storage = options.storage ?? memoryStorage();
  const clock = {
    now: (options.now ?? START) as IsoInstant,
    set(iso: string) {
      this.now = new Date(iso).toISOString() as IsoInstant;
    },
    advance(ms: number) {
      this.now = new Date(Date.parse(this.now) + ms).toISOString() as IsoInstant;
    },
  };
  const demoClock = () => createClock({ fixedNow: clock.now });
  const store = createDemoStore({ storage, now: () => clock.now, seed: () => generateDemoData(gymDateOf(clock.now)) });
  const mock = createMockServices({ store, storage, clock: demoClock, latency: { minMs: 0, maxMs: 0 }, sessionChannel: options.sessionChannel });
  created.push({ store });
  return {
    ...mock,
    storage,
    store,
    clock,
    async signIn(persona) {
      if (persona) await mock.services.auth.signOut();
      await mock.services.auth.signIn({ email: personas.find((p) => p.key === persona)!.email, password: demoPasswordFor(personas.find((p) => p.key === persona)!.email) });
    },
  };
}

/** Asserts a mock ServiceError with this code (and that it says it is not authoritative). */
export async function rejects(promise: Promise<unknown>, code: MhErrorCode): Promise<ServiceError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error, `expected MH:${code}`).toBeInstanceOf(ServiceError);
  const se = error as ServiceError;
  expect(se.code).toBe(code);
  expect(se.origin).toBe("mock");
  expect(se.isAuthoritative).toBe(false);
  return se;
}

export const key = () => crypto.randomUUID() as IdempotencyKey;

/** Two "tabs" sharing storage: a session change in one is heard by the other. */
export function linkedChannels(): [SessionChannel, SessionChannel] {
  const handlers: (() => void)[] = [() => {}, () => {}];
  const make = (me: number): SessionChannel => ({
    post: () => handlers[1 - me](),
    onMessage: (h) => void (handlers[me] = h),
    close: () => {},
  });
  return [make(0), make(1)];
}
