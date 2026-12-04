// Address-bar fault options (FRONTEND-DATA-STRATEGY §6, C-57 E6).

import { describe, expect, it } from "vitest";
import { readUrlOptions } from "@/services/mock/runtime/url-options";

describe("address-bar fault options", () => {
  it("reads nothing from an ordinary address", () => {
    expect(readUrlOptions("")).toEqual({ faults: {}, latency: null, ignored: [] });
    expect(readUrlOptions("?page=2")).toEqual({ faults: {}, latency: null, ignored: [] });
  });

  it.each([
    ["?mockError=MH:FORBIDDEN", { error: "FORBIDDEN" }],
    ["?mockError=MH%3AUNAVAILABLE", { error: "UNAVAILABLE" }],
    ["?mockError=SESSION_NOT_OPEN", { error: "SESSION_NOT_OPEN" }],
    ["?mockOffline=1", { offline: true }],
    ["?mockOffline=0", { offline: false }],
  ])("%s", (search, faults) => {
    expect(readUrlOptions(search)).toEqual({ faults, latency: null, ignored: [] });
  });

  it.each(["none", "normal", "slow"])("?mockLatency=%s", (preset) => {
    expect(readUrlOptions(`?mockLatency=${preset}`).latency).toBe(preset);
  });

  it("combines options", () => {
    expect(readUrlOptions("?mockError=MH:FORBIDDEN&mockOffline=1&mockLatency=slow")).toEqual({
      faults: { error: "FORBIDDEN", offline: true },
      latency: "slow",
      ignored: [],
    });
  });

  it("ignores and lists values it doesn't understand, never inventing a code", () => {
    expect(readUrlOptions("?mockError=MH:NOPE&mockOffline=yes&mockLatency=toString")).toEqual({
      faults: {},
      latency: null,
      ignored: ["mockError=MH:NOPE", "mockOffline=yes", "mockLatency=toString"],
    });
  });
});
