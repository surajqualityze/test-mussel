import { expect, test, type Page } from "@playwright/test";
import { anchorFixedHeader, axeViolations } from "./axe";

// F3.5a: inner content pages (PUBLIC-WEBSITE §2) [C-46].
const pages = [
  { path: "/facilities", crumb: "Facilities", placeholder: "facilities" },
  { path: "/programs", crumb: "Programs", placeholder: "programs" },
  { path: "/programs/strength", crumb: "Strength", placeholder: "program" },
  { path: "/programs/fat-loss", crumb: "Fat loss", placeholder: "program" },
  { path: "/programs/beginners", crumb: "Beginners", placeholder: "program" },
  { path: "/programs/functional", crumb: "Functional", placeholder: "program" },
  { path: "/trainers", crumb: "Trainers", placeholder: "trainers" },
] as const;

function consoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

for (const { path, crumb, placeholder } of pages) {
  test.describe(path, () => {
    test.use({ reducedMotion: "reduce" });

    test("renders with breadcrumbs, one h1, a placeholder note and no errors or axe violations", async ({ page }) => {
      const errors = consoleErrors(page);
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
      await expect(crumbs.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
      await expect(crumbs.locator('[aria-current="page"]')).toHaveText(crumb);
      await expect(page.locator(`[data-placeholder="${placeholder}"]`).first()).toBeVisible();
      await expect(page).toHaveTitle(/· MuscleHub$/);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await page.waitForLoadState("networkidle");
      expect(errors, errors.join("\n")).toEqual([]);
      const restore = await anchorFixedHeader(page);
      expect(await axeViolations(page)).toEqual([]);
      await restore();
    });
  });
}

test("the programs index links all four programs", async ({ page }) => {
  await page.goto("/programs");
  for (const slug of ["strength", "fat-loss", "beginners", "functional"]) {
    await expect(page.locator(`main a[href="/programs/${slug}"]`).first()).toBeVisible();
  }
});

test("a program page shows who it's for, a seven-day week and its exercises", async ({ page }) => {
  await page.goto("/programs/beginners");
  await expect(page.locator("#who-title + ul > li")).toHaveCount(3);
  await expect(page.locator("[data-day]")).toHaveCount(7);
  await expect(page.locator('[data-day="training"]')).toHaveCount(3);
  await expect(page.getByText("Goblet Squat")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Other programs" }).getByRole("link")).toHaveCount(3);
});

test("an unknown program is a 404", async ({ page }) => {
  const res = await page.goto("/programs/not-a-program");
  expect(res?.status()).toBe(404);
});

test("trainers shows only coming-soon cards, with no invented people", async ({ page }) => {
  await page.goto("/trainers");
  const cards = page.locator("[data-trainer-placeholder]");
  await expect(cards).toHaveCount(3);
  await expect(cards.getByText("Trainer profile coming soon")).toHaveCount(3);
  await expect(cards.locator("img")).toHaveCount(0);
});

test("home and footer links to the new pages now resolve", async ({ page }) => {
  await page.goto("/");
  for (const href of ["/about", "/facilities", "/programs", "/trainers", "/contact", "/safety", "/help", "/faqs", "/report", "/feedback", "/privacy", "/terms", "/cookies", "/membership-policy", "/refund-policy", "/acceptable-use"]) {
    await expect(page.locator(`footer a[href="${href}"]`).first()).toBeVisible();
  }
});
