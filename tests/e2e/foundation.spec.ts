import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// F1 exit: every surface/theme renders primitives, with no console errors (incl. hydration) and no axe violations.
const routes = [
  { path: "/", surface: "site" },
  { path: "/app", surface: "member" },
  { path: "/admin", surface: "admin" },
  { path: "/admin/_design", surface: "admin" },
] as const;

function collectConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

for (const { path, surface } of routes) {
  test(`${path} renders the ${surface} surface cleanly`, async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto(path);
    await expect(page.locator(`[data-surface="${surface}"]`).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors, errors.join("\n")).toEqual([]);

    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}

test("gallery shows all five surface/theme combinations", async ({ page }) => {
  await page.goto("/admin/_design");
  for (const name of ["Website", "Website · black band", "Member app", "Admin · light", "Admin · dark"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
});

test("admin dark theme applies the dark canvas without hydration errors", async ({ page }) => {
  const errors = collectConsoleErrors(page);
  await page.addInitScript(() => window.localStorage.setItem("theme", "dark"));
  await page.goto("/admin");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const bg = await page.locator('[data-surface="admin"]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(11, 11, 12)"); // --neutral-950
  expect(errors, errors.join("\n")).toEqual([]);
});

test("the website is not indexable in Phase 1A", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
