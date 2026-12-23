// Where the demo dev tools may be served (C-57 E1 and its clarification): never on production,
// not on previews until Deployment Protection is confirmed, always locally.

import { describe, expect, it } from "vitest";
import { devToolsAccess, devToolsEnabled, PREVIEW_PROTECTION_VERIFIED } from "@/lib/env/dev-tools";

describe("dev tools access (C-57 E1)", () => {
  it("is not-found on production deployments, whatever else is set", () => {
    expect(devToolsAccess({ VERCEL_ENV: "production" })).toBe("production");
    expect(devToolsAccess({ VERCEL_ENV: "production", VERCEL: "1" }, true)).toBe("production");
    expect(devToolsEnabled({ VERCEL_ENV: "production" })).toBe(false);
  });

  it("stays off on previews while protection is unverified (the state on 2026-12-04)", () => {
    expect(PREVIEW_PROTECTION_VERIFIED).toBe(false);
    expect(devToolsAccess({ VERCEL_ENV: "preview", VERCEL: "1" })).toBe("preview-unverified");
    expect(devToolsEnabled({ VERCEL_ENV: "preview" })).toBe(false);
  });

  it("treats any other Vercel deployment as a preview", () => {
    expect(devToolsAccess({ VERCEL_ENV: "staging" })).toBe("preview-unverified");
    expect(devToolsAccess({ VERCEL: "1" })).toBe("preview-unverified");
  });

  it("opens on previews only once protection is confirmed", () => {
    expect(devToolsAccess({ VERCEL_ENV: "preview" }, true)).toBe("available");
  });

  it("is available locally and under `vercel dev`", () => {
    expect(devToolsAccess({})).toBe("available");
    expect(devToolsAccess({ NODE_ENV: "production" })).toBe("available"); // `pnpm demo start` and e2e
    expect(devToolsAccess({ VERCEL: "1", VERCEL_ENV: "development" })).toBe("available");
  });
});
