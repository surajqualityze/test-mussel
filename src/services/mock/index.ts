import { createTraining } from "./services/training";
import { createTrainer } from "./services/trainer";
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
// Audit stays contract-only (Admin history reads `activity`); progress
// offers only `memberStreaks` (C-62), and workouts only the member-facing part (C-65).

import type { Services, DemoServiceName } from "@/services/contracts/services";
import { getBrowserClockStore, getBrowserDemoStorage, getBrowserDemoStore } from "./store/browser-store";
import { createClockStore, type ClockStore } from "./store/clock-store";
import { createRuntime, LATENCY_PRESETS, type MockRuntimeOptions } from "./runtime/context";
import { createDevtools, type Devtools } from "./runtime/devtools";
import { SESSION_KEY, type SessionChannel } from "./runtime/session-store";
import { readUrlOptions } from "./runtime/url-options";
import { createMockAttendanceService } from "./services/attendance";
import { createMockAuthService } from "./services/auth";
import { createMockGymService } from "./services/gym";
import { createCoaching } from "./services/coaching";
import { createLibrary } from "./services/admin-library";
import { createReports } from "./services/reports";
import { createStaff } from "./services/staff";
import { createActivity } from "./services/admin-activity";
import { createExpenses } from "./services/expenses";
import { createMockLeadsService } from "./services/leads";
import { createMockMembersService } from "./services/members";
import { createMockMembershipsService } from "./services/memberships";
import { createMockPaymentsService } from "./services/payments";
import { createMockPermissionsService } from "./services/permissions";
import { createMockPlansService } from "./services/plans";
import { createMemberAccount } from "./services/member-account";
import { createMemberNotifications } from "./services/notifications";
import { createMockProgressService, type DemoProgressService } from "./services/progress";
import { createMockWorkoutsService, type DemoWorkoutsService } from "./services/workouts";
import { MH_MOCK_RUNTIME } from "./marker";

export { MH_MOCK_RUNTIME };

/**
 * The demo services: the F2 set, plus the one Progress read the member app's Home needs (C-62)
 * and the member-facing part of WorkoutsService (C-65). Phase 1B provides the full services;
 * screens only call what is listed here.
 */
export type DemoServices = Pick<Services, DemoServiceName | "expenses" | "reports"> & { coaching: ReturnType<typeof createCoaching>; library: ReturnType<typeof createLibrary>; staff: ReturnType<typeof createStaff>; activity: ReturnType<typeof createActivity>; attendance: ReturnType<typeof createMockAttendanceService>; notifications: ReturnType<typeof createMemberNotifications>; progress: DemoProgressService; workouts: DemoWorkoutsService };

export interface MockServices {
  /**
   * Always `"MH_MOCK_RUNTIME"`. It is a property of the object every page using the demo gets,
   * so minification can't remove it: the marker the build-output checks look for (C-37, C-57).
   */
  readonly marker: typeof MH_MOCK_RUNTIME;
  services: DemoServices;
  /** Dev-tool commands (F2e, runtime/devtools.ts). Never part of the contracts. */
  devtools: Devtools;
  /** The shared demo clock setting (every tab follows it). */
  clockStore: ClockStore;
}

export interface MockServicesOptions extends MockRuntimeOptions {
  /** The clock setting the dev tools change. Defaults to one over `storage`. */
  clockStore?: ClockStore;
}

export function createMockServices(options: MockServicesOptions): MockServices {
  const clockStore = options.clockStore ?? createClockStore(options.storage);
  const rt = createRuntime({ ...options, clock: options.clock ?? (() => clockStore.clock()) });
  const services: DemoServices = {
    auth: createMockAuthService(rt),
    permissions: createMockPermissionsService(rt),
    gym: createMockGymService(rt),
    members: createMockMembersService(rt),
    plans: createMockPlansService(rt),
    memberships: createMockMembershipsService(rt),
    payments: createMockPaymentsService(rt),
    attendance: createMockAttendanceService(rt),
    leads: createMockLeadsService(rt),
    coaching: createCoaching(rt),
    library: createLibrary(rt),
    staff: createStaff(rt),
    activity: createActivity(rt),
    expenses: createExpenses(rt),
    reports: createReports(rt),
    training: createTraining(rt),
    trainer: createTrainer(rt),
    memberAccount: createMemberAccount(rt),
    notifications: createMemberNotifications(rt),
    progress: createMockProgressService(rt),
    workouts: createMockWorkoutsService(rt),
  };
  return { marker: MH_MOCK_RUNTIME, services, devtools: createDevtools(rt, services, clockStore), clockStore };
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

/** Address-bar options this tab started with that weren't understood (shown by the dev tools). */
let ignoredUrlOptions: readonly string[] = [];
export const ignoredMockUrlOptions = () => ignoredUrlOptions;

/**
 * The demo services for this tab. Browser only, after mount (C-51): throws on the server.
 * `?mockError=`, `?mockOffline=` and `?mockLatency=` are read once, here (E6).
 */
export function getBrowserMockServices(): MockServices {
  if (browserServices) return browserServices;
  const store = getBrowserDemoStore();
  const clockStore = getBrowserClockStore();
  const url = readUrlOptions(window.location.search);
  browserServices = createMockServices({
    store,
    storage: getBrowserDemoStorage(),
    clockStore,
    sessionChannel: storageSessionChannel(),
    latency: url.latency ? LATENCY_PRESETS[url.latency] : undefined,
  });
  browserServices.devtools.setFaults(url.faults);
  ignoredUrlOptions = url.ignored;
  return browserServices;
}
