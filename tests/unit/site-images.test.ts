import { describe, expect, it } from "vitest";
import { siteImages } from "@/content/site/images";

// Next's image optimizer aborts an upstream download after 7 s (504). Unsplash originals run to
// ~7 MB, so every remote source asks Unsplash for a bounded size instead (CONTENT-PLACEHOLDERS).
describe("site image register", () => {
  it("requests bounded Unsplash sizes, never the full original", () => {
    const remote = Object.values(siteImages).filter((image) => image.src.startsWith("https://images.unsplash.com/"));
    expect(remote.length).toBeGreaterThan(0);
    for (const { src } of remote) {
      const width = Number(new URL(src).searchParams.get("w"));
      expect(width, src).toBeGreaterThan(0);
      expect(width, src).toBeLessThanOrEqual(2400);
    }
  });
});
