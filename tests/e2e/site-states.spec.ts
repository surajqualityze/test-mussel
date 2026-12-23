import { expect, test } from "@playwright/test";
import { axeViolations } from "./axe";

// Shared system states (Figma 190:7174): 401, 403, 404, 500, 503, offline, session expired.

const STATES = [
  ["/errors/401", "Sign in to continue", ["Sign in", "Go home", "Reset your password"]],
  ["/errors/403", "You don’t have access to this page", ["Return to dashboard", "Contact administrator", "Switch account"]],
  ["/no-such-page", "Oops! This page doesn’t exist.", ["Go home", "Go back", "Contact us"]],
  ["/errors/500", "Something went wrong", ["Try again", "Return home", "Report a problem"]],
  ["/errors/503", "We’ll be back shortly", ["Retry", "Contact the front desk"]],
  ["/errors/offline", "You’re offline", ["Retry", "Go home", "Troubleshooting tips"]],
  ["/errors/session-expired", "Your session has expired", ["Sign in again", "Go home", "Sign in with a different account"]],
] as const;

for (const [path, title, actions] of STATES) {
  test(`${path} explains itself, offers its actions and passes axe`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveText([title]);
    const main = page.getByRole("main");
    expect(await main.locator("a, button").allTextContents()).toEqual(actions);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("contentinfo")).toContainText(`© ${new Date().getFullYear()} MuscleHub`);
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("an unknown address or state is a real 404", async ({ request }) => {
  for (const p of ["/no-such-page", "/errors/418", "/errors", "/plans", "/free-trial"]) expect((await request.get(p)).status(), p).toBe(404);
});

test("404: Go back returns to the page before, or home when there is none", async ({ page }) => {
  await page.goto("/safety");
  await page.goto("/no-such-page");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page).toHaveURL(/\/safety$/);
});

for (const [state, link] of [["401", "Sign in"], ["session-expired", "Sign in again"]] as const) {
  test(`${state}: sign-in refuses other sites and keeps the page to return to`, async ({ page }) => {
    const button = page.getByRole("main").getByRole("link", { name: link, exact: true });
    // Every unsafe form is unit-tested with safeNext (tests/unit/auth/access.test.ts). First, because
    // "networkidle" only works on a first visit: Chromium never reports prefetches served from its
    // memory cache as finished.
    await page.goto(`/errors/${state}?next=//example.com/app`);
    await page.waitForLoadState("networkidle");
    await expect(button).toHaveAttribute("href", "/login");
    await page.goto(`/errors/${state}?next=/app/workouts`);
    await expect(button).toHaveAttribute("href", "/login?next=%2Fapp%2Fworkouts");
    await page.goto(`/errors/${state}?next=/admin/members`);
    await expect(button).toHaveAttribute("href", /^\/admin\/login\?next=/);
  });
}

test("500 and 503: the main action asks for the page again", async ({ page }) => {
  for (const [state, name] of [["500", "Try again"], ["503", "Retry"]]) {
    await page.goto(`/errors/${state}`);
    await page.waitForLoadState("networkidle");
    await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name }).click()]);
    await expect(page).toHaveURL(new RegExp(`/errors/${state}$`));
  }
});

test("403: Switch account opens sign-in", async ({ page }) => {
  await page.goto("/errors/403");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Switch account" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test.describe("offline on the website", () => {
  test("following a link offline shows the offline state, keeps the form, and continues by itself", async ({ page, context }) => {
    await page.goto("/contact");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Name").fill("Sara");
    await context.setOffline(true);
    await page.getByRole("contentinfo").getByRole("link", { name: "Safety Guidelines" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "You’re offline" })).toBeFocused();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByLabel("Name")).toHaveValue("Sara");
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("Still no connection.")).toBeVisible();
    await context.setOffline(false);
    await expect(page).toHaveURL(/\/safety$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(["Train safely."]);
  });

  test("links within the page still work offline", async ({ page, context }) => {
    await page.goto("/privacy");
    await page.waitForLoadState("networkidle");
    if (await page.locator("summary", { hasText: "On this page" }).isVisible()) await page.locator("summary", { hasText: "On this page" }).click();
    await context.setOffline(true);
    await page.getByRole("navigation", { name: "On this page" }).filter({ visible: true }).getByRole("link", { name: "5. Sharing" }).click();
    await expect(page.locator("#sharing")).toBeInViewport();
    await expect(page.getByText("You’re offline")).toHaveCount(0);
  });
});
