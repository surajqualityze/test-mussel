import { expect, test } from "@playwright/test";

// Never put a handoff screen in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

for (const owner of [true, false]) {
  test(`${owner ? "Owner" : "Desk"} registers, edits, resets and assigns membership`, async ({ page, isMobile }, info) => {
    test.setTimeout(120000);
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog");
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(owner ? "suraj@musclehub.com" : "desk.demo@example.com");
    await page.getByLabel("Password", { exact: true }).fill(owner ? "suraj@123#2027" : "demo-password");
    await button("Sign in").click();
    await expect(page).toHaveURL(owner ? /\/admin$/ : /\/admin\/scanner$/);
    await page.goto("/admin/members");
    await page.getByRole("link", { name: "Add member" }).click();
    await page.screenshot({ path: info.outputPath("register.png"), fullPage: true, scale: "css" });
    await button("Create account").click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByLabel(/^Full name/).fill("Aarav Test");
    await page.getByLabel(/^Email/).fill("aarav.admin.test@example.com");
    await button("Generate").click();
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
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.setViewportSize(isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await button("Create account").click();
    await expect(button("Done")).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("checkbox").check();
    await button("Done").click();
    await expect(page.getByRole("heading", { name: "Aarav Test" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("profile.png"), fullPage: true, scale: "css" });
    await button("Edit member").click();
    await dialog.getByLabel(/^Full name/).fill("Aarav Revised");
    await button("Save changes").click();
    await expect(page.getByRole("heading", { name: "Aarav Revised" })).toBeVisible();
    await button("Security").click();
    await expect(page.getByText("Awaiting first sign-in")).toBeVisible();
    await expect(button("Deactivate account")).toHaveCount(owner ? 1 : 0);
    if (owner) {
      for (const name of ["Deactivate account", "Reactivate account"]) {
        await button(name).click();
        await dialog.getByLabel(/^Reason/).fill("Desk test");
        await dialog.getByRole("button", { name }).click();
        await expect(dialog).toBeHidden();
      }
    }
    await button(owner ? "Issue new credentials" : "Reset password").click();
    await button("Generate").click();
    await button(owner ? "Issue and show credentials" : "Reset and show credentials").click();
    await dialog.getByRole("checkbox").check();
    await button("Done").click();
    await expect(dialog).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("security.png"), fullPage: true, scale: "css" });
    await button("Assign membership").click();
    await page.locator("button[aria-pressed=false]:enabled").filter({ hasText: "₹" }).first().click();
    await expect(page.getByText(/Total due/)).toBeVisible();
    await button("Assign membership").click();
    await button("Done").click();
    await expect(page.getByText("Membership assigned.")).toBeVisible();
    await expect(button("Change plan")).toHaveCount(owner ? 1 : 0);
    await page.screenshot({ path: info.outputPath("membership.png"), fullPage: true, scale: "css" });
    await button("Payments").click();
    await button("Record payment").click();
    await page.screenshot({ path: info.outputPath("record.png"), fullPage: true, scale: "css" });
    await dialog.getByRole("button", { name: "Record payment" }).click();
    await expect(dialog.getByRole("heading", { name: "Receipt" })).toBeVisible();
    await page.screenshot({ path: info.outputPath("receipt.png"), fullPage: true, scale: "css" });
    await page.keyboard.press("Escape");
    await button("Membership").click();
    if (owner) {
      await button("Extend").click();
      await dialog.getByLabel(/^Days to add/).fill("7");
      await dialog.getByLabel(/^Reason/).fill("Extra days for maintenance");
      await dialog.getByRole("button", { name: "Extend", exact: true }).click();
      await expect(dialog).toBeHidden();
    }
    await button("Renew").first().click();
    await dialog.getByRole("button", { name: "Renew", exact: true }).click();
    await expect(page.getByText("Membership renewed.")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("renewed.png"), fullPage: true, scale: "css" });
    if (owner) {
      await expect(button("Cancel membership")).toHaveCount(2);
      await button("Cancel membership").first().click();
      await dialog.getByLabel(/^Reason/).fill("Owner review");
      const label = await dialog.getByText(/^Type .* to confirm/).innerText();
      await dialog.getByLabel(/^Type /).fill("invalid");
      await dialog.getByRole("button", { name: "Cancel membership", exact: true }).click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await dialog.getByLabel(/^Type /).fill(label.split(" ")[1]);
      await dialog.getByRole("button", { name: "Cancel membership", exact: true }).click();
      await expect(dialog).toBeHidden();
    }
    await page.getByRole("link", { name: "Check in", exact: true }).click();
    await expect(page.getByLabel("Manual check-in", { exact: true })).toHaveValue(/.+/);
  });
}

test("a member with their own password changes it and the old one stops working", async ({ page }) => {
  test.slow();
  const main = page.locator("main");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const [temporary, first, second] = ["Start-Here-948", "Example-Own-101", "Example-Own-202"];
  async function signOut() {
    await page.goto("/app/settings");
    await main.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);
  }
  async function signIn(path: string, email: string, password: string) {
    await page.goto(path);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await button("Sign in").click();
  }
  await signIn("/admin/login", "desk.demo@example.com", "demo-password");
  await expect(page).toHaveURL(/\/admin\/scanner$/);
  await page.goto("/admin/members/add");
  await page.getByLabel(/^Full name/).fill("Asha Test");
  await page.getByLabel(/^Email/).fill("asha.test@example.com");
  await page.getByLabel(/^Temporary password/).fill(temporary);
  await button("Create account").click();
  await expect(page.getByRole("dialog")).toContainText(temporary);
  await page.getByRole("dialog").getByRole("checkbox").check();
  await button("Done").click();
  await page.getByRole("button", { name: /^Account: / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);

  const member = "asha.test@example.com";
  await signIn("/login", member, temporary);
  await button("Continue").click();
  await page.getByLabel("New password", { exact: true }).fill(first);
  await page.getByLabel("Confirm new password", { exact: true }).fill(first);
  for (const consent of await page.getByRole("checkbox").all()) await consent.check();
  await button("Save password").click();
  await button("I’ll do this later").click();
  await expect(page.getByRole("button", { name: /Complete your profile ·/ })).toBeVisible();

  await page.goto("/app/settings/password");
  await expect(main.getByText(/Your new password works/)).toBeVisible();
  await main.getByLabel("Current password").fill("Not-The-One-1");
  await main.getByLabel("New password", { exact: true }).fill(second);
  await main.getByLabel("Confirm new password").fill(second);
  await button("Update password").click();
  await expect(main.getByRole("alert")).toHaveText("Check your current password.");
  await main.getByLabel("Current password").fill(first);
  await button("Update password").click();
  await expect(main.getByRole("heading", { name: "Password updated" })).toBeVisible();

  await signOut();
  await signIn("/login", member, first);
  await expect(page.getByText(/That email and password/)).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(second);
  await button("Sign in").click();
  await expect(page).toHaveURL(/\/app$/);
});
