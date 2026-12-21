import { test, expect } from "@playwright/test";
import { pinDemoClock, DATA_KEY } from "./demo";

test("unlock milestones only from credited open days and export a private card", async ({page,context}) => {
  test.slow();
  await pinDemoClock(context);
  await page.goto("/login");
  await page.getByLabel("Email").fill("sara@musclehub.com");
  await page.getByLabel("Password",{exact:true}).fill("sara@123");
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/app$/);
  const main = page.getByRole("main");
  const click = (name:string) => main.getByRole("button",{name,exact:true}).click();
  await page.goto("/app/streaks");
  await expect(main.getByRole("button",{name:/White Belt/})).toBeDisabled();
  await page.evaluate(key=>{
    const record = JSON.parse(localStorage.getItem(key)!);
    const d = record.data;
    const memberId = d.members.find((m:{memberCode:string})=>m.memberCode==="MH-00001").id;
    const template=d.sessions.find((s:{memberId:string;status:string})=>s.memberId===memberId && s.status==="completed");
    for(let n=1;n<=36;n++) {
      const date=new Date("2026-12-04");
      date.setUTCDate(date.getUTCDate()-n);
      const gymDate = date.toISOString().slice(0,10);
      if(!date.getUTCDay() || d.dailyCredits.some((c:{memberId:string;gymDate:string})=>c.memberId===memberId && c.gymDate===gymDate))continue;
      const id=crypto.randomUUID();
      const checkInAt=gymDate+"T05:00:00.000Z";
      d.sessions.push({...template,id,gymDate,checkInAt,checkOutAt:gymDate+"T06:00:00.000Z",durationSeconds:3600});
      d.dailyCredits.push({gymId:template.gymId,memberId,gymDate,firstSessionId:id,firstCheckInAt:checkInAt});
    }
    localStorage.setItem(key,JSON.stringify(record));
  },DATA_KEY);
  await page.goto("/app");
  const notice = page.getByRole("dialog",{name:"Milestone unlocked"});
  await expect(notice).toContainText("White Belt");
  await notice.getByRole("button",{name:"Share milestone"}).click();
  await expect(main.getByRole("heading",{name:"Share preview"})).toBeVisible();
  await page.goto("/app");
  await expect(main.getByText("Today’s Suggested Workout")).toBeVisible();
  await expect(notice).toHaveCount(0);
  await page.goto("/app/streaks");
  const belt=main.getByRole("button",{name:/White Belt/});
  await expect(belt).toBeEnabled();
    for (const [width,height] of [[320,640],[360,800],[375,812],[390,844],[393,852],[414,896],[430,932],[768,1024],[1024,768],[1280,800],[1440,900],[1920,1080]] as const) {
      await page.setViewportSize({width,height});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    }
  await belt.click();
  await click("Share milestone");
  await click("Gold");
  await expect(main.getByText("Sara",{exact:true})).toBeVisible();
  await expect(main.getByText(/MH-00001/)).toHaveCount(0);
  const download = page.waitForEvent("download");
  await click("Save image");
  expect((await download).suggestedFilename()).toBe("White Belt.png");
});
