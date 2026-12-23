import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { collectErrors, pinDemoClock } from "./demo";

// F5 Member Home (Figma 23:519, full scroll 142:5641, no plan 23:1109). The demo clock is pinned
// to Fri 4 Dec 2026, 10:30 IST, so the seed and every date on screen are the same on every run.

async function signIn(page: Page, email = "sara@musclehub.com", password = "sara@123") {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Every card has loaded (no skeleton bars left). */
const settled = (page: Page) => expect(page.locator("main [class*=\"animate-pulse\"]")).toHaveCount(0);

test.beforeEach(async ({ context }) => pinDemoClock(context));

test("Home shows Sara's day, plan, week and month, and every card agrees", async ({ page }) => {
  const errors = collectErrors(page);
  await signIn(page);
  const main = page.locator("main");
  await settled(page);

  // Greeting (142:5653) and top row (142:5645). The gym streak is 0 on the pinned clock (C-62 review).
  await expect(main.getByRole("heading", { level: 1, name: "Good morning, Sara" })).toBeVisible();
  await expect(main.getByText("Friday, 4 December")).toBeVisible();
  await expect(main.getByRole("link", { name: "Profile: Sara Shah" })).toHaveAttribute("href", "/app/profile");
  const streak = main.getByRole("button", { name: "Gym streak: fresh start. Streaks and milestones" });
  await streak.click();
  await expect(main.getByRole("link",{name:/White Belt in 24 days/})).toHaveAttribute("href","/app/streaks");
  await streak.press("Escape");
  await expect(streak).toHaveAttribute("aria-expanded","false");
  await expect(main.getByRole("link", { name: "Notifications" })).toHaveAttribute("href", "/app/notifications");

  // Today card (142:5660): the same plan day the Workouts screen shows (WT-7).
  const today = main.getByRole("region", { name: "Today's workout" });
  await expect(today.getByText("My plan · Beginner full body")).toBeVisible();
  await expect(today.getByRole("heading", { name: "Today’s Suggested Workout" })).toBeVisible();
  await expect(today.getByRole("link", { name: /Full Body A/ })).toHaveAttribute("href", /^\/app\/workout\/day\/[0-9a-f-]+$/);
  await expect(today.getByRole("link", { name: "Start Workout" })).toHaveAttribute("href", /^\/app\/workout\/day\/[0-9a-f-]+$/);
  await today.getByRole("button",{name:"Choose another workout"}).click();
  const choices = page.getByRole("dialog",{name:"Choose Another Workout"});
  await expect(choices.getByRole("link",{name:/Full Body B/})).toHaveAttribute("href",/workout\/day/);
  await page.keyboard.press("Escape");
  await expect(choices).toBeHidden();
  await expect(today.getByRole("link", { name: "Edit my schedule" })).toHaveAttribute("href", "/app/schedule");

  // At a glance (142:5675), then the same figures in the sections below.
  const glance = main.getByRole("list", { name: "At a glance" });
  await expect(glance.getByRole("link", { name: "0 of 3 workouts this week" })).toHaveAttribute("href", "/app/insights");
  await expect(glance.getByRole("link", { name: "1 visits in December" })).toHaveAttribute("href", "/app/attendance");
  await expect(glance.getByRole("link", { name: "76 days left on Quarterly" })).toHaveAttribute("href", "/app/membership");

  const week = main.getByRole("region", { name: "This week" });
  await expect(week.getByText("Mon 30 – Sun 6 Dec · target 3 workouts")).toBeVisible();
  await expect(week.getByText("0 of 3 workouts")).toBeVisible();
  await expect(week.getByText("3 to go by Sunday. Any workout counts, planned or your own.")).toBeVisible();
  const days = await week.getByRole("listitem").evaluateAll((items) => items.map((li) => li.getAttribute("aria-label")));
  expect(days).toEqual(["Monday: no workout", "Tuesday: no workout", "Wednesday: no workout", "Thursday: no workout", "Friday (today): no workout", "Saturday: still to come", "Sunday: still to come"]);
  await expect(week.getByText("Tue 1")).toBeVisible(); // last visit

  await expect(main.getByRole("region", { name: "Workouts per week" }).getByText("No workouts logged in the last 8 weeks yet.")).toBeVisible();
  await expect(main.getByRole("region", { name: "Fitness progress" }).getByText("Your progress shows here once you've logged a few workouts.")).toBeVisible();

  const attendance = main.getByRole("region", { name: "Attendance" });
  await expect(attendance.getByText("December so far")).toBeVisible();
  const facts = await attendance.getByRole("listitem").evaluateAll((items) => items.map((li) => li.textContent));
  expect(facts).toEqual(["1visits this month", "1 of 4open days attended", "0day streak"]);

  const shortcuts = main.getByRole("region", { name: "Shortcuts" });
  await expect(shortcuts.getByRole("link")).toHaveText(["Workouts", "Exercise library", "Workout history", "Progress", "Attendance", "Membership", /Streaks & milestones/]);
  expect(errors).toEqual([]);
});

test("Home without a plan offers any workout (Figma 23:1109)", async ({ page }) => {
  const errors = collectErrors(page);
  await signIn(page, "member.b@example.com", "demo-password");
  const today = page.locator("main").getByRole("region", { name: "Today's workout" });
  await expect(today.getByRole("heading", { name: "Train anything you like" })).toBeVisible();
  await expect(today.getByText("No plan yet. Pick any workout, or log a free one.")).toBeVisible();
  await expect(today.getByRole("link", { name: "Start workout" })).toHaveAttribute("href", "/app/workout");
  await expect(today.getByRole("button", { name: "Choose another workout" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("Home keeps working after a refresh and on direct navigation", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Good morning, Sara" })).toBeVisible();
  await page.goto("/app/workout");
  await expect(page.getByRole("heading", { level: 1, name: "Workout" })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1, name: "Good morning, Sara" })).toBeVisible();
});

const SIZES = [
  [320, 640],
  [360, 800],
  [375, 812],
  [390, 844],
  [393, 852],
  [414, 896],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const;

// One test per size: all twelve in one test ran past its time limit on a busy machine.
for (const [width, height] of SIZES)
  test(`Home and the menu fit ${width}×${height}: no sideways scroll, the menu on screen, no accessibility violations`, async ({ page }, info) => {
    await signIn(page);
    await page.setViewportSize({ width, height });
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "Good morning, Sara" })).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}×${height}`).toBe(0);
    // The dock floats inside the screen, with 44 px+ keys.
    const dock = await page.getByRole("navigation", { name: "App" }).locator("> div").boundingBox();
    expect(dock!.x).toBeGreaterThanOrEqual(0);
    expect(dock!.x + dock!.width).toBeLessThanOrEqual(width);
    expect(dock!.y + dock!.height).toBeLessThanOrEqual(height);
    const launcher = await page.getByRole("button", { name: "Open menu" }).boundingBox();
    expect(launcher!.height).toBeGreaterThanOrEqual(44);
    await expect.poll(() => axeViolations(page), { message: `axe at ${width}×${height}` }).toEqual([]);
    await page.screenshot({ path: info.outputPath(`home-${width}x${height}.png`) });

    await page.getByRole("button", { name: "Open menu" }).click();
    const panel = page.getByRole("dialog").locator("section").first();
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.y, `menu top at ${width}×${height}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    expect(await panel.locator("a").evaluateAll((links) => links.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))).toEqual([]);
    expect(await axeViolations(page), `axe with the menu open at ${width}×${height}`).toEqual([]);
    await page.screenshot({ path: info.outputPath(`menu-${width}x${height}.png`) });
  });

test("reduced motion: the menu opens without animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.getByRole("button", { name: "Open menu" }).click();
  const panel = page.getByRole("dialog").locator("section").first();
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

test("offline Home keeps cached summaries and a narrow screen keeps every link in view", async ({page,context}) => {
  await page.setViewportSize({width:320,height:640});
  await signIn(page);
  await expect(page.getByRole("region",{name:"Shortcuts"})).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline/)).toBeVisible();
  await expect(page.getByText("Today’s Suggested Workout")).toBeVisible();
  expect(await page.locator("main a").evaluateAll(links=>links.filter(a=>a.getBoundingClientRect().right>innerWidth).map(a=>a.textContent))).toEqual([]);
  await context.setOffline(false);
  await expect(page.getByText(/You’re offline/)).toBeHidden();
});
