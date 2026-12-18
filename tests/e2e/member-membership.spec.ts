import { test, expect } from "@playwright/test";
import { pinDemoClock, DATA_KEY } from "./demo";

test("pause and transfer requests can be reviewed and cancelled without altering access", async ({page,context}) => {
  test.slow();
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
  const plans = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data.memberships,DATA_KEY);
  const before = await plans();
  const main = page.getByRole("main");
  const click = (name:string) => main.getByRole("button",{name,exact:true}).click();
  for (const section of ["","/benefits","/pause","/transfer"]) {
    await page.goto("/app/membership"+section);
    await expect(main.getByRole("heading",{level:1})).toBeVisible();
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
    await page.setViewportSize({width:360,height:800});
    if (!section) {
      await click("Flip membership card");
      await expect(main.getByText(/Renewal/)).toBeVisible();
      continue;
    }
    if (section === "/benefits") continue;
    const pause = section === "/pause";
    if (pause) await click("Fewer days");
    else await main.getByLabel("Transfer to").fill("MH-00002");
    await click("Review request");
    await click(pause ? "Request pause" : "Send request");
    const heading = main.getByRole("heading",{name:pause ? "Pause requested" : "Transfer requested"});
    await expect(heading).toBeVisible();
    await page.reload();
    await expect(heading).toBeVisible();
    expect(await plans()).toEqual(before);
    await click("Cancel request");
    await expect(main.getByRole("button",{name:"Review request"})).toBeVisible();
  }
});
