import { expect, test } from "@playwright/test";

// Never put an invite link or a password in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

test("a trainer joins by link, picks a username once and waits for the owner", async ({ page }) => {
  test.setTimeout(120000);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const links = () =>
    page.evaluate(() =>
      Object.values(localStorage)
        .flatMap((v) => v.match(/"token":"[^"]+"/g) ?? [])
        .map((m) => "/admin/trainer-invite?token=" + JSON.parse("{" + m + "}").token),
    );
  async function owner() {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill("suraj@musclehub.com");
    await page.getByLabel("Password", { exact: true }).fill("suraj@123#2027");
    await button("Sign in").click();
    await expect(page).toHaveURL(/\/admin$/);
  }
  await owner();
  const before = await links();
  await page.goto("/admin/trainers");
  await button("Add trainer").click();
  await dialog.getByLabel(/^Full name/).fill("Meera Coach");
  await dialog.getByLabel(/^Email/).fill("wrong@example.com");
  await dialog.getByLabel(/^Username/).fill("meera.coach");
  await dialog.getByRole("switch").click();
  await button("Send invite").click();
  await expect(page.getByText(/link works for 24 hours/)).toBeVisible();
  const [first] = (await links()).filter((l) => !before.includes(l));

  // Correcting the address replaces the link.
  await page.getByRole("row", { name: /Meera Coach/ }).click();
  await button("Edit trainer").click();
  await dialog.getByLabel(/^Email/).fill("meera@example.com");
  await button("Save changes").click();
  await expect(page.getByText(/old link stopped working/)).toBeVisible();
  const [second] = (await links()).filter((l) => l !== first && !before.includes(l));
  await page.goto(first!);
  await expect(page.getByRole("heading", { name: "A newer invitation was sent" })).toBeVisible();
  await page.goto(second!);
  await expect(page).toHaveURL(/trainer-invite$/);
  await expect(page.getByText("meera@example.com")).toBeVisible();
  await page.getByLabel(/^Password/).fill("DemoTrainer789");
  await page.getByLabel(/^Confirm password/).fill("DemoTrainer789");
  await button("Set password").click();

  // Leaving half-way resumes at the username step.
  await expect(page.getByRole("heading", { name: "Choose your username" })).toBeVisible();
  await page.goto("/trainer");
  await page.getByRole("link", { name: "Continue set-up" }).click();
  await expect(page.getByLabel(/^Username/)).toHaveValue("meera.coach");
  await page.getByLabel(/^Username/).fill("meera.fit");
  await button("Confirm and send for approval").click();
  await expect(page.getByRole("heading", { name: "Account pending approval" })).toBeVisible();
  await button("Sign out").click();
  await page.goto(second!);
  await expect(page.getByRole("heading", { name: "This link was already used" })).toBeVisible();

  await owner();
  await page.goto("/admin/trainers");
  await page.getByRole("row", { name: /@meera\.fit/ }).click();
  await button("Approve").click();
  await dialog.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText(/Trainer approved/)).toBeVisible();
  await expect(button("Suspend")).toBeVisible();
});
