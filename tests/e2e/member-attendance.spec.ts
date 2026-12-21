import { test, expect } from "@playwright/test";
import { pinDemoClock, DATA_KEY, CLOCK_KEY } from "./demo";

test("simulate a single member visit, confirm checkout and find the saved session", async ({page,context}) => {
  test.slow();
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.getByRole("link",{name:"Check-in QR"}).click();
  const main = page.getByRole("main");
  const click = (name:string) => main.getByRole("button",{name,exact:true}).click();
  const checkWidths = async () => {
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize({width:360,height:800});
  };
  await expect(main.getByRole("heading",{name:"Check-in pass"})).toBeVisible();
  await checkWidths();
  await click("Simulate new phone");
  const verification = main.getByRole("heading",{name:"Verify this phone at reception"});
  await expect(verification).toBeVisible();
  await page.reload();
  await expect(verification).toBeVisible();
  await expect(main.getByRole("button",{name:"Simulate check-in"})).toHaveCount(0);
  await checkWidths();
  await click("I’m at reception");
  await click("Simulate check-in");
  await expect(main.getByRole("heading",{name:/You’re in/})).toBeVisible();
  await click("Done");
  await click("Check out");
  await click("Stay checked in");
  await click("Check out");
  await click("Show check-out pass");
  await click("Simulate check-out");
  await expect(main.getByRole("heading",{name:"Checked out"})).toBeVisible();
  await main.getByRole("link",{name:"Done"}).click();
  await expect(main.getByRole("heading",{name:"Sessions"})).toBeVisible();
  await expect(main.getByText(/Today · Fri, 4 Dec/).filter({visible:true})).toBeVisible();
  await checkWidths();
  await click("Previous month");
  await expect(main.getByText("November 2026",{exact:true}).first()).toBeVisible();
  await click("Next month");
  const data = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data,DATA_KEY);
  const member = data.members.find((m:{memberCode:string}) => m.memberCode==="MH-00001");
  const today = (item:{gymDate:string;memberId:string}) => item.gymDate==="2026-12-04" && item.memberId===member.id;
  expect(data.sessions.filter(today)).toMatchObject([{status:"completed"}]);
  expect(data.dailyCredits.filter(today)).toHaveLength(1);

  await page.goto("/app/qr");
  await click("Simulate check-in");
  await expect(main.getByText(/Recent scan ignored/)).toBeVisible();
  // C-05 prevents duplicate scans. Return later on the same gym day.
  await page.evaluate(key => localStorage.setItem(key, JSON.stringify({ fixedNow: "2026-12-04T07:00:00.000Z" })), CLOCK_KEY);
  await page.reload();
  await click("Simulate check-in");
  await expect(main.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
  const again = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data, DATA_KEY);
  expect(again.sessions.filter(today)).toHaveLength(2);
  expect(again.dailyCredits.filter(today)).toHaveLength(1);
});
