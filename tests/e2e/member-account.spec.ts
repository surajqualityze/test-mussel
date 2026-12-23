import { test, expect } from "@playwright/test";
import { DATA_KEY, collectErrors, pinDemoClock } from "./demo";

test.beforeEach(async ({ page,context }) => {
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("profile edits, next week's target and notification reads persist",async ({page}) => {
  const errors = collectErrors(page);
  const main = page.locator("main");
  await page.goto("/app/profile");
  await main.getByRole("link",{name:"Edit Address"}).click();
  await expect(main.getByRole("textbox",{name:"Email"})).toHaveCount(0);
  await main.getByLabel("Address",{exact:true}).fill("Test address");
  await main.getByRole("button",{name:"Save changes"}).click();
  await expect(main.getByText("Profile updated")).toBeVisible();
  await page.reload();
  await expect(main.getByText("Test address")).toBeVisible();
  await main.getByRole("button",{name:"Increase weekly goal"}).click();
  await expect(main.getByText("4 workouts a week")).toBeVisible();
  await page.reload();
  await expect(main.getByText("4 workouts a week")).toBeVisible();
  const download = page.waitForEvent("download");
  await main.getByRole("button",{name:/Download my data/}).click();
  const exportFile = await download;
  expect(exportFile.suggestedFilename()).toBe("musclehub-member.json");
  await main.getByRole("link",{name:"Notifications"}).click();
  await main.getByRole("button",{name:"Mark all read"}).click();
  await expect(main.getByText("Mark all read")).toHaveCount(0);
  await page.reload();
  await expect(main.getByText("Earlier")).toBeVisible();
  await expect(main.getByText("Unread")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("settings, support and deletion are scoped to this demo account", async ({page}) => {
  const main = page.locator("main");
  await page.goto("/app/settings");
  const toggle = main.getByRole("switch",{name:"Achievements"});
  await toggle.click();
  await expect(toggle).toBeChecked();
  await page.reload();
  await expect(toggle).toBeChecked();
  await main.getByRole("link",{name:/Change password/}).click();
  await main.getByLabel("Current password").fill("sara@123");
  await main.getByLabel("New password",{exact:true}).fill("Example-Only-123");
  await main.getByLabel("Confirm new password").fill("Example-Only-123");
  await main.getByRole("button",{name:"Update password"}).click();
  await expect(main.getByRole("heading",{name:"Password checked"})).toBeVisible(); // a published demo password never changes (C-53 D2)
  await main.getByText("Back to settings").click();
  await main.getByRole("link",{name:/Request account deletion/}).click();
  await main.getByRole("button",{name:"Request deletion"}).click();
  await expect(main.getByRole("heading",{name:"Deletion requested"})).toBeVisible();
  await page.goto("/app/help");
  await main.getByRole("link",{name:/Report a problem/}).click();
  await main.getByRole("textbox").fill("Demo issue");
  await main.getByRole("button",{name:"Send report"}).click();
  await main.getByText("Done",{exact:true}).click();
  await main.getByRole("link",{name:/Send feedback/}).click();
  await main.getByRole("textbox").fill("Demo idea");
  await main.getByText("4",{exact:true}).click();
  await main.getByRole("button",{name:"Send feedback"}).click();
  await expect(main.getByText("Thanks for the feedback")).toBeVisible();
  const data = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data,DATA_KEY);
  expect(data.users.find((u:{email:string})=>u.email==="sara@musclehub.com").feedback).toHaveLength(2);
  expect(JSON.stringify(data)).not.toContain("Example-Only-123");
  await page.goto("/app/settings");
  await main.getByRole("button",{name:"Sign out"}).click();
  await page.getByRole("dialog").getByText("Cancel").click();
  await expect(toggle).toBeVisible();
});

test("member account pages fit small and large viewports", async ({ page }) => {
  test.slow();
  for (const path of ["profile","profile/edit","notifications","settings","settings/delete","settings/password","help","help/report","help/feedback","help/contact","help/legal","help/safety","help/guides","help/faqs"]) {
    await page.goto("/app/"+path);
    await expect(page.locator("main h1")).toBeVisible();
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),path+" "+width).toBe(width);
    }
  }
});
