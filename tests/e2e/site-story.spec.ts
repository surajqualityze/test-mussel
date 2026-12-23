import { expect, test } from "@playwright/test";

// Home §10–12 and the site footer (owner-approved order, 2026-12-04).

test("training formats list four ways in, each linking on", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section", { has: page.locator("#fit-title") });
  const rows = section.locator("[data-row]");
  await expect(rows).toHaveCount(4);
  await expect(rows.first().getByRole("link")).toHaveAttribute("href", "/programs/strength");
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("hovering a training format shows its photo", async ({ page, isMobile }) => {
    test.skip(isMobile, "Hover switching is a desktop pattern.");
    await page.goto("/");
    const fit = page.locator("[data-fit]");
    await page.locator('[data-row="2"]').hover();
    await expect(fit).toHaveAttribute("data-active", "2");
    await expect(page.locator('[data-fit-img="2"]')).toHaveCSS("opacity", "1");
  });
});

test("community and first-day sections render with the trial CTA", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "More than a gym." })).toBeVisible();
  const day = page.locator("section", { has: page.locator("#first-day-title") });
  await expect(day.getByRole("heading", { level: 3 })).toHaveText(["Explore", "Meet the team", "Start training"]);
  await expect(day.getByRole("link", { name: /Try for free/ })).toHaveAttribute("href", "/contact?topic=free-trial");
});

test("the footer carries navigation, CTAs, labelled placeholders, legal links and the year", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  for (const name of ["Gym", "Membership", "Support", "Legal"]) {
    await expect(footer.getByRole("navigation", { name })).toBeVisible();
  }
  await expect(footer.getByRole("link", { name: "Free trial day" }).first()).toHaveAttribute("href", "/contact?topic=free-trial");
  await expect(footer.getByRole("link", { name: "Member login" }).first()).toHaveAttribute("href", "/login");
  // Contact details are placeholders: no invented values [C-03].
  await expect(footer.locator('[data-placeholder="contact"]')).toContainText("To be confirmed");
  await expect(footer.getByRole("link", { name: "Privacy Policy" }).first()).toHaveAttribute("href", "/privacy");
  await expect(footer.getByRole("link", { name: "Terms & Conditions" }).first()).toHaveAttribute("href", "/terms");
  await expect(footer).toContainText(`© ${new Date().getFullYear()} MuscleHub`);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the new sections and footer are readable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-fit-img="0"]')).toHaveCount(1);
    await expect(page.locator("#community-title")).toBeVisible();
    await expect(page.locator("#first-day-title")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
  });
});
