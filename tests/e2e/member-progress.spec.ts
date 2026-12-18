import { test, expect } from "@playwright/test";
import { pinDemoClock } from "./demo";

test("record and update one measurement per day, then review trends", async ({page,context}) => {
  test.slow();
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
  const main = page.getByRole("main");
  const click = (name:string) => main.getByRole("button",{name,exact:true}).click();
  await page.goto("/app/progress");
  await click("Log measurement");
  await main.getByLabel("Value (kg)").fill("400");
  await click("Save measurement");
  await expect(main.getByRole("alert")).toContainText("350");
  await main.getByLabel("Value (kg)").fill("69");
  await click("Save measurement");
  await expect(main.getByRole("dialog")).toBeHidden();
  await click("Log measurement");
  await main.getByLabel("Value (kg)").fill("68.4");
  await click("Update measurement");
  await expect(main.getByRole("dialog")).toBeHidden();
  await page.reload();
  await expect(main.getByText("68.4",{exact:true})).toBeVisible();
  for (const [name,title] of [["Body","Body metrics"],["Strength","Weekly training volume"],["Consistency","Workouts per week"]]) {
    await click(name);
    await expect(main.getByRole("heading",{name:title})).toBeVisible();
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize({width:360,height:800});
  }
});
