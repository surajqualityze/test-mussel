import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import { collectErrors, OUTBOX_KEY } from "./demo";

// F4.1: sign-in screens, role routing and the admin and member shells (AUTHENTICATION §3, §7a;
// ADMIN-DASHBOARD §2; MEMBER-APPLICATION §3; C-53 D7). Every persona lands on the right surface,
// navigation hides what the role can't use, and unbuilt items never link anywhere.
// Inactive-member routing has no demo account to sign in with; it is unit-tested in
// tests/unit/auth/access.test.ts.

// The documented demo personas and password (src/services/fixtures; C-53 D1). Not secrets.
const PERSONAS = {
  owner: { email: "owner.demo@example.com", name: "Kavya Iyer" },
  receptionist: { email: "desk.demo@example.com", name: "Arjun Menon" },
  memberA: { email: "member.a@example.com", name: "Meera Pillai" },
} as const;
const DEMO_PASSWORD = "demo-password";

/** Signs in with the login form, the way a person would. */
async function signIn(page: Page, who: keyof typeof PERSONAS, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(PERSONAS[who].email);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

const path = (page: Page) => new URL(page.url()).pathname;

test.describe("role routing", () => {
  test("a signed-out visitor is sent to sign in, and comes back after", async ({ page }) => {
    await page.goto("/admin/scanner");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fscanner$/);
    await page.getByLabel("Email").fill(PERSONAS.owner.email);
    await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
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
    await expect(page.getByText("Coming soon")).toBeVisible();
    await signOutFromAdmin(page);

    await signIn(page, "memberA");
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), Meera$/ })).toBeVisible();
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
    await page.goto("/login");
    await page.getByLabel("Email").fill(PERSONAS.owner.email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
    expect(path(page)).toBe("/login");
  });
});


async function signInWith(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("demo sign-in shown on /login (C-80)", () => {
  test("the login screen labels the demo credentials as testing only", async ({ page }) => {
    await page.goto("/login");
    const notice = page.getByRole("region", { name: "Demo credentials — testing only" });
    await expect(notice).toBeVisible();
    // The Owner persona's own sign-in with the shared demo password: no separate admin alias.
    await expect(notice.getByText(PERSONAS.owner.email, { exact: true })).toBeVisible();
    await expect(notice.getByText(DEMO_PASSWORD, { exact: true })).toBeVisible();
  });

  test("the shown credentials open /admin as the Owner, and nothing stores the password", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/login");
    await signInWith(page, PERSONAS.owner.email, DEMO_PASSWORD);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();

    const persisted = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
    expect(persisted).not.toContain(DEMO_PASSWORD);
    expect(errors).toEqual([]);
  });

  test("a wrong password or an unknown email gets the one generic message", async ({ page }) => {
    await page.goto("/login");
    await signInWith(page, PERSONAS.owner.email, "not-the-demo-password");
    await expect(page.locator("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
    await signInWith(page, "admin@example.com", DEMO_PASSWORD);
    await expect(page.locator("main").getByRole("alert")).toHaveText("Email or password is incorrect.");
    expect(path(page)).toBe("/login");
  });

  test("the existing personas still sign in with the shared demo password", async ({ page }) => {
    await signIn(page, "owner");
    await expect(page).toHaveURL(/\/admin$/);
    await page.evaluate(() => localStorage.clear());
    await signIn(page, "receptionist");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
    await page.evaluate(() => localStorage.clear());
    await signIn(page, "memberA");
    await expect(page).toHaveURL(/\/app$/);
  });
});

async function signOutFromAdmin(page: Page) {
  await page.getByRole("button", { name: /^Account: / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

test.describe("admin shell", () => {
  test("the receptionist's menu shows only what their role can use, and unbuilt items don't link", async ({ page, isMobile }) => {
    await signIn(page, "receptionist");
    await expect(page).toHaveURL(/\/admin\/scanner$/);
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).filter({ visible: true });

    for (const item of ["Overview", "Scanner", "Attendance", "Members", "Leads", "Memberships", "Reports"]) {
      await expect(nav.getByText(item, { exact: true }).first()).toBeAttached();
    }
    for (const item of ["Plans", "Payments", "Expenses", "Exercises", "Templates", "Announcements", "Settings", "Staff", "Audit log"]) {
      await expect(nav.getByText(item, { exact: true })).toHaveCount(0);
    }
    // Only Overview is a link; every unbuilt item is disabled text.
    await expect(nav.getByRole("link")).toHaveCount(1);
    await expect(nav.getByRole("link", { name: "Overview" })).toBeVisible();
    await expect(nav.locator('[aria-disabled="true"]').filter({ visible: true })).toHaveCount(6);
  });

  test("the owner sees every group", async ({ page, isMobile }) => {
    await signIn(page, "owner");
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    const nav = page.getByRole("navigation", { name: "Admin" }).filter({ visible: true });
    for (const item of ["Plans", "Payments", "Expenses", "Reports", "Settings", "Staff", "Audit log"]) {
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
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const dark = await bg();
    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    expect(await bg()).not.toBe(dark);
  });

  test("signing out ends the session and the shell asks to sign in again", async ({ page }) => {
    await signIn(page, "owner");
    await expect(page).toHaveURL(/\/admin$/);
    await signOutFromAdmin(page);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  });
});

test.describe("member shell", () => {
  test("bottom nav: Home and Workout are links; the rest and the QR button say they aren't built", async ({ page }) => {
    await signIn(page, "memberA");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav.getByRole("link")).toHaveCount(2);
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Workout" })).not.toHaveAttribute("aria-current");
    await expect(nav.getByText("Progress, not built yet")).toBeAttached();
    await expect(page.getByRole("img", { name: "QR check-in card, not built yet" })).toBeVisible();
  });

  test("the drawer traps focus, closes on Escape and returns focus; sign out works", async ({ page }) => {
    await signIn(page, "memberA");
    const open = page.getByRole("button", { name: "Open menu" });
    await open.click();
    const drawer = page.getByRole("dialog", { name: "Meera Pillai" });
    await expect(drawer).toBeVisible();
    // Focus stays inside the dialog however far you tab.
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    expect(await drawer.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await drawer.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("password reset and invites", () => {
  test("forgot password answers the same way and the emailed link resets once", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("nobody@example.com");
    await page.getByRole("button", { name: "Send link" }).click();
    const same = "If an account exists for that email, we've sent a link. It works once, for 1 hour.";
    await expect(page.locator("main").getByRole("status")).toHaveText(same);

    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(PERSONAS.memberA.email);
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.locator("main").getByRole("status")).toHaveText(same);

    const link = await page.evaluate((key) => {
      const rows = JSON.parse(localStorage.getItem(key) ?? "[]") as { template: string; payload: { link: string } }[];
      return rows.filter((r) => r.template === "password_reset").at(-1)?.payload.link ?? null;
    }, OUTBOX_KEY);
    expect(link).toMatch(/^\/auth\/reset\?token=/);

    await page.goto(link!);
    await page.getByLabel("New password", { exact: true }).fill("a-new-password-1");
    await page.getByLabel("Confirm new password").fill("a-new-password-1");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.locator("main").getByRole("status")).toContainText("Your password is changed.");

    // The same link can't be used twice.
    await page.goto(link!);
    await page.getByLabel("New password", { exact: true }).fill("a-new-password-2");
    await page.getByLabel("Confirm new password").fill("a-new-password-2");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("This reset link is invalid or has already been used.");
  });

  test("reset checks the new password before sending it", async ({ page }) => {
    await page.goto("/auth/reset?token=whatever");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Confirm new password").fill("different");
    await page.getByRole("button", { name: "Save new password" }).click();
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
  for (const route of ["/login", "/forgot-password", "/auth/reset?token=x", "/auth/accept-invite?token=x"]) {
    test(`${route} has no violations`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
    });
  }

  test("admin shell, light and dark", async ({ page }) => {
    await signIn(page, "receptionist");
    await expect(page.getByText("Coming soon")).toBeVisible();
    await page.getByRole("radio", { name: "Light" }).click();
    expect(await axeViolations(page)).toEqual([]);
    await page.getByRole("radio", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    // The toggle's colours fade for 150 ms after the switch; scan once they settle (a real
    // violation still fails when the poll times out).
    await expect.poll(() => axeViolations(page)).toEqual([]);
  });

  test("member shell and drawer", async ({ page }) => {
    await signIn(page, "memberA");
    await expect(page.getByRole("heading", { level: 1, name: /^Good (morning|afternoon|evening), Meera$/ })).toBeVisible();
    // Home's blocks fade in; scan once they settle (a real violation still fails when the poll times out).
    await expect.poll(() => axeViolations(page)).toEqual([]);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
});
