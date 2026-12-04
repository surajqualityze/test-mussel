import { expect, test, type Page } from "@playwright/test";
import { anchorFixedHeader, axeViolations, headerBackdropContrast } from "./axe";

// Website accessibility beyond the foundation scan: the header in every state against what is
// really behind it, and the whole home page with every section revealed.
// Why the header is anchored for scans: see tests/e2e/axe.ts (axe-core fixed-element limitation).

async function scrollHeaderOver(page: Page, selector: string, offset = 0) {
  await page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel as string);
      if (!el) throw new Error(`Missing ${sel}`);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + (off as number));
    },
    [selector, offset],
  );
}

const header = (page: Page) => page.locator("[data-site-header]");

test.describe("site header contrast in each state", () => {
  test.use({ reducedMotion: "reduce" });

  test("transparent over the hero", async ({ page }) => {
    await page.goto("/");
    await expect(header(page)).toHaveAttribute("data-header-state", "hero");
    await page.waitForLoadState("networkidle"); // the hero photo must be painted to be measured
    const restore = await anchorFixedHeader(page);
    expect(await axeViolations(page, (b) => b.include("[data-site-header]"))).toEqual([]);
    await restore();
    // axe cannot judge text over a photo ("needs review"), so measure it pixel by pixel.
    const results = await headerBackdropContrast(page);
    expect(results.length).toBeGreaterThan(0);
    const failing = results.filter((r) => r.ratio < r.required);
    expect(failing, JSON.stringify(results)).toEqual([]);
  });

  test("light glass over a light section", async ({ page }) => {
    await page.goto("/");
    await scrollHeaderOver(page, "#facilities", 40);
    await expect(header(page)).toHaveAttribute("data-header-state", "light");
    const restore = await anchorFixedHeader(page);
    expect(await axeViolations(page, (b) => b.include("[data-site-header]"))).toEqual([]);
    await restore();
  });

  for (const [name, selector] of [
    ["the zones band", "[data-zones]"],
    ["the community frame", "#community-title"],
    ["the footer", "footer"],
  ] as const) {
    test(`dark glass over ${name}`, async ({ page }) => {
      await page.goto("/");
      await scrollHeaderOver(page, selector, 120);
      await expect(header(page)).toHaveAttribute("data-header-state", "dark");
      const restore = await anchorFixedHeader(page);
      expect(await axeViolations(page, (b) => b.include("[data-site-header]"))).toEqual([]);
      await restore();
    });
  }
});

test.describe("whole home page with every section visible", () => {
  // Reduced motion: scroll reveals never hide anything, so every section's text is measured
  // (with motion on, axe skips text that is still waiting for its reveal at opacity 0).
  test.use({ reducedMotion: "reduce" });

  test("has no WCAG A/AA violations", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const restore = await anchorFixedHeader(page);
    expect(await axeViolations(page)).toEqual([]);
    await restore();
  });
});
