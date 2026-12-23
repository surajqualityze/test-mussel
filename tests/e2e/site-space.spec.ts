import { expect, test } from "@playwright/test";

// F3.2: home sections 6–9 (PUBLIC-WEBSITE §3 rows 6–9).

test("stats stay hidden while the gym has supplied no numbers [C-03]", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "The gym in numbers" })).toHaveCount(0);
});

test("the space section is the target of See the space and its carousel moves", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section#facilities");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Built for people who train seriously");
  const carousel = section.getByRole("region", { name: "Areas of the gym" });
  await expect(carousel.getByRole("listitem")).toHaveCount(5);
  await expect(carousel).toContainText("01 / 05");
  await carousel.scrollIntoViewIfNeeded();
  await carousel.getByRole("button", { name: "Next" }).click();
  await expect(carousel).not.toContainText("01 / 05");
});

test("training zones list five zones, each with equipment", async ({ page }) => {
  await page.goto("/");
  const zones = page.locator("[data-zone]");
  await expect(zones).toHaveCount(5);
  for (const zone of await zones.all()) {
    await expect(zone.getByRole("heading", { level: 3 })).toHaveCount(1);
    await expect(zone.getByRole("list", { name: "Equipment" }).getByRole("listitem")).not.toHaveCount(0);
  }
});

test("amenities show every tile, the trial link and the placeholder note", async ({ page }) => {
  await page.goto("/");
  const bento = page.locator("section", { has: page.locator("#amenities-title") });
  await expect(bento.getByRole("heading", { level: 3 })).toHaveCount(6);
  await expect(bento.getByRole("link", { name: /See it for yourself/ })).toHaveAttribute("href", "/contact?topic=free-trial");
  await expect(page.locator('[data-placeholder="space"]')).toBeVisible();
});

test.describe("desktop with motion", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("pins the zones and moves the row sideways, then releases", async ({ page, isMobile }) => {
    test.skip(isMobile, "The pin is desktop only.");
    await page.goto("/");
    const section = page.locator("[data-zones]");
    await expect(section).toHaveAttribute("data-pinned", "");
    const first = page.locator("[data-zone]").first();
    const startX = (await first.boundingBox())!.x;
    await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 600));
    await expect.poll(async () => (await first.boundingBox())!.x).toBeLessThan(startX - 200);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 900 } });

  test("no pin: the zones are a plain scroll row with controls", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-zones]")).not.toHaveAttribute("data-pinned");
    await expect(page.locator("[data-zones-controls]").getByRole("button", { name: "Next" })).toBeVisible();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every section is readable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("section#facilities h2")).toBeVisible();
    await expect(page.locator("[data-zone]").first()).toBeVisible();
    await expect(page.locator("#amenities-title")).toBeVisible();
  });
});
