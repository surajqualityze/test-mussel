// The `/admin/_dev` pages (C-57, F2e.3) on the server: the first render shows the warning, the
// badge and skeletons and never touches browser storage (any storage access throws on the server,
// C-51); production deployments and unverified previews get not-found (E1). Real-browser checks
// (hydration, accessibility, cross-tab) come with the F2e.5 Playwright suite.

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import DevToolsPage from "@/app/(admin)/admin/%5Fdev/page";
import DevOutboxPage from "@/app/(admin)/admin/%5Fdev/outbox/page";
import { formatGymTime, gymLocalToInstant, instantToGymLocal } from "@/features/demo/data";

afterEach(() => vi.unstubAllEnvs());

const render = (page: () => React.ReactElement) => renderToString(createElement(page));

describe("dev pages, server render", () => {
  it.each([
    ["tools", DevToolsPage],
    ["outbox", DevOutboxPage],
  ])("%s: warning, badge and loading states, no storage read", (_name, page) => {
    expect(typeof window).toBe("undefined");
    const html = render(page);
    expect(html).toContain("Everything here is a browser demo.");
    expect(html).toContain("Demo data");
    expect(html).toContain("Demo dev tools");
    expect(html).toContain('data-slot="skeleton"');
  });

  it.each([
    [{ VERCEL_ENV: "production" }],
    [{ VERCEL_ENV: "preview" }],
  ])("is not-found with %o", (env) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    for (const page of [DevToolsPage, DevOutboxPage]) {
      let error: unknown;
      try {
        render(page);
      } catch (e) {
        error = e;
      }
      expect((error as { digest?: string } | undefined)?.digest).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
    }
  });
});

describe("gym-local time helpers", () => {
  it("formats and parses in Asia/Kolkata whatever the machine's zone", () => {
    expect(formatGymTime("2026-12-04T16:35:00.000Z")).toMatch(/4 Dec,? 2026.*22:05/);
    expect(gymLocalToInstant("2026-12-04T22:05")).toBe("2026-12-04T16:35:00.000Z");
    expect(gymLocalToInstant("not a time")).toBeNull();
    expect(instantToGymLocal("2026-12-04T16:35:00.000Z")).toBe("2026-12-04T22:05");
    expect(instantToGymLocal("2026-12-04T18:30:00.000Z")).toBe("2026-12-05T00:00");
  });
});
