import { describe, expect, it } from "vitest";
import { assertDataSourceAllowed, resolveDataSource } from "@/lib/env/data-source";

describe("data source guard (C-31, C-34)", () => {
  it("uses demo data in Phase 1A", () => {
    expect(resolveDataSource({})).toBe("mock");
  });

  it("allows local and preview builds", () => {
    expect(() => assertDataSourceAllowed({})).not.toThrow();
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "preview" })).not.toThrow();
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "development" })).not.toThrow();
  });

  it("blocks a production deployment on demo data", () => {
    expect(() => assertDataSourceAllowed({ VERCEL_ENV: "production" })).toThrow(/production builds are blocked/);
  });
});
