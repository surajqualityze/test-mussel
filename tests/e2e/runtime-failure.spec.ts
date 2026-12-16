import { expect, test, type Page } from "@playwright/test";
import { pinDemoClock } from "./demo";

// C-63: code loaded on demand (the demo runtime, the drawer, the demo menu) can fail to download.
// Each failure shows an accessible error with "Try again"; nothing retries on its own; a retry
// through the same loader recovers and the normal flow carries on. Chunks are picked by content,
// so this works against the dev server and a production build alike.

/** Fails every script chunk containing `marker` while `blocked.on` is true. */
async function blockChunks(page: Page, marker: string) {
  const blocked = { on: true, hits: 0 };
  await page.route(/\/_next\/static\/chunks\/.+\.js/, async (route) => {
    let response;
    let body: string;
    try {
      response = await route.fetch();
      body = await response.text();
    } catch {
      // The test's own look-ahead fetch failed (a busy local server): let the page fetch it.
      return route.continue().catch(() => {});
    }
    if (blocked.on && body.includes(marker)) {
      blocked.hits++;
      return route.abort("failed");
    }
    return route.fulfill({ response, body });
  });
  return blocked;
}

async function signInAsSara(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password", { exact: true }).fill("sara@123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

const home = (page: Page) => page.getByRole("heading", { level: 1, name: "Good morning, Sara" });

test.beforeEach(async ({ context }) => pinDemoClock(context));
// A chunk request still in flight when a test ends mustn't fail it.
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("the member app shows a failed runtime download, and Try again resumes the session", async ({ page }) => {
  await signInAsSara(page);
  const blocked = await blockChunks(page, "MH_MOCK_RUNTIME");
  await page.reload();

  const alert = page.getByRole("alert").filter({ hasText: "The app couldn't finish loading." });
  await expect(alert).toBeVisible();
  expect(blocked.hits).toBeGreaterThan(0);
  // Turbopack retries a failed chunk once by itself; after that, nothing more is requested.
  await page.waitForTimeout(2000);
  const hits = blocked.hits;
  await page.waitForTimeout(3000);
  expect(blocked.hits).toBe(hits); // no retry loop
  await expect(alert).toBeVisible();

  blocked.on = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(home(page)).toBeVisible(); // same session, normal flow
  await expect(page.getByRole("link", { name: "76 days left on Quarterly" })).toBeVisible(); // F5 Home: the membership card
});

test("sign-in shows a failed runtime download; signing in after it recovers carries on", async ({ page }) => {
  const blocked = await blockChunks(page, "MH_MOCK_RUNTIME");
  await page.goto("/login");
  const alert = page.getByRole("alert").filter({ hasText: "Sign-in couldn’t finish loading." });
  await expect(alert).toBeVisible();
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();

  blocked.on = false;
  // Signing in uses the same loader, so it also retries; the session check then resumes.
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password", { exact: true }).fill("sara@123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(home(page)).toBeVisible();
});

test("the drawer shows a failed download, then opens on Try again with focus handling intact", async ({ page }) => {
  await signInAsSara(page);
  await expect(home(page)).toBeVisible();
  const blocked = await blockChunks(page, "Close menu");

  await page.getByRole("button", { name: "Open menu" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "The menu couldn't load." });
  await expect(alert).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  blocked.on = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  const drawer = page.getByRole("dialog", { name: "Sara Shah" });
  await expect(drawer).toBeVisible();
  await expect(alert).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
});

test("the demo menu shows a failed download, then opens on Try again", async ({ page }) => {
  await signInAsSara(page);
  await expect(home(page)).toBeVisible();
  const blocked = await blockChunks(page, "Browser demo: simulated");

  await page.getByRole("button", { name: "Demo data: open demo menu" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The demo menu couldn't load." })).toBeVisible();

  blocked.on = false;
  await page.getByRole("button", { name: "Demo data: try again to open the demo menu" }).click();
  const menu = page.getByRole("dialog", { name: "Demo menu" });
  await expect(menu).toBeVisible();
  await expect(menu.getByText("Signed in as Sara Shah")).toBeVisible();
});

test("opening the demo menu does not prefetch the dev tools page", async ({ page }) => {
  await signInAsSara(page);
  await expect(home(page)).toBeVisible();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.getByRole("button", { name: "Demo data: open demo menu" }).click();
  const link = page.getByRole("link", { name: "Dev tools" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/admin/_dev");
  await page.waitForTimeout(1500);
  expect(requests.filter((u) => u.includes("/admin/_dev") || u.includes("%2Fadmin%2F_dev"))).toEqual([]);

  // The link still goes there (keyboard activation: Playwright intermittently reported the
  // pointer target "outside of the viewport" in desktop Chromium; see the C-63 report).
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/_dev$/);
});
