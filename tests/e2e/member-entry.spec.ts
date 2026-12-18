import { expect, test } from "@playwright/test";
import { DATA_KEY, pinDemoClock } from "./demo";
import { axeViolations } from "./axe";

test.beforeEach(async ({ context }) => pinDemoClock(context));

test("member entry counts failures equally for unknown and known emails", async ({ page }, info) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/login");
  await expect(page.getByText(/Your gym gives you/)).toBeVisible();
  const password = page.getByLabel("Password", { exact: true });
  for (const email of ["unknown@example.com", "sara@musclehub.com"]) {
    await page.getByLabel("Email").fill(email);
    await password.fill("wrong-password");
    for (const remaining of [4, 3]) {
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(password).toHaveAccessibleDescription(remaining + " attempts left before a short lock.");
      await expect(page.locator("main").getByRole("alert")).toContainText("That email and password");
    }
  }
  await page.screenshot({ path: info.outputPath("invalid.png") });
  await password.fill("sara@123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("inactive members cannot use deep links and can sign out", async ({ page }, info) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password", { exact: true }).fill("sara@123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.evaluate((key) => {
    const envelope = JSON.parse(localStorage.getItem(key)!);
    envelope.data.members[0].status = "inactive";
    localStorage.setItem(key, JSON.stringify(envelope));
  }, DATA_KEY);
  await page.goto("/app/workout");
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Account inactive" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "App" })).toHaveCount(0);
  for (const width of [320, 360, 375, 390, 393, 414, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 852 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    if (width === 393) await page.screenshot({ path: info.outputPath("inactive.png") });
  }
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
});
