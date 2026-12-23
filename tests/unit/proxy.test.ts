import { describe, expect, it } from "vitest";
import { isKnownPath } from "@/proxy";

// src/proxy.ts: real 404s for unknown slugs before rendering [C-48].
describe("proxy slug check", () => {
  it("accepts every known program, article and category", () => {
    for (const p of ["/programs/strength", "/programs/fat-loss", "/programs/beginners", "/programs/functional"]) expect(isKnownPath(p), p).toBe(true);
    for (const p of ["/blog/first-four-weeks", "/blog/progressive-overload", "/blog/recovery-basics"]) expect(isKnownPath(p), p).toBe(true);
    // Categories without visible articles pass here and are static 404s from the build.
    for (const p of ["/blog/category/training", "/blog/category/nutrition", "/blog/category/gym-life"]) expect(isKnownPath(p), p).toBe(true);
  });

  it("accepts only the shared system states under /errors", () => {
    for (const p of ["/errors/401", "/errors/403", "/errors/500", "/errors/503", "/errors/offline", "/errors/session-expired"]) expect(isKnownPath(p), p).toBe(true);
    for (const p of ["/errors", "/errors/404", "/errors/constructor"]) expect(isKnownPath(p), p).toBe(false);
  });

  it("rejects unknown, empty and malformed slugs", () => {
    for (const p of ["/programs/nope", "/blog/nope", "/blog/category", "/blog/category/nope", "/blog/%E0%A4", "/programs/%ZZ", "/blog/Recovery-Basics"]) {
      expect(isKnownPath(p), p).toBe(false);
    }
  });
});
