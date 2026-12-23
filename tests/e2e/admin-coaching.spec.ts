import { expect, test } from "@playwright/test";

// Never put a handoff screen in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

for (const owner of [true, false]) {
  test(`${owner ? "Owner" : "Desk"} PT catalogue, client assignment and payments`, async ({ page, isMobile }, info) => {
    test.setTimeout(120000);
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
      for (const route of ["trainers", "pt-packages"]) {
        await page.goto("/admin/" + route);
        await expect(page.getByRole("heading", { name: /access to this page/ })).toBeVisible();
      }
      await page.goto("/admin/payments/pt");
      await expect(page.getByText("PT packages waiting for payment")).toBeVisible();
      await expect(button("New package")).toHaveCount(0);
      return;
    }
    await page.goto("/admin/trainers");
    await button("View trainer").first().click();
    await button("Clients").click();
    await button("Assign member").click();
    await dialog.locator("button[aria-pressed]").first().click();
    await dialog.getByRole("button", { name: /^Assign to/ }).click();
    await expect(page.getByText("Member assigned.")).toBeVisible();
    await page.getByRole("button", { name: /^Reassign / }).nth(1).click();
    await dialog.getByRole("button", { name: /^End assignment/ }).click();
    await dialog.getByRole("button", { name: "Reassign", exact: true }).click();
    await expect(page.getByText("Client reassigned.")).toBeVisible();
    await capture("clients");
    await button("Overview").click();
    await button("Deactivate").click();
    await dialog.getByLabel(/^Reason/).fill("Owner review");
    await button("Deactivate trainer").click();
    await expect(dialog.getByRole("alert")).toContainText(/Reassign or close/);
    await page.keyboard.press("Escape");
    await page.goto("/admin/pt-packages");
    await button("New package").click();
    await dialog.getByLabel(/^Category/).fill("Boxing");
    await dialog.getByLabel(/^Total price/).fill("14400");
    await dialog.getByRole("checkbox").first().check();
    await capture("offer");
    await button("Save package").click();
    await expect(button("View Boxing · Single 12")).toBeVisible();
    await button("View Boxing · Single 12").click();
    await dialog.getByRole("button", { name: "Deactivate", exact: true }).click();
    await button("Deactivate package").click();
    await expect(page.getByText("Package deactivated.")).toBeVisible();
    await capture("catalogue");
    await page.getByRole("link", { name: "Desk payments" }).click();
    await button("Request package").click();
    for (const name of ["Member", "Package", "Trainer"])
      await dialog.getByRole("combobox", { name, exact: true }).selectOption({ index: 1 });
    await button("Save request").click();
    await button("Record payment").click();
    await capture("pt-payment");
    await dialog.getByRole("button", { name: /Record ₹/ }).click();
    await expect(page.getByText(/Payment recorded · 12 sessions/)).toBeVisible();
    await expect(button("Record payment")).toHaveCount(0);
  });
}
