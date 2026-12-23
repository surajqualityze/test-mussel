import { expect, test, type Page } from "@playwright/test";
import { pinDemoClock } from "./demo";

// Never put an invite link or a password in a browser trace.
test.use({ trace: "off", screenshot: "off", video: "off" });

const PASSWORD = "DemoTrainer789";
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name });
const links = (page: Page) =>
  page.evaluate(() =>
    Object.values(localStorage)
      .flatMap((v) => v.match(/"token":"[^"]+"/g) ?? [])
      .map((m) => "/trainer/invite?token=" + JSON.parse("{" + m + "}").token),
  );
/** One browser holds one session, so the last person signs out first. */
const signOut = (page: Page) => page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.includes("session")) localStorage.removeItem(k); });
async function owner(page: Page) {
  if (page.url() !== "about:blank") await signOut(page);
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill("suraj@musclehub.com");
  await page.getByLabel("Password", { exact: true }).fill("suraj@123#2027");
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/trainers");
}
async function trainer(page: Page, username: string) {
  await signOut(page);
  await page.goto("/trainer/login");
  await page.getByLabel("Username or email").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await button(page, "Sign in").click();
}
/** Addresses typed straight into the browser: the page behind each must stay shut. */
async function closed(page: Page, title: string) {
  for (const path of ["", "/clients", "/clients/sara", "/packages", "/schedule", "/bookings", "/workouts", "/qr"]) {
    await page.goto("/trainer" + path);
    await expect(heading(page, title), path).toBeVisible({ timeout: 60_000 }); // slow only under parallel load
    await expect(page.getByRole("navigation"), path).toHaveCount(0);
  }
}

test("a trainer joins by link, waits for approval, sees only their clients and loses access when suspended", async ({ page }) => {
  test.setTimeout(240_000);
  const dialog = page.getByRole("dialog");
  const task = async (name: string, reason?: string) => {
    await button(page, name).first().click();
    if (reason) await dialog.getByLabel(/^Reason/).fill(reason);
    await dialog.getByRole("button", { name, exact: true }).click();
  };
  await owner(page);
  const before = await links(page);
  await button(page, "Add trainer").click();
  await dialog.getByLabel(/^Full name/).fill("Meera Coach");
  await dialog.getByLabel(/^Email/).fill("wrong@example.com");
  await dialog.getByLabel(/^Username/).fill("meera.coach");
  await dialog.getByRole("switch").click();
  await button(page, "Send invite").click();
  await expect(page.getByText(/link works for 24 hours/)).toBeVisible();
  const [first] = (await links(page)).filter((l) => !before.includes(l));

  // Correcting the address replaces the link.
  await page.getByRole("row", { name: /Meera Coach/ }).click();
  await button(page, "Edit trainer").click();
  await dialog.getByLabel(/^Email/).fill("meera@example.com");
  await button(page, "Save changes").click();
  await expect(page.getByText(/old link stopped working/)).toBeVisible();
  const [second] = (await links(page)).filter((l) => l !== first && !before.includes(l));
  await page.goto(first!);
  await expect(heading(page, "A newer invitation was sent")).toBeVisible();
  await page.goto("/trainer/invite");
  await expect(heading(page, "This link is incomplete or wrong")).toBeVisible();

  // An invitation sent before the move still opens, with its token and without leaving it in the address.
  await page.goto(second!.replace("/trainer/invite", "/admin/trainer-invite"));
  await expect(page).toHaveURL(/\/trainer\/invite$/);
  await expect(page.getByText("meera@example.com")).toBeVisible();
  await page.getByLabel("New password").fill("short");
  await button(page, "Set password").click();
  await expect(page.getByRole("alert").filter({ hasText: "at least 10 characters" })).toBeVisible();
  await page.getByLabel("New password").fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await button(page, "Set password").click();

  // Set-up: nothing else opens, and leaving half-way resumes at the same step.
  await expect(heading(page, "Choose a username")).toBeVisible();
  await closed(page, "Choose a username");
  await expect(page.getByLabel("Username")).toHaveValue("meera.coach");
  await page.getByLabel("Username").fill("bharat.trains");
  await expect(page.getByText("bharat.trains is already taken. Try another.")).toBeVisible();
  await page.getByLabel("Username").fill("meera.lifts");
  await expect(page.getByText("meera.lifts is available")).toBeVisible();
  await button(page, "Continue").click();
  await expect(heading(page, "Complete your profile")).toBeVisible();
  await closed(page, "Complete your profile");
  await button(page, "Send for approval").click();
  await expect(page.getByText("Check the highlighted details and try again.")).toBeVisible();
  await page.getByLabel("About you").fill("I coach beginners towards their first strong lifts.");
  await button(page, "Strength Training").click();
  await button(page, "English").click();
  await page.getByLabel("Coaching experience (you enter this)").selectOption({ index: 1 });
  await button(page, "Send for approval").click();

  // Waiting for the owner: their own profile and nothing else.
  await expect(heading(page, "Pending approval")).toBeVisible();
  await closed(page, "Pending approval");
  await page.goto("/trainer/profile/edit");
  await expect(heading(page, "Edit profile")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(PASSWORD);
  await page.goto(second!);
  await expect(heading(page, "This link was already used")).toBeVisible();

  // Approval opens an empty portal; assigning a member adds that one person.
  await owner(page);
  await page.getByRole("row", { name: /@meera\.lifts/ }).click();
  // The owner reads what the trainer sent before deciding.
  await expect(page.getByText("I coach beginners towards their first strong lifts.")).toBeVisible();
  await expect(page.getByText("None added")).toBeVisible();
  await task("Approve");
  await expect(page.getByText(/Trainer approved/)).toBeVisible();
  await trainer(page, "meera.lifts");
  await expect(heading(page, /Meera/)).toBeVisible();
  await page.goto("/trainer/clients");
  await expect(page.getByText("No clients yet")).toBeVisible();
  for (const path of ["/clients/sara", "/clients/sara/bookings"]) {
    await page.goto("/trainer" + path);
    await expect(page.getByText("This client isn’t yours")).toBeVisible();
  }
  await page.goto("/trainer/packages/clients/PT-0142");
  await expect(page.getByText("Sara", { exact: false })).toHaveCount(0);

  await owner(page);
  await page.getByRole("row", { name: /@meera\.lifts/ }).click();
  await page.getByRole("tab", { name: /Clients/ }).or(button(page, "Clients")).first().click();
  await button(page, "Assign member").click();
  const choice = dialog.getByRole("listitem").getByRole("button").first();
  const name = (await choice.locator("span").filter({ hasText: /^[A-Z][a-z]+ [A-Z][a-z]+$/ }).first().innerText()).trim();
  await choice.click();
  await button(page, "Assign to Meera").click();
  await expect(page.getByText("Member assigned.")).toBeVisible();
  await trainer(page, "meera.lifts");
  await expect(heading(page, /Meera/)).toBeVisible();
  await page.goto("/trainer/clients");
  await expect(page.getByText(name).first()).toBeVisible();
  // Exactly the one member the owner assigned, and nobody from the demo trainer's list (they have @usernames).
  await expect(page.getByRole("status").filter({ hasText: /^1 client$/ })).toBeVisible();
  await expect(page.getByText(/@(?!meera\.lifts)\w+/)).toHaveCount(0);

  await owner(page);
  await page.getByRole("row", { name: /@meera\.lifts/ }).click();
  await task("Suspend", "Leave of absence");
  await expect(page.getByText("Trainer suspended.")).toBeVisible();
  await trainer(page, "meera.lifts");
  await expect(heading(page, "Account suspended")).toBeVisible();
  await closed(page, "Account suspended");
  await expect(page.getByText(name)).toHaveCount(0);
});

test("the owner reads a trainer's hours and time off, and is told what can't be decided here yet", async ({ page, context }) => {
  await pinDemoClock(context);
  await owner(page);
  await page.getByRole("row", { name: /@bharat\.trains/ }).click();
  await expect(page.getByText("(self-reported)")).toBeVisible();
  await page.getByRole("region", { name: "Needs attention" }).getByRole("button", { name: "View" }).first().click();
  await expect(page.getByRole("region", { name: "Weekly PT hours" })).toContainText("Day off");
  const leave = page.getByRole("region", { name: "Time off" });
  await expect(leave).toContainText("Waiting");
  await expect(leave).toContainText("Approving or declining here isn’t available yet");
});
