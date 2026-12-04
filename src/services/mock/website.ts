// MH_MOCK_RUNTIME
// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// The website's only way into the browser demo (C-57 E7). `submitWebsiteEnquiry()` in
// src/features/leads/data.ts loads this module with `import()` when a visitor submits, so it is
// never part of a public page's initial JavaScript. It holds the leads service alone: no sign-in,
// demo password, dev tools, personas switcher or other services. Phase 1A only: the enquiry is
// saved in this browser and is NOT sent to the gym (C-34).

import type { LeadsService } from "@/services/contracts/leads";
import { MH_MOCK_RUNTIME } from "./marker";
import { createRuntime, LATENCY_PRESETS } from "./runtime/context";
import { readUrlOptions } from "./runtime/url-options";
import { createMockLeadsService } from "./services/leads";
import { getBrowserClockStore, getBrowserDemoStorage, getBrowserDemoStore } from "./store/browser-store";

export interface WebsiteMock {
  /** Always `"MH_MOCK_RUNTIME"` (marker.ts). */
  readonly marker: typeof MH_MOCK_RUNTIME;
  leads: Pick<LeadsService, "submit">;
}

let website: WebsiteMock | null = null;

/**
 * This tab's demo leads service, for website forms. Browser only (C-51). The address-bar options
 * `?mockError=`, `?mockOffline=1` and `?mockLatency=` work here too, so form error states can be
 * tried (E6).
 */
export function getWebsiteMock(): WebsiteMock {
  if (website) return website;
  const clockStore = getBrowserClockStore();
  const url = readUrlOptions(window.location.search);
  const rt = createRuntime({
    store: getBrowserDemoStore(),
    storage: getBrowserDemoStorage(),
    clock: () => clockStore.clock(),
    latency: url.latency ? LATENCY_PRESETS[url.latency] : undefined,
  });
  rt.setFaults(url.faults);
  const leads = createMockLeadsService(rt);
  website = { marker: MH_MOCK_RUNTIME, leads: { submit: (input) => leads.submit(input) } };
  return website;
}
