import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { collectErrors, pinDemoClock } from "./demo";

// F4.2.1 Member Home (MEMBER-APPLICATION §4, C-62). The demo clock is pinned to Fri 4 Dec 2026,
// 10:30 IST, so the seed and every date on screen are the same on every run.

async function signInAsMeera(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("member.a@example.com");
  await page.getByLabel("Password", { exact: true }).fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

test.beforeEach(async ({ context }) => pinDemoClock(context));

test("Home answers: am I active, have I checked in, what's my workout, how consistent am I", async ({ page }) => {
  const errors = collectErrors(page);
  await signInAsMeera(page);
  const main = page.locator("main");

  await expect(main.getByRole("heading", { level: 1, name: "Good morning, Meera" })).toBeVisible();
  await expect(main.getByText("Friday, 4 December")).toBeVisible();

  // Exact figures for Meera on the pinned clock, worked out from the seed in
  // tests/unit/member/home-figures.test.ts (C-62 review).
  const today = main.getByRole("region", { name: "Today" });
  await expect(today.getByText("Quarterly", { exact: true })).toBeVisible();
  await expect(today.getByText("Active", { exact: true })).toBeVisible();
  await expect(today.getByText("Valid until 17 Feb 2027 · 76 days left", { exact: true })).toBeVisible();
  await expect(today.getByText("Renewed: next term starts 18 Feb", { exact: true })).toBeVisible();
  await expect(today.getByText("Not checked in yet today", { exact: true })).toBeVisible();
  await expect(today.getByText("Last visit on Tue, 1 Dec", { exact: true })).toBeVisible();

  // The hero is the same plan day the Workout tab shows (WT-7), not an empty state (C-65 D7).
  const workout = main.getByRole("region", { name: "Full Body A" });
  await expect(workout.getByText("Today · Day 1 of 2")).toBeVisible();
  await expect(workout.getByText("5 exercises")).toBeVisible();
  await expect(workout.getByRole("link", { name: "See exercises" })).toHaveAttribute("href", /^\/app\/workout\/day\/[0-9a-f-]+$/);
  await expect(main.getByText("No plan yet")).toHaveCount(0);

  const consistency = main.getByRole("region", { name: "Consistency" });
  await expect(consistency.getByText("Gym streak")).toBeVisible();
  await expect(consistency.getByText("0", { exact: true })).toBeVisible();
  await expect(consistency.getByText("3 days", { exact: true })).toBeVisible();
  await expect(consistency.getByText("Check in today to keep it going")).toHaveCount(0); // nothing to keep at 0
  const week = consistency.getByRole("list");
  await expect(week.getByRole("listitem")).toHaveCount(7);
  await expect(consistency.getByText(/^1 visit\s*of 5 open days$/)).toBeVisible();
  const days = await week.getByRole("listitem").evaluateAll((items) => items.map((li) => li.getAttribute("aria-label")));
  expect(days).toEqual([
    "Monday, 30 November: not visited",
    "Tuesday, 1 December: visited",
    "Wednesday, 2 December: not visited",
    "Thursday, 3 December: not visited",
    "Friday, 4 December (today): not visited yet",
    "Saturday, 5 December: still to come",
    "Sunday, 6 December: gym closed",
  ]);
  await expect(consistency.getByText("December so far: 1 visit on 4 open days so far. Days visited: 1 December.", { exact: true })).toBeAttached();
  expect(errors).toEqual([]);
});

test("Home has no accessibility violations and no sideways scroll at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await signInAsMeera(page);
  await expect(page.getByRole("region", { name: "Consistency" }).getByText("Gym streak")).toBeVisible();
  await expect(page.locator("main [class*=\"animate-pulse\"]")).toHaveCount(0); // every block has loaded
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  expect(await axeViolations(page)).toEqual([]);
});

test("Home and the Workout tab agree when no plan is assigned", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/login");
  await page.getByLabel("Email").fill("member.b@example.com");
  await page.getByLabel("Password", { exact: true }).fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: "No plan yet" })).toBeVisible();
  await expect(main.getByText("Your gym hasn't assigned you a workout plan yet.", { exact: false })).toBeVisible();
  await expect(main.getByRole("button", { name: "Start workout" })).toHaveCount(0);
  expect(errors).toEqual([]);
});
