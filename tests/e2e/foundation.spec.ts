import { expect, test, type Page } from "@playwright/test";
import { anchorFixedHeader, axeViolations } from "./axe";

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
    if (path === "/") {
      // Audit the settled page, not the hero entrance mid-fade (opacity lowers measured contrast).
      await expect(page.locator("[data-hero]")).toHaveAttribute("data-hero-ready", "");
      await expect(page.locator("[data-hero-card]").last()).toHaveCSS("opacity", "1");
    }
    expect(errors, errors.join("\n")).toEqual([]);

    // The fixed site header is anchored in place for the scan (see tests/e2e/axe.ts): the
    // whole page is still scanned with every rule, and the header is measured against the hero.
    const restore = surface === "site" ? await anchorFixedHeader(page) : undefined;
    expect(await axeViolations(page)).toEqual([]);
    await restore?.();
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
  expect(bg).toBe("rgb(6, 11, 34)"); // admin dark --bg
  expect(errors, errors.join("\n")).toEqual([]);
});

test("the website is not indexable in Phase 1A", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
