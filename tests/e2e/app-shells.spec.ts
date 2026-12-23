import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { collectErrors, OUTBOX_KEY } from "./demo";

// F4.1: sign-in screens, role routing and the admin and member shells (AUTHENTICATION §3, §7a;
// ADMIN-DASHBOARD §2; MEMBER-APPLICATION §3; C-53 D7). Every persona lands on the right surface,
// navigation hides what the role can't use, and unbuilt items never link anywhere.
// Inactive-member routing has no demo account to sign in with; it is unit-tested in
// tests/unit/auth/access.test.ts.

// The role demo accounts (C-84) and the supporting personas (C-53 D1), each with its own sign-in
// screen. Public demo values from src/services/fixtures, not secrets.
const PERSONAS = {
  owner: { email: "suraj@musclehub.com", password: "suraj@123#2027", name: "Suraj", login: "/admin/login" },
  receptionist: { email: "desk.demo@example.com", password: "demo-password", name: "Arjun Menon", login: "/admin/login" },
  memberA: { email: "sara@musclehub.com", password: "sara@123", name: "Sara Shah", login: "/login" },
} as const;

/** Signs in with the persona's own sign-in form, the way a person would. */
async function signIn(page: Page, who: keyof typeof PERSONAS, next?: string) {
  const { login, email, password } = PERSONAS[who];
  await page.goto(next ? `${login}?next=${encodeURIComponent(next)}` : login);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const path = (page: Page) => new URL(page.url()).pathname;

test.describe("role routing", () => {
  test("a signed-out visitor is sent to sign in, and comes back after", async ({ page }) => {
    await page.goto("/admin/scanner");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fscanner$/);
    await page.getByLabel("Email").fill(PERSONAS.owner.email);
    await page.getByLabel("Password", { exact: true }).fill(PERSONAS.owner.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/admin\/scanner$/);

    await page.evaluate(() => localStorage.clear());
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/);
  });

  test("each persona lands on its own surface", async ({ page }) => {
    const errors = collectErrors(page);
    await signIn(page, "owner");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();

    await page.goto("/login");
    await expect(page).toHaveURL(/\/admin$/); // already signed in: straight back
    await signOutFromAdmin(page);

    await signIn(page, "receptionist");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
    await expect(page.getByRole("heading", { level: 1, name: "Scanner" })).toBeVisible();
    await expect(page.getByLabel("Manual check-in", { exact: true })).toBeVisible();
    await signOutFromAdmin(page);

    await signIn(page, "memberA");
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), Sara$/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("the wrong surface sends each user home", async ({ page }) => {
    await signIn(page, "memberA");
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/app$/);

    await page.evaluate(() => localStorage.clear());
    await signIn(page, "receptionist");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
  });

  test("next must be a same-origin app path that suits the user", async ({ page }) => {
    await signIn(page, "owner", "//evil.example/admin");
    await expect(page).toHaveURL(/\/admin$/);
    await page.evaluate(() => localStorage.clear());

    await signIn(page, "memberA", "/admin/scanner");
    await expect(page).toHaveURL(/\/app$/);
    await page.evaluate(() => localStorage.clear());

    await signIn(page, "owner", "https://evil.example/admin");
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/admin$/);
  });

  test("wrong credentials get one generic message", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(PERSONAS.owner.email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("That email and password don’t match. Check them or reset your password.");
    expect(path(page)).toBe("/admin/login");
  });
});


async function signOutFromAdmin(page: Page) {
  await page.getByRole("button", { name: /^Account: / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
}

test.describe("admin shell", () => {
  for (const role of ["owner", "receptionist"] as const) {
    test(`member directory search, quick view and restrictions for ${role}`, async ({ page, isMobile }, testInfo) => {
      await signIn(page, role);
      await expect(page).toHaveURL(role === "owner" ? /\/admin$/ : /\/admin\/scanner$/);
      if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("link", { name: "Members", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Members", exact: true })).toBeVisible();
      const search = page.getByRole("searchbox", { name: "Search members" });
      await expect(page.getByRole("button", { name: "Balance due", exact: true })).toHaveCount(role === "owner" ? 1 : 0);
      const code = page.getByText(/^MH-\d+/).first();
      const value = (await code.innerText()).match(/^MH-\d+/)![0];
      await search.fill("no-such-member-000");
      await expect(page.getByText("No members found")).toBeVisible();
      await search.fill(value);
      await code.click();
      await expect(page.getByRole("dialog")).toContainText(value);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.getByRole("button", { name: "Clear all" }).click();
      await expect(search).toHaveValue("");
      await page.getByRole("button", { name: "Next page" }).click();
      await expect(page.getByText(/Showing 11–20/)).toBeVisible();
      await page.getByRole("button", { name: "Previous page" }).click();
      await page.getByRole("button", { name: /^Active(?: ·|$)/ }).click();
      await expect(page.getByRole("button", { name: /^Active(?: ·|$)/ })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Clear all" }).click();
      for (const [width, height] of isMobile ? [[360, 800], [390, 844], [430, 932]] : [[768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await expect(page.getByRole("heading", { name: "Members" })).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath(`members-${role}-${width}.png`), scale: "css", fullPage: true });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`members-${role}.png`), scale: "css", fullPage: true });
    });
  }
  test("responsive navigation keeps every group reachable", async ({ page, isMobile }, testInfo) => {
    await signIn(page, "owner");
    await expect(page).toHaveURL(/\/admin$/);
    const sizes = isMobile ? [[360, 800], [390, 844], [430, 932]] : [[768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
      const nav = page.getByRole("navigation", { name: "Admin" }).filter({ visible: true });
      await expect(nav).toBeVisible();
      if (!isMobile) await expect(page.locator("aside").filter({ visible: true })).toHaveCSS("width", width < 1280 ? "72px" : "264px");
      await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.screenshot({ path: testInfo.outputPath(`admin-${width}.png`), animations: "disabled", scale: "css" });
      if (isMobile || width >= 1280) {
        const people = nav.getByRole("button", { name: "People" });
        await people.click();
        await expect(nav.getByText("Members", { exact: true })).toBeHidden();
        await people.click();
        await expect(nav.getByText("Members", { exact: true })).toBeVisible();
      }
      await nav.getByText("Gym Settings", { exact: true }).scrollIntoViewIfNeeded();
      if (isMobile) await page.getByRole("button", { name: "Close menu" }).click();
      else await nav.evaluate((node) => node.scrollTo(0, 0));
    }
  });

  test("the receptionist's menu shows only what their role can use, and unbuilt items don't link", async ({ page, isMobile }) => {
    await signIn(page, "receptionist");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).filter({ visible: true });

    for (const item of ["Overview", "QR Scanner", "Attendance", "Members", "Leads", "Memberships", "Payments", "Reports & Analytics"]) {
      await expect(nav.getByText(item, { exact: true }).first()).toBeAttached();
    }
    for (const item of ["PT packages", "Expenses", "Exercise Library", "Workout Plans", "Notifications", "Gym Settings", "Staff", "Trainers", "Audit History"]) {
      await expect(nav.getByText(item, { exact: true })).toHaveCount(0);
    }
    await expect(nav.getByRole("link")).toHaveCount(8);
    await expect(nav.getByRole("link", { name: "Members", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(nav.locator('[aria-disabled="true"]').filter({ visible: true })).toHaveCount(0);
  });

  test("the owner sees every group", async ({ page, isMobile }) => {
    await signIn(page, "owner");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).filter({ visible: true });
    for (const item of ["PT packages", "Payments", "Expenses", "Reports & Analytics", "Gym Settings", "Staff", "Audit History", "Trainers", "Notifications", "Exercise Library", "Workout Plans"]) {
      await expect(nav.getByText(item, { exact: true }).first()).toBeAttached();
    }
  });

  test("the phone menu traps focus and gives it back", async ({ page, isMobile }) => {
    test.skip(!isMobile, "The sheet is the phone layout");
    await signIn(page, "owner");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.click();
    const sheet = page.getByRole("dialog", { name: "Admin menu" });
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("the sidebar collapses to a rail and expands again", async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop sidebar");
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page, "owner");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  });

  test("the theme toggle switches admin between light and dark", async ({ page }) => {
    await signIn(page, "owner");
    const bg = () => page.locator("main#main").evaluate((el) => getComputedStyle(el.closest("[data-surface]")!).backgroundColor);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const dark = await bg();
    await page.getByRole("button", { name: "Use light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await bg()).not.toBe(dark);
  });

  test("signing out ends the session and the shell asks to sign in again", async ({ page }) => {
    await signIn(page, "owner");
    await expect(page).toHaveURL(/\/admin$/);
    await signOutFromAdmin(page);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin$/);
  });
});

test.describe("member shell", () => {
  // F5 (Figma 20:1161): one floating dock that expands into the menu replaces the bottom tabs and drawer.
  test("the dock shows where you are and the QR; the menu lists six destinations and five links, none dead", async ({ page }) => {
    await signIn(page, "memberA");
    const dock = page.getByRole("navigation", { name: "App" });
    await expect(dock.getByText("Home", { exact: true })).toBeVisible();
    await expect(dock.getByRole("link", { name: "Check-in QR" })).toHaveAttribute("href", "/app/qr");
    const open = dock.getByRole("button", { name: "Open menu" });
    await expect(open).toHaveAttribute("aria-expanded", "false");
    await open.click();
    const menu = page.getByRole("dialog", { name: "Sara Shah" });
    await expect(menu).toBeVisible();
    // The page behind the open dialog is hidden from assistive tech, so find the key by its label.
    await expect(page.locator('[aria-label="Open menu"]')).toHaveAttribute("aria-expanded", "true");
    const links = menu.getByRole("navigation", { name: "Menu" }).getByRole("link");
    await expect(links).toHaveText(["Home", "Workouts", "Progress", "Attendance", "Membership", "Profile", "Personal training", "Exercise library", "Workout history", "Streaks & milestones", "Settings"]);
    for (const link of await links.all()) await expect(link).toHaveAttribute("href", /^\/app(\/[a-z]+)?$/);
    await expect(menu.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(menu.getByRole("link", { name: "Workouts" })).not.toHaveAttribute("aria-current");
  });

  test("the menu traps focus, closes on Escape, the scrim and the close key, and returns focus; sign out works", async ({ page }) => {
    await signIn(page, "memberA");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.click();
    const menu = page.getByRole("dialog", { name: "Sara Shah" });
    await expect(menu).toBeVisible();
    // Focus stays inside the menu however far you tab.
    for (let i = 0; i < 16; i++) await page.keyboard.press("Tab");
    expect(await menu.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await page.mouse.click(10, 10); // the scrim
    await expect(menu).toBeHidden();

    await open.click();
    await menu.getByRole("button", { name: "Close menu" }).click();
    await expect(menu).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await menu.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("menu links navigate and close the menu; the dock follows, back and forward included", async ({ page }) => {
    await signIn(page, "memberA");
    const dock = page.getByRole("navigation", { name: "App" });
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Workouts" }).click();
    await expect(page).toHaveURL(/\/app\/workout$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(dock.getByText("Workouts", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Workouts" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("dialog").getByRole("link", { name: "Attendance" }).click();
    await expect(page).toHaveURL(/\/app\/attendance$/);
    await expect(page.getByRole("heading", { level: 1, name: "Attendance" })).toBeAttached();
    await expect(page.getByRole("heading",{name:"Sessions"})).toBeVisible();
    await expect(dock.getByText("Attendance", { exact: true })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/app\/workout$/);
    await expect(dock.getByText("Workouts", { exact: true })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/\/app\/attendance$/);
    await page.getByRole("link", { name: "Back to Home" }).click();
    await expect(page).toHaveURL(/\/app$/);
  });

  test("the schedule opens from the member app; an unknown one is not found", async ({ page }) => {
    await signIn(page, "memberA");
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/schedule");
    await expect(page.getByRole("heading", {name:"Edit My Schedule"})).toBeVisible();
    // With Cache Components the page streams, so notFound() shows the not-found page (the status may already be 200).
    await page.goto("/app/not-a-screen");
    await expect(page.getByRole("heading", { name: "This page doesn’t exist" })).toBeVisible();
    await page.getByRole("link", { name: "Go home" }).click();
    await expect(page).toHaveURL(/\/app$/);
  });
});

test.describe("password reset and invites", () => {
  test("forgot password answers the same way and the emailed link resets once", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();
    const same = "If an account exists for that email, we've sent a link. It works once, for 1 hour.";
    await expect(page.locator("main").getByRole("status")).toHaveText(same);

    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(PERSONAS.memberA.email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText(same);

    await page.getByRole("button", {name:"Resend link"}).click();
    await expect(page.getByText(/Link requested again/)).toBeVisible();
    const link = await page.evaluate((key) => {
      const rows = JSON.parse(localStorage.getItem(key) ?? "[]") as { template: string; payload: { link: string } }[];
      return rows.filter((r) => r.template === "password_reset").at(-1)?.payload.link ?? null;
    }, OUTBOX_KEY);
    expect(link).toMatch(/^\/auth\/reset\?token=/);

    await page.goto(link!);
    await page.getByLabel("New password", { exact: true }).fill("a-new-password-1");
    await page.getByLabel("Confirm new password").fill("a-new-password-1");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.locator("main").getByRole("status")).toContainText("Your password is changed.");

    // The same link can't be used twice.
    await page.goto(link!);
    await page.getByLabel("New password", { exact: true }).fill("a-new-password-2");
    await page.getByLabel("Confirm new password").fill("a-new-password-2");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("This reset link is invalid or has already been used.");
  });

  test("reset checks the new password before sending it", async ({ page }) => {
    await page.goto("/auth/reset?token=whatever");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm new password").fill("different");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
    await expect(page.getByText("Passwords don't match.")).toBeVisible();
  });

  test("broken links explain themselves", async ({ page }) => {
    await page.goto("/auth/reset");
    await expect(page.locator("main").getByRole("alert")).toContainText("This reset link is incomplete.");
    await page.goto("/auth/accept-invite");
    await expect(page.locator("main").getByRole("alert")).toContainText("This invite link is incomplete.");
    await page.goto("/auth/accept-invite?token=unknown-token");
    await page.getByLabel("New password", { exact: true }).fill("a-new-password-1");
    await page.getByLabel("Confirm new password").fill("a-new-password-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("This invite link is invalid.");
  });
});

test.describe("accessibility (axe, WCAG 2.2 AA)", () => {
  for (const route of ["/login", "/trainer/login", "/admin/login", "/forgot-password", "/auth/reset?token=x", "/auth/accept-invite?token=x"]) {
    test(`${route} has no violations`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
    });
  }

  test("admin shell, light and dark", async ({ page }) => {
    await signIn(page, "receptionist");
    await expect(page.getByLabel("Manual check-in", { exact: true })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    // The toggle's colours fade for 150 ms after the switch; scan once they settle (a real
    // violation still fails when the poll times out).
    await expect.poll(() => axeViolations(page)).toEqual([]);
  });

  test("member shell and drawer", async ({ page }) => {
    await signIn(page, "memberA");
    await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), Sara$/ })).toBeVisible();
    // Home's blocks fade in; scan once they settle (a real violation still fails when the poll times out).
    await expect.poll(() => axeViolations(page)).toEqual([]);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});
