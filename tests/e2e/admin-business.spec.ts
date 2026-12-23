import { expect, test } from "@playwright/test";

// Never put a handoff screen in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

for (const owner of [true, false]) {
  test(`${owner ? "Owner" : "Desk"} catalogue and expense permissions`, async ({ page, isMobile }, info) => {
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
      await page.screenshot({ path: info.outputPath(label + ".png"), scale: "css", fullPage: true });
    }
    if (!owner) {
      for (const route of ["expenses", "plans", "settings"]) {
        await page.goto("/admin/" + route);
        await expect(page.getByRole("heading", { name: /access to this page/ })).toBeVisible();
      }
      return;
    }
    await page.goto("/admin/settings");
    await button("Opening hours").click();
    const monday = page.getByRole("group", { name: "Monday" });
    await monday.getByLabel(/^Closes/).fill("05:00");
    await button("Save changes").click();
    await expect(page.getByText("Closing time must be after opening time.")).toBeVisible();
    await monday.getByLabel(/^Closes/).fill("21:30");
    await button("Save changes").click();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await capture("hours");
    await page.reload();
    await button("Opening hours").click();
    await expect(monday.getByLabel(/^Closes/)).toHaveValue("21:30");
    await button("Add date").click();
    await dialog.getByLabel("Note").fill("Private event");
    await button("Save date").click();
    await expect(page.getByText("Private event").filter({ visible: true })).toBeVisible();
    await page.goto("/admin/expenses");
    await button("Add expense").click();
    await dialog.getByLabel(/^Amount/).fill("1234");
    await dialog.getByLabel("Paid for").fill("Desk vendor");
    await capture("add-expense");
    await button("Save expense").click();
    await expect(page.getByText(/Desk vendor/).first()).toBeVisible();
    await page.reload();
    await button("View expense").first().click();
    await button("Edit").click();
    await dialog.getByLabel(/^Amount/).fill("1350");
    await dialog.getByLabel(/^Reason/).fill("Fix amount");
    await button("Save expense").click();
    await expect(dialog).toBeHidden();
    await capture("expenses");
    await button("View expense").first().click();
    await button("Void expense").click();
    await dialog.getByLabel(/^Reason/).fill("Duplicate");
    await button("Confirm void").click();
    await button("History").click();
    await expect(page.getByText(/^Voided/).filter({ visible: true }).first()).toBeVisible();
    await page.goto("/admin/memberships");
    await page.getByRole("link", { name: "Plans catalogue" }).click();
    await button("Create plan").click();
    await page.getByLabel(/^Plan name/).fill("Desk annual");
    await page.getByLabel(/^Price/).fill("4800");
    await button("12 months").click();
    await capture("create-plan");
    await button("Save plan").click();
    const card = page.getByRole("article").filter({ hasText: "Desk annual" });
    await expect(card).toBeVisible();
    await capture("plans");
    await card.getByRole("button", { name: "Discounts" }).click();
    await dialog.getByLabel("New discount label").fill("Student");
    await dialog.getByLabel("Discount value").fill("10");
    await button("Save discounts").click();
    await expect(dialog).toBeHidden();
    await card.getByRole("button", { name: "Deactivate" }).click();
    await button("Confirm deactivate").click();
    await button("Inactive").click();
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Activate", exact: true }).click();
    await button("Confirm activate").click();
    await button("Active").click();
    await expect(card).toBeVisible();
  });
}
