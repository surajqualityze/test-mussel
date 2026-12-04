// MH_MOCK_RUNTIME
// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The one entry to the Phase 1A demo services (FRONTEND-DATA-STRATEGY §8, C-37). The marker
// on the first line lets Phase 1B's CI scan production output for any trace of the mock runtime.
// What this demo is not (C-49, C-53):
// - Mock sign-in protects nothing: anyone can sign in as any persona, and dev tools can edit the
//   session. There is no password storage, MFA or real rate limit.
// - Permission checks only shape what screens show; they run in the browser.
// - Demo records aren't real: payments and receipts are not financial records, and the demo
//   scanner controls no door.
// - Production builds stay blocked while the data source is mock (next.config.ts).
// Workouts, progress, expenses, notifications, reports and audit stay contract-only until F8–F10.

import type { Services, DemoServiceName } from "@/services/contracts/services";
import { getBrowserDemoStorage, getBrowserDemoStore } from "./store/browser-store";
import { createRuntime, type MockRuntimeOptions, type Runtime } from "./runtime/context";
import { SESSION_KEY, type SessionChannel } from "./runtime/session-store";
import { readOutbox } from "./runtime/outbox";
import { createMockAttendanceService } from "./services/attendance";
import { createMockAuthService } from "./services/auth";
import { createMockGymService } from "./services/gym";
import { createMockLeadsService } from "./services/leads";
import { createMockMembersService } from "./services/members";
import { createMockMembershipsService } from "./services/memberships";
import { createMockPaymentsService } from "./services/payments";
import { createMockPermissionsService } from "./services/permissions";
import { createMockPlansService } from "./services/plans";

export const MH_MOCK_RUNTIME = "MH_MOCK_RUNTIME";

export type DemoServices = Pick<Services, DemoServiceName>;

export interface MockServices {
  services: DemoServices;
  /** Dev-tool controls (F2e): simulated failures and the outbox. Never part of the contracts. */
  devtools: {
    setFaults: Runtime["setFaults"];
    readonly faults: Readonly<Runtime["faults"]>;
    outbox(): ReturnType<typeof readOutbox>;
  };
}

export function createMockServices(options: MockRuntimeOptions): MockServices {
  const rt = createRuntime(options);
  return {
    services: {
      auth: createMockAuthService(rt),
      permissions: createMockPermissionsService(rt),
      gym: createMockGymService(rt),
      members: createMockMembersService(rt),
      plans: createMockPlansService(rt),
      memberships: createMockMembershipsService(rt),
      payments: createMockPaymentsService(rt),
      attendance: createMockAttendanceService(rt),
      leads: createMockLeadsService(rt),
    },
    devtools: {
      setFaults: rt.setFaults,
      faults: rt.faults,
      outbox: () => readOutbox(rt.storage),
    },
  };
}

/** Session changes in other tabs arrive as `storage` events on the session key. */
function storageSessionChannel(): SessionChannel {
  let handler: (() => void) | null = null;
  const onStorage = (event: StorageEvent) => {
    if (event.key === SESSION_KEY || event.key === null) handler?.();
  };
  window.addEventListener("storage", onStorage);
  return {
    // Other tabs hear the localStorage write itself; nothing extra to send.
    post: () => {},
    onMessage: (h) => void (handler = h),
    close: () => window.removeEventListener("storage", onStorage),
  };
}

let browserServices: MockServices | null = null;

/** The demo services for this tab. Browser only, after mount (C-51): throws on the server. */
export function getBrowserMockServices(): MockServices {
  if (browserServices) return browserServices;
  const store = getBrowserDemoStore();
  browserServices = createMockServices({ store, storage: getBrowserDemoStorage(), sessionChannel: storageSessionChannel() });
  return browserServices;
}
