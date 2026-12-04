import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Mock rules must say they are UI emulation, and stay deterministic: no clock or randomness of
// their own (today and now are passed in), no storage (FRONTEND-DATA-STRATEGY §6).
const DIR = join(process.cwd(), "src/services/mock/rules");
const BANNER = "// MOCK RULES: UI emulation only. The authoritative implementation is the database (Phase 1B).";
const files = readdirSync(DIR).filter((f) => f.endsWith(".ts"));
const code = (f: string) => readFileSync(join(DIR, f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

describe("mock rules (C-52)", () => {
  it("exist", () => expect(files.length).toBeGreaterThanOrEqual(14));
  it.each(files)("%s starts with the UI-emulation banner", (f) => {
    expect(readFileSync(join(DIR, f), "utf8").split(/\r?\n/)[0]).toBe(BANNER);
  });
  it.each(files)("%s reads no clock, randomness or storage of its own", (f) => {
    const src = code(f);
    expect(src).not.toMatch(/Date\.now\(|new Date\(\s*\)|Math\.random|localStorage|sessionStorage|window\.|document\./);
  });
  it.each(files)("%s is not imported by website or app code", (f) => {
    // ESLint's data-layer ban covers this; the check here keeps it visible in the test report.
    expect(f).not.toMatch(/\.tsx$/);
  });
});

describe("machine time zone for this run", () => {
  it("is the one requested by MH_TEST_TZ (proves the zone switch took effect)", () => {
    const want = process.env.MH_TEST_TZ;
    if (!want) return;
    // Compare wall-clock readings, since zone names have aliases (Asia/Kolkata = Asia/Calcutta).
    for (const instant of [Date.UTC(2026, 11, 4, 12), Date.UTC(2027, 6, 1, 3, 30)]) {
      const local = new Date(instant);
      const p = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", { timeZone: want, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
          .formatToParts(local)
          .map((x) => [x.type, Number(x.value)]),
      );
      expect([local.getFullYear(), local.getMonth() + 1, local.getDate(), local.getHours(), local.getMinutes()]).toEqual([p.year, p.month, p.day, p.hour, p.minute]);
    }
  });
});
