import { expect, test } from "@playwright/test";
import { DATA_KEY, pinDemoClock } from "./demo";

// Never put a handoff screen in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

for (const owner of [true, false]) {
  test(`${owner ? "Owner" : "Desk"} manages leads, attendance and operational reports`, async ({ page, isMobile }, info) => {
    test.setTimeout(180000);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog");
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(owner ? "suraj@musclehub.com" : "desk.demo@example.com");
    await page.getByLabel("Password", { exact: true }).fill(owner ? "suraj@123#2027" : "demo-password");
    await button("Sign in").click();
    await expect(page).toHaveURL(owner ? /\/admin$/ : /\/admin\/scanner$/);
    const sizes = isMobile
      ? [
          [360, 800],
          [390, 844],
          [430, 932],
        ]
      : [
          [768, 1024],
          [1024, 768],
          [1280, 800],
          [1440, 900],
          [1920, 1080],
        ];
    async function capture(label: string) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          label + " at " + width,
        ).toBeTruthy();
      }
      await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
      await page.screenshot({ path: info.outputPath(label + ".png"), fullPage: true, scale: "css" });
    }
    await page.goto("/admin/leads");
    await button("Add lead").click();
    await dialog.getByLabel("Full name").fill("Desk Enquiry");
    await dialog
      .getByLabel(/^Phone/)
      .first()
      .fill("9898989876");
    await dialog.getByLabel("Email").fill("enquiry-demo@example.com");
    await button("Save lead").click();
    await page.getByRole("button", { name: "Open Desk Enquiry", exact: true }).or(page.getByRole("heading", { name: "Desk Enquiry", exact: true })).first().waitFor();
    if (await button("Open Desk Enquiry").count()) await button("Open Desk Enquiry").click();
    await expect(page.getByRole("heading", { name: "Desk Enquiry" })).toBeVisible();
    await button("Contacted").click();
    await expect(page.getByText("Moved to Contacted.")).toBeVisible();
    await button("Log follow-up").click();
    await dialog.getByLabel(/^Note/).fill("Called at reception");
    await dialog.locator("button:not([type=button])").click();
    await expect(page.getByText(/Called at reception/)).toBeVisible();
    await capture("lead");
    await page.getByRole("link", { name: "Convert to member" }).click();
    await expect(page.getByLabel(/^Full name/)).toHaveValue("Desk Enquiry");
    await button("Generate").click();
    await button("Create account").click();
    await dialog.getByRole("checkbox").check();
    await button("Done").click();
    await expect(page.getByRole("heading", { name: "Desk Enquiry" })).toBeVisible();

    await page.goto("/admin/scanner");
    await button("Staff shift").click();
    await page.getByLabel("Demo pass").selectOption({ index: 1 });
    await button("Simulate scan").click();
    await expect(page.getByText("Confirm identity")).toBeVisible();
    await button("Not a match").click();
    await expect(page.getByText(/No visit recorded/)).toBeVisible();
    await button("Member").click();
    const search = page.getByLabel("Manual check-in");
    await search.fill("Desk Enquiry");
    await page.getByRole("button", { name: /Desk Enquiry/ }).click();
    await button("Not a match").click();
    await expect(page.getByText(/No visit recorded/)).toBeVisible();
    await search.fill("Desk Enquiry");
    await page.getByRole("button", { name: /Desk Enquiry/ }).click();
    await button("Confirm and check in").click();
    await expect(dialog.getByRole("heading", { name: /no membership|outside hours|gym closed/i })).toBeVisible();
    await capture("manual");
    await button("Done").click();
    await page.goto("/admin/attendance");
    await page.locator("main").getByRole("button", { name: /history/i }).or(page.locator("main").getByRole("link", { name: /history/i })).first().click();
    await expect(page.getByLabel("Search attendance")).toBeVisible();
    await capture("attendance");
    await page.goto("/admin/memberships");
    await button("Sell membership").click();
    await page.getByLabel("Search memberships").fill("Desk Enquiry");
    await expect(page.getByText("Desk Enquiry")).toBeVisible();
    await capture("memberships");
    await page.goto("/admin/payments");
    await expect(page.getByRole("heading", { name: "Payments", exact: true }).last()).toBeVisible();
    if (!owner) await expect(page.getByLabel("Search payments")).toBeVisible();
    await expect(button("History")).toHaveCount(owner ? 1 : 0);
    await capture("payments");
    if (owner) {
      await button("History").click();
      await expect(page.getByLabel("Search payments")).toBeVisible();
      await page.goto("/admin/payments");
      await page.getByRole("button", { name: /^To reconcile/ }).click();
      await expect(page.getByRole("heading", { name: "To reconcile" })).toBeVisible();
      await capture("reconcile");
      await page.goto("/admin/payments");
      await button("Record payment").click();
    }
    await page.getByLabel("Search payments").fill("Desk Enquiry");
    await page.getByText("View payments").click();
    await expect(page.getByRole("heading", { name: "Desk Enquiry" })).toBeVisible();
    await button("Attendance").click();
    await expect(page.getByText("No visits recorded for this month.")).toBeVisible();
    await capture("member-attendance");
    await page.goto("/admin/reports");
    await expect(button("Attendance")).toBeVisible();
    await expect(button("Business overview")).toHaveCount(owner ? 1 : 0);
    if (owner) {
      await button("Export").click();
      const download = page.waitForEvent("download");
      await button("Download CSV").click();
      expect((await download).suggestedFilename()).toContain("Business-overview");
    } else await expect(button("Export")).toHaveCount(0);
    await button("Attendance").click();
    await button("7D").click();
    await expect(page.getByText("Unique visitors").first()).toBeVisible();
    await capture("report");
    await page.goto("/admin");
    await expect(page.getByText("Today’s unique visitors")).toBeVisible();
    await expect(page.getByText("Net collections, last 12 months")).toHaveCount(owner ? 1 : 0);
    await capture("overview");
  });
}

test("The desk checks a person against their registered photo, or asks for photo ID", async ({ page, context }) => {
  await pinDemoClock(context);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("desk.demo@example.com");
  await page.getByLabel("Password", { exact: true }).fill("demo-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("Demo pass")).toBeVisible();
  // The first pass gets a photo, as if the member had uploaded one; the second has none.
  const [withPhoto, without] = await page.getByLabel("Demo pass").locator("option").evaluateAll((all) => all.slice(1, 3).map((o) => (o as HTMLOptionElement).value));
  await page.evaluate(([key, id]) => {
    const envelope = JSON.parse(localStorage.getItem(key!)!);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    envelope.data.members.find((m: { id: string }) => m.id === id).photoPath = canvas.toDataURL("image/jpeg");
    localStorage.setItem(key!, JSON.stringify(envelope));
  }, [DATA_KEY, withPhoto]);
  await page.reload();
  for (const [id, text, photos] of [[withPhoto, "Compare the person with the registered photo", 1], [without, "No registered photo: ask for photo ID", 0]] as const) {
    await page.getByLabel("Demo pass").selectOption(id!);
    await page.getByRole("button", { name: "Simulate scan" }).click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.locator('main img[src^="data:image/jpeg"].size-18')).toHaveCount(photos);
    await page.getByRole("button", { name: "Not a match" }).click();
    await expect(page.getByText("No visit recorded")).toBeVisible();
  }
});
