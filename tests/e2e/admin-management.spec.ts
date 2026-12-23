import { expect, test } from "@playwright/test";

// Never put a handoff screen in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

for (const owner of [true, false]) {
  test(`${owner ? "Owner" : "Desk"} staff, notifications, audit and workout access`, async ({ page, isMobile }, info) => {
    test.setTimeout(180000);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog");
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(owner ? "suraj@musclehub.com" : "desk.demo@example.com");
    await page.getByLabel("Password", { exact: true }).fill(owner ? "suraj@123#2027" : "demo-password");
    await button("Sign in").click();
    await expect(page).toHaveURL(owner ? /\/admin$/ : /\/admin\/scanner$/);
    if (!owner) {
      for (const route of ["staff", "audit", "notifications", "exercises", "templates"]) {
        await page.goto("/admin/" + route);
        await expect(page.getByRole("heading", { name: /access to this page/ })).toBeVisible();
      }
      return;
    }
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
    async function capture(name: string) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " at " + width).toBeTruthy();
      }
      await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
      await page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
    }
    await page.goto("/admin/staff");
    await button("Add staff").click();
    await dialog.getByLabel(/^Full name/).fill("Desk Test");
    await dialog.getByLabel(/^Email/).fill("desk.invite@example.com");
    await button("Send invite").click();
    await expect(page.getByText("Desk Test", { exact: true })).toBeVisible();
    await capture("staff");
    await button("Roles & permissions").click();
    await expect(page.getByText("See all payments and totals", { exact: true }).first()).toBeVisible();
    await page.goto("/admin/audit");
    await page.getByLabel("Search audit history").fill("payment");
    await expect(page.getByText(/Showing 1–/)).toBeVisible();
    await capture("audit");
    await page.goto("/admin/notifications");
    await expect(button("Unread")).toBeVisible();
    if (await button("Mark all as read").count()) await button("Mark all as read").click();
    await button("Unread").click();
    await expect(page.getByText("All caught up")).toBeVisible();
    await capture("notices");
    await page.goto("/admin/exercises");
    await button("Add exercise").click();
    await dialog.getByLabel(/^Exercise name/).fill("Demo exercise");
    await dialog.getByLabel(/^Primary muscle/).fill("Chest");
    await dialog.getByLabel("barbell", { exact: true }).check();
    await dialog.getByLabel(/Instructions/).fill("Test instruction");
    await button("Save exercise").click();
    await page
      .getByRole("button", { name: /Demo exercise/ })
      .first()
      .click();
    await expect(dialog.getByText("Test instruction")).toBeVisible();
    await capture("exercise");
    await page.goto("/admin/templates");
    await button("Create plan").click();
    await page.getByLabel(/^Plan name/).fill("Sample routine");
    await expect(button("Save plan")).toBeDisabled();
    await button("Add exercise").click();
    await page.getByLabel(/^Exercise 1/).selectOption({ label: "Demo exercise" });
    await capture("builder");
    await button("Save plan").click();
    await expect(page.getByRole("heading", { name: "Sample routine" })).toBeVisible();
    await expect(page.getByText(/^Demo exercise/)).toBeVisible();
  });
}
