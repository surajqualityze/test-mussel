import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { DATA_KEY, DEMO_NOW, collectErrors, pinDemoClock } from "./demo";

// F4.2.2b Member workout reading screens (C-65). The demo clock is pinned to Fri 4 Dec 2026,
// 10:30 IST, so Sara's plan starts "today" and nothing has been trained yet (WT-7: Day 1).

// Each account signs in on its own screen with its own demo password (C-84; public demo values).
const SARA = { email: "sara@musclehub.com", password: "sara@123", login: "/login" };
const RAHUL = { email: "member.b@example.com", password: "demo-password", login: "/login" };
const OWNER = { email: "suraj@musclehub.com", password: "suraj@123#2027", login: "/admin/login" };
const NOTICE_KEY = "musclehub:demo-rebuild-notice";

async function signIn(page: Page, who: { email: string; password: string; login: string }, home = /\/app$/) {
  await page.goto(who.login);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(home);
}

/** Marks the saved data as the previous version (schema 1, seed 2), so the next load rebuilds it. */
async function makeOutdated(page: Page) {
  await page.evaluate((key) => {
    const envelope = JSON.parse(localStorage.getItem(key)!);
    Object.assign(envelope, { schemaVersion: 1, seedVersion: 2 });
    localStorage.setItem(key, JSON.stringify(envelope));
  }, DATA_KEY);
  await page.reload();
}

test.beforeEach(async ({ context }) => pinDemoClock(context));

test("Sara sees today's plan day, the whole plan, a plan day and an exercise", async ({ page }) => {
  const errors = collectErrors(page);
  await signIn(page, SARA);

  // Workouts is one of the menu's destinations (F5, Figma 20:597); the dock then shows it.
  const dock = page.getByRole("navigation", { name: "App" });
  await dock.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Workouts" }).click();
  await expect(page).toHaveURL(/\/app\/workout$/);
  await expect(dock.getByText("Workouts", { exact: true })).toBeVisible();
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1, name: "Workout" })).toBeVisible();

  // WT-7: nothing completed yet, so today is the rotation's first day.
  const hero = main.getByRole("region", { name: "Full Body A" });
  await expect(hero.getByText("Today · Day 1 of 2")).toBeVisible();
  await expect(hero.getByText("45 min")).toBeVisible();
  await expect(hero.getByText("5 exercises")).toBeVisible();
  await expect(hero.getByText("15 sets")).toBeVisible();
  const start = hero.getByRole("button", { name: "Start workout" });
  await expect(start).toBeEnabled();

  const plan = main.getByRole("region", { name: "Beginner full body" });
  await expect(plan.getByText("Assigned by your gym · since 4 Dec")).toBeVisible();
  await expect(plan.getByRole("link")).toHaveCount(2);
  await expect(plan.getByRole("link", { name: /Full Body A/ })).toHaveAttribute("aria-current", "step");
  await expect(plan.getByRole("link", { name: /Full Body B/ })).not.toHaveAttribute("aria-current");

  // The plan day: five exercises in order with sets × reps and rest.
  await hero.getByRole("link", { name: "See exercises" }).click();
  await expect(page).toHaveURL(/\/app\/workout\/day\/[0-9a-f-]+$/);
  await expect(main.getByRole("link",{name:"Workout", exact:true})).toBeVisible(); // top-bar title
  await expect(dock.getByText("Workouts", { exact: true })).toBeVisible(); // still in Workouts
  await expect(main.getByRole("heading", { level: 1, name: "Full Body A" })).toBeVisible();
  await expect(main.getByText("Day 1 of 2 · Beginner full body")).toBeVisible();
  const list = main.getByRole("region", { name: "Exercises, in order" }).getByRole("listitem");
  await expect(list).toHaveCount(5);
  const rows = await list.evaluateAll((items) => items.map((li) => li.textContent?.replace(/\s+/g, " ").trim()));
  expect(rows.map((r) => r?.replace(/\s*·.*$/, ""))).toEqual(["1Goblet Squat3 × 10–12", "2Dumbbell Bench Press3 × 8–12", "3Lat Pulldown3 × 8–12", "4Romanian Deadlift3 × 8–10", "5Plank3 × 30 s"]);
  await expect(list.nth(0)).toContainText("Rest 75 s");
  await expect(list.nth(3)).toContainText("Rest 2 min");
  await expect(main.getByRole("button", { name: "Start workout" })).toBeEnabled();

  // Exercise detail: chips, the day's target, steps, mistakes, safety, WL-6 and the demo label.
  await list.nth(1).getByRole("link").click();
  await expect(page).toHaveURL(/\/app\/workout\/day\/[0-9a-f-]+\/exercise\/[0-9a-f-]+$/);
  const article = main.getByRole("article", { name: "Dumbbell Bench Press" });
  await expect(article.getByRole("list", { name: "About this exercise" })).toContainText("Dumbbell");
  await expect(article.getByRole("list", { name: "About this exercise" })).toContainText("Beginner");
  const target = article.getByRole("region", { name: "Target · Full Body A" });
  await expect(target.getByText("3 × 8–12")).toBeVisible();
  await expect(target.getByText("Rest 90 s")).toBeVisible();
  await expect(article.getByRole("region", { name: "Muscles worked" }).getByRole("listitem").first()).toContainText("primary");
  expect(await article.getByRole("region", { name: "How to do it" }).getByRole("listitem").count()).toBeGreaterThanOrEqual(3);
  await expect(article.getByRole("region", { name: "Breathing" })).toBeVisible();
  await expect(article.getByRole("region", { name: "Common mistakes" }).getByRole("listitem").first()).toBeVisible();
  await expect(article.getByRole("region", { name: "Safety" })).toBeVisible();
  await expect(article.getByText("Consult a trainer or doctor if you have an injury or medical condition.")).toBeVisible();
  await expect(article.getByText("Demo content · not reviewed by a trainer")).toBeVisible();

  // Back to the day.
  await main.getByRole("link", { name: "Full Body A" }).click();
  await expect(main.getByRole("heading", { level: 1, name: "Full Body A" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("Rahul has no plan: an empty state that invents nothing", async ({ page }) => {
  const errors = collectErrors(page);
  await signIn(page, RAHUL);
  await page.goto("/app/workout");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: "No plan yet" })).toBeVisible();
  await expect(main.getByText("Your gym hasn't assigned you a workout plan yet.", { exact: false })).toBeVisible();
  await expect(main.getByRole("button", { name: "Start workout" })).toHaveCount(0);
  await expect(main.getByText("Workout in progress")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a plan day that isn't in the member's plan says so", async ({ page }) => {
  await signIn(page, RAHUL);
  await page.goto("/app/workout/day/00000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "This day isn't in your plan" })).toBeVisible();
});

test("an exercise link that doesn't match the plan says so", async ({ page }) => {
  await signIn(page, SARA);
  await page.goto("/app/workout/day/not-a-day/exercise/not-an-exercise");
  await expect(page.getByRole("heading", { name: "Exercise not found" })).toBeVisible();
});

test("a workout in progress shows the resume banner first (WT-1)", async ({ page }) => {
  const errors = collectErrors(page);
  await signIn(page, SARA);
  await page.goto("/app/workout");
  await expect(page.getByRole("region", { name: "Full Body A" })).toBeVisible();
  // An in-progress workout started 25 minutes before the pinned "now", as if from another device.
  const started = new Date(Date.parse(DEMO_NOW) - 25 * 60_000).toISOString();
  // Written into the saved demo data the way another tab would, then picked up on reload.
  await page.evaluate(
    ([key, at]) => {
      const envelope = JSON.parse(localStorage.getItem(key)!);
      const d = envelope.data;
      const plan = d.workoutPlans[0];
      d.workoutSessions.push({
        id: "00000000-0000-4000-8000-0000000a0001",
        clientId: "00000000-0000-4000-8000-0000000c0001",
        gymId: d.gym.id,
        memberId: plan.memberId,
        templateId: plan.days[0].templateId,
        planDayId: plan.days[0].id,
        gymDate: "2026-12-04",
        startedAt: at,
        completedAt: null,
        status: "in_progress",
        notes: null,
        exercises: [],
        lastActivityAt: at,
      });
      envelope.revision += 1;
      localStorage.setItem(key, JSON.stringify(envelope));
    },
    [DATA_KEY, started] as const,
  );
  await page.reload();
  const banner = page.getByRole("region", { name: "Workout in progress" });
  await expect(banner).toBeVisible();
  await expect(banner.getByText("Started 25 min ago")).toBeVisible();
  const resume = banner.getByRole("button", { name: "Resume" });
  await expect(resume).toBeEnabled();
  // It comes before today's hero.
  await expect(page.locator("main section").first()).toHaveAccessibleName("Workout in progress");
  await expect(page.locator("main section").nth(1)).toHaveAccessibleName("Full Body A");
  await page.goto("/app");
  await page.getByRole("button",{name:"Resume",exact:true}).click();
  await expect(page).toHaveURL(/\/app\/workout\/active$/);
  expect(errors).toEqual([]);
});

test.describe("the one-time rebuild notice (C-65)", () => {
  test("members see it after a rebuild until they dismiss it, and never again for that rebuild", async ({ page }) => {
    await signIn(page, SARA);
    await page.goto("/app/workout");
    await expect(page.getByRole("region", { name: "Full Body A" })).toBeVisible();
    await expect(page.getByText("Demo data was refreshed")).toHaveCount(0);

    await makeOutdated(page);
    const notice = page.getByRole("status").filter({ hasText: "Demo data was refreshed" });
    await expect(notice).toBeVisible();
    // Still there after a reload (the store reports the rebuild only on the load that did it).
    await page.reload();
    await expect(notice).toBeVisible();
    // Keyboard: Tab reaches Dismiss.
    const dismiss = notice.getByRole("button", { name: "Dismiss" });
    await dismiss.focus();
    await page.keyboard.press("Enter");
    await expect(notice).toHaveCount(0);
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).acknowledged, NOTICE_KEY)).toBe(true);
    await page.reload();
    await expect(page.getByRole("region", { name: "Full Body A" })).toBeVisible();
    await expect(page.getByText("Demo data was refreshed")).toHaveCount(0);
  });

  test("staff see it in the admin shell", async ({ page }) => {
    await signIn(page, OWNER, /\/admin/);
    await expect(page.locator("main#main")).toBeVisible(); // past the sign-in check: the shell is up
    await makeOutdated(page);
    const notice = page.getByRole("status").filter({ hasText: "Demo data was refreshed" });
    await expect(notice).toBeVisible();
    await notice.getByRole("button", { name: "Dismiss" }).click();
    await expect(notice).toHaveCount(0);
  });
});

test.describe("accessibility", () => {
  for (const [name, width, height] of [
    ["390 px", 390, 844],
    ["1440 px", 1440, 900],
  ] as const) {
    // Blocks fade in; each scan polls until they settle (a real violation still fails at the timeout).
    test(`the workout tab, a plan day and an exercise pass axe at ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await signIn(page, SARA);
      await page.goto("/app/workout");
      await expect(page.getByRole("region", { name: "Beginner full body" })).toBeVisible();
      await expect.poll(() => axeViolations(page)).toEqual([]);
      await page.getByRole("link", { name: "See exercises" }).click();
      await expect(page.getByRole("region", { name: "Exercises, in order" })).toBeVisible();
      await expect.poll(() => axeViolations(page)).toEqual([]);
      await page.getByRole("region", { name: "Exercises, in order" }).getByRole("link").first().click();
      await expect(page.getByRole("region", { name: "Safety" })).toBeVisible();
      await expect.poll(() => axeViolations(page)).toEqual([]);
    });
  }
});

test("log, pause, resume after reload, finish and review a workout", async ({ page }) => {
  test.slow();
  await signIn(page, SARA);
  await page.goto("/app/workout");
  await page.getByRole("button",{name:"Start workout"}).click();
  const main = page.getByRole("main");
  const modal = page.getByRole("dialog");
  for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
    await page.setViewportSize({width,height});
    await expect(main.getByRole("button",{name:"Log set 1", exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
  }
  await page.setViewportSize({width:320,height:640});
  await main.getByRole("button",{name:"Pause workout"}).click();
  await expect(modal).toHaveAccessibleName("Workout paused");
  await page.reload();
  await expect(modal).toHaveAccessibleName("Workout paused");
  await modal.getByRole("button",{name:"Resume"}).click();
  await main.getByRole("button",{name:"Log set 1",exact:true}).click();
  await modal.getByLabel("Weight (kg)",{exact:true}).fill("20");
  await modal.getByLabel("Reps",{exact:true}).fill("10");
  await modal.getByRole("button",{name:"Log set"}).click();
  await main.getByRole("button",{name:"+15",exact:true}).click();
  await page.reload();
  await main.getByRole("button",{name:"Skip",exact:true}).click();
  await page.reload();
  await expect(main.getByText("1 of 15 sets")).toBeVisible();
  await main.getByRole("button",{name:"Finish",exact:true}).click();
  await modal.getByLabel("Note").fill("Session note");
  await modal.getByRole("button",{name:"Finish & save"}).click();
  await expect(main.getByRole("heading",{name:"Workout complete"})).toBeVisible();
  await expect(main.getByText("200 kg",{exact:true})).toBeVisible();
  await main.getByRole("link",{name:/Saved to history/}).click();
  await main.getByRole("button",{name:/Full Body A/}).click();
  await expect(main.getByText("Session note").filter({visible:true})).toBeVisible();
  await page.goto("/app/workout");
  await expect(main.getByRole("region",{name:"Full Body B"})).toBeVisible();
});

test("choose, reorder and log a custom workout without an assigned plan", async ({page}) => {
  test.slow();
  await signIn(page,RAHUL);
  await page.goto("/app/library");
  const main = page.getByRole("main");
  const search = main.getByRole("searchbox");
  await search.fill("zercher");
  await main.getByRole("button",{name:"Clear search"}).click();
  await main.getByRole("button",{name:"Select Goblet Squat"}).click();
  await main.getByRole("button",{name:"Select Plank",exact:true}).click();
  await main.getByRole("button",{name:"Review"}).click();
  await main.getByRole("button",{name:"Move Plank up or down"}).press("ArrowUp");
  await main.getByRole("button",{name:"Start workout"}).click();
  await expect(main.getByRole("button",{name:/Plank/,expanded:true})).toBeVisible();
  await main.getByRole("button",{name:"Log set 1",exact:true}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Seconds",{exact:true}).fill("35");
  await dialog.getByRole("button",{name:"Log set"}).click();
  await expect(main.getByRole("button",{name:"Edit set 1"})).toContainText("35");
  await main.getByRole("button",{name:"Skip",exact:true}).click();
  await main.getByRole("button",{name:"Exercise options"}).click();
  await dialog.getByRole("button",{name:/Remove from workout/}).click();
  await expect(dialog).toBeHidden();
  await expect(main.getByRole("button",{name:/Goblet Squat/,expanded:true})).toBeVisible();
  await page.reload();
  await expect(main.getByRole("button",{name:/Goblet Squat/,expanded:true})).toBeVisible();
  await expect(main.getByRole("button",{name:/Plank/})).toHaveCount(0);
  await main.getByRole("button",{name:"Finish",exact:true}).click();
  await dialog.getByRole("button",{name:"Finish & save"}).click();
  await expect(main.getByText("35 s",{exact:true})).toBeVisible();
});

test("a weekly choice is saved only on confirmation and can be reset", async ({ page }) => {
  await signIn(page, SARA);
  await page.goto("/app/schedule");
  const friday = page.getByRole("button", { name: /^Fri/ });
  await expect(friday).toContainText("Full Body A");
  for (const width of [320,360,375,390,393,414,430,768,1024,1280,1440,1920]) {
    await page.setViewportSize({ width, height: width === 1024 ? 768 : 844 });
    await friday.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.keyboard.press("Escape");
  }
  const rest = async () => {
    await friday.click();
    await page.getByRole("dialog").getByRole("button",{name:/Rest day/}).click();
    await expect(friday).toContainText("Rest day");
  };
  await rest();
  await page.reload();
  await expect(friday).toContainText("Full Body A");
  await rest();
  await page.getByRole("button",{name:"Save Schedule"}).click();
  await expect(page.getByRole("heading",{name:"Rest day"})).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("heading",{name:"Rest day"})).toBeVisible();
  await page.goto("/app/schedule");
  await page.getByRole("button",{name:"Restore gym schedule"}).click();
  await expect(page.getByRole("region",{name:"Full Body A"})).toBeVisible();
});

test("customizing a day keeps the plan intact and starts only the selected exercises", async ({page}) => {
  await signIn(page,SARA);
  await page.goto("/app/workout");
  await page.getByRole("link",{name:"See exercises"}).click();
  await page.waitForURL("**/workout/day/*");
  const day = page.url();
  const button = (name:string) => page.getByRole("button",{name,exact:true});
  await button("Customize").click();
  await button("Remove Goblet Squat").click();
  await button("Add exercise").click();
  await button("Back to review").click();
  await expect(button("Remove Goblet Squat")).toHaveCount(0);
  await button("Move Lat Pulldown up or down").press("ArrowUp");
  await button("Start workout").click();
  await expect(page.getByRole("button",{expanded:true,name:/Lat Pulldown/})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading",{name:"Full Body A"})).toBeVisible();
  await expect(page.getByText("Goblet Squat")).toHaveCount(0);
  await page.goto(day);
  await expect(page.getByRole("link",{name:/Goblet Squat/})).toBeVisible();
});
