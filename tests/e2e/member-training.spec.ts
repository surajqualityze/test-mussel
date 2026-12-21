import { test, expect } from "@playwright/test";
import { pinDemoClock } from "./demo";

test("request, withdraw and inspect personal training sessions and packages", async ({page,context}) => {
  test.slow();
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
  const main = page.getByRole("main");
  const click = (name:string) => main.getByRole("button",{name,exact:true}).click();
  const link = (name:string) => main.getByRole("link",{name,exact:true}).click();
  await page.goto("/app/training");
  await link("Book a session");
  await main.getByRole("button",{name:/8:00 am.*Open/}).click();
  await main.getByRole("link",{name:/Review ·/}).click();
  await click("Request session");
  await link("View booking");
  await expect(main.getByText(/Pending · waiting/)).toBeVisible();
  await click("Cancel request");
  await main.getByLabel("Reason").fill("Change of plans");
  await click("Confirm cancellation");
  await expect(main.getByText("Withdrawn")).toBeVisible();
  await page.reload();
  await expect(main.getByText("Withdrawn")).toBeVisible();
  await link("My trainer");
  await click("What Kavya can see");
  await main.getByRole("switch",{name:"Workout logs"}).uncheck();
  await click("Done");
  await expect(main.getByRole("dialog")).toBeHidden();
  await page.reload();
  await click("What Kavya can see");
  await expect(main.getByRole("switch",{name:"Workout logs"})).not.toBeChecked();
  await click("Done");
  await expect(main.getByRole("dialog")).toBeHidden();
  await page.goto("/app/training");
  await link("Compare ›");
  await click("Buddy");
  await main.getByRole("link",{name:/21,600/}).click();
  await click("Request package");
  await click("Send request");
  await expect(main.getByText("Waiting for payment")).toBeVisible();
  await click("Cancel request");
  await expect(main.getByRole("heading",{name:"Personal training",exact:true})).toBeVisible();
  for (const view of ["home","trainer","trainers","profile","packages","package","slots","history","recommendation"]) {
    await page.goto("/app/training?view="+view);
    await expect(main.getByRole("heading",{level:1})).toBeVisible();
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
  }
  await click("Use it on Mondays");
  await expect(main.getByText("Added to Mondays")).toBeVisible();
  await link("View workouts");
  await expect(main.getByRole("link",{name:/Mon Full Body B/})).toBeVisible();
  await click("Change Plan");
  await page.getByRole("dialog").getByRole("button",{name:/^Full Body B/}).click();
  await expect(main.getByRole("heading",{name:"Full Body B",level:3})).toBeVisible();
  await page.reload();
  await click("Change Plan");
  await page.getByRole("dialog").getByRole("button",{name:/Beginner full body/}).click();
  await expect(main.getByRole("heading",{name:"Beginner full body",level:3})).toBeVisible();
});
