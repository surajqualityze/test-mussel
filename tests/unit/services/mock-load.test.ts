// The on-demand demo runtime loader (C-63): one runtime per tab however many callers race, a
// failed load is reported and never retried on its own, and a retry through the same loader
// recovers. The real chunk-download failure is exercised in tests/e2e/runtime-failure.spec.ts.

import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ services: 0, failNext: 0 }));

vi.mock("@/services/mock/index", () => ({
  getBrowserMockServices: () => {
    calls.services++;
    if (calls.failNext > 0) {
      calls.failNext--;
      throw new Error("Failed to load chunk");
    }
    return { marker: "MH_MOCK_RUNTIME", services: {} };
  },
}));
vi.mock("@/services/mock/store/browser-store", () => ({
  getBrowserDemoStore: () => ({ subscribe: () => () => {} }),
  getBrowserClockStore: () => ({ subscribe: () => () => {} }),
}));

type Loader = typeof import("@/services/mock/load");
let load: Loader;

beforeEach(async () => {
  calls.services = 0;
  calls.failNext = 0;
  vi.resetModules(); // a fresh loader (and fresh module state) per test
  load = await import("@/services/mock/load");
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("loadMockRuntime (C-63)", () => {
  it("creates the runtime once, however many callers race", async () => {
    const [a, b, c] = await Promise.all([load.loadMockRuntime(), load.loadMockRuntime(), load.loadMockRuntime()]);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(await load.loadMockRuntime()).toBe(a);
    expect(load.loadedMockRuntime()).toBe(a);
    expect(calls.services).toBe(1);
  });

  it("reports a failed load once and does not try again by itself", async () => {
    calls.failNext = 1;
    const onError = vi.fn();
    const onChange = vi.fn();
    const subscribe = vi.fn(() => () => {});
    load.subscribeToMockRuntime(subscribe, onChange, onError);
    await vi.waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(onChange).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(load.loadedMockRuntime()).toBeNull();
    await flush();
    expect(calls.services).toBe(1); // no automatic retry loop
  });

  it("recovers on retry through the same loader, and tells waiting screens", async () => {
    calls.failNext = 1;
    await expect(load.loadMockRuntime()).rejects.toThrow("Failed to load chunk");
    const recovered = vi.fn();
    load.whenMockRuntimeLoads(recovered);

    const onChange = vi.fn();
    const subscribe = vi.fn(() => () => {});
    load.subscribeToMockRuntime(subscribe, onChange); // "Try again"
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(recovered).toHaveBeenCalledTimes(1);
    expect(calls.services).toBe(2); // one failure, one success: still a single runtime

    const runtime = load.loadedMockRuntime();
    expect(runtime).not.toBeNull();
    expect(await load.loadMockRuntime()).toBe(runtime);
  });

  it("does not report an error to a screen that has gone", async () => {
    calls.failNext = 1;
    const onError = vi.fn();
    const off = load.subscribeToMockRuntime(() => () => {}, () => {}, onError);
    off();
    await load.loadMockRuntime().catch(() => {}); // the same failed attempt, now settled
    await flush();
    expect(onError).not.toHaveBeenCalled();
  });

  it("subscribes at once when the runtime is already loaded", async () => {
    await load.loadMockRuntime();
    const subscribe = vi.fn(() => () => {});
    load.subscribeToMockRuntime(subscribe, () => {});
    expect(subscribe).toHaveBeenCalledTimes(1);
    const listener = vi.fn();
    load.whenMockRuntimeLoads(listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
