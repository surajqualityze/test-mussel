// MOCK RUNTIME: UI emulation only. The authoritative implementation is the database (Phase 1B).
//
// Address-bar fault options (FRONTEND-DATA-STRATEGY §6, C-57 E6), read once when this tab's demo
// services start. Like the dev-tools panel, they affect this tab only:
//   ?mockError=MH:FORBIDDEN   every command fails with that catalogue code (`FORBIDDEN` also works)
//   ?mockOffline=1            every command fails with UNAVAILABLE (`0` turns it off)
//   ?mockLatency=slow         `none`, `normal` (150–400 ms) or `slow` (2–3 s)
// Values that aren't recognised are ignored and listed, so the dev tools can say so.

import { isMhErrorCode } from "@/lib/errors";
import { LATENCY_PRESETS, type Faults, type LatencyPreset } from "./context";

export interface UrlOptions {
  faults: Partial<Faults>;
  latency: LatencyPreset | null;
  /** `name=value` pairs that were present but not understood. */
  ignored: string[];
}

export function readUrlOptions(search: string): UrlOptions {
  const params = new URLSearchParams(search);
  const out: UrlOptions = { faults: {}, latency: null, ignored: [] };

  const error = params.get("mockError");
  if (error !== null) {
    const code = error.replace(/^MH:/, "");
    if (isMhErrorCode(code)) out.faults.error = code;
    else out.ignored.push(`mockError=${error}`);
  }

  const offline = params.get("mockOffline");
  if (offline !== null) {
    if (offline === "1" || offline === "0") out.faults.offline = offline === "1";
    else out.ignored.push(`mockOffline=${offline}`);
  }

  const latency = params.get("mockLatency");
  if (latency !== null) {
    if (Object.hasOwn(LATENCY_PRESETS, latency)) out.latency = latency as LatencyPreset;
    else out.ignored.push(`mockLatency=${latency}`);
  }

  return out;
}
