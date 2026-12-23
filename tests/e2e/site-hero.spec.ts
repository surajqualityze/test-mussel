import { expect, test } from "@playwright/test";

// F3.1: public layout, navigation and home hero (PUBLIC-WEBSITE §3 rows 1–5).

test("home hero renders one h1, the CTAs and the three floating cards", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Show up.");
  await expect(page.getByRole("link", { name: /Try for free/ }).first()).toHaveAttribute("href", "/contact?topic=free-trial");
  await expect(page.getByRole("link", { name: "See the space", exact: true })).toHaveAttribute("href", "#facilities");
  await expect(page.getByRole("list", { name: "At a glance" }).getByRole("listitem")).toHaveCount(3);
  // No invented gym facts: hours are a labelled placeholder until settings exist [C-03].
  await expect(page.locator('[data-placeholder="hours"]')).toBeVisible();
});

test("the hero animation settles with everything visible", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-hero]")).toHaveAttribute("data-hero-ready", "");
  for (const line of await page.locator("[data-hero-line]").all()) {
    await expect(line).toHaveCSS("opacity", "1");
  }
  await expect(page.locator("[data-hero-card]").last()).toHaveCSS("opacity", "1");
});

test("the skip link is first and moves focus to main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
});

test("the header turns from transparent to light glass after 80 px of scroll", async ({ page, isMobile }) => {
  test.skip(isMobile, "Scroll-wheel emulation is desktop only; the state logic is the same.");
  await page.goto("/");
  const header = page.locator("[data-site-header]");
  await expect(header).toHaveAttribute("data-tone", "inverse");
  await page.mouse.wheel(0, 400);
  await expect(header).not.toHaveAttribute("data-tone", "inverse");
});

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens as a dialog, closes with Escape and returns focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Open menu" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Site menu" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Plans" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the hero is fully visible and tips do not auto-advance", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hero-line]").first()).toHaveCSS("opacity", "1");
    await expect(page.getByRole("button", { name: "Pause tips" })).toHaveCount(0);
    const tip = page.getByRole("region", { name: "Training tips" });
    await expect(tip).toContainText("Tip 1 of 4", { ignoreCase: true });
    await tip.getByRole("button", { name: "Next tip" }).click();
    await expect(tip).toContainText("Tip 2 of 4", { ignoreCase: true });
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the headline and CTAs are readable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hero-line]").first()).toBeVisible();
    await expect(page.locator("[data-hero-line]").first()).toHaveCSS("opacity", "1");
    await expect(page.getByRole("link", { name: "See the space", exact: true })).toBeVisible();
  });
});
