import { describe, expect, it } from "vitest";
import { assertDataSourceAllowed, resolveDataSource } from "@/lib/env/data-source";

describe("data source guard (C-31, C-34)", () => {
  it("uses demo data in Phase 1A", () => {
    expect(resolveDataSource({})).toBe("mock");
  });

  it("allows development", () => {
    expect(() => assertDataSourceAllowed({})).not.toThrow();
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "development" })).not.toThrow();
  });

  it("blocks a production deployment on demo data, even when demo data is allowed", () => {
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "production" })).toThrow(/production builds are blocked/);
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "production", DEMO_DATA: "allow" })).toThrow(/production builds are blocked/);
  });

  it("never falls back to demo data on another host or a preview", () => {
    for (const env of [{}, { VERCEL_ENV: "preview" }, { DEMO_DATA: "" }, { DEMO_DATA: "true" }])
      expect(() => assertDataSourceAllowed({ NODE_ENV: "production", ...env })).toThrow(/no real data source/);
    expect(() => assertDataSourceAllowed({ NODE_ENV: "production", DEMO_DATA: "allow" })).not.toThrow();
  });
});
