import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./demo";

// C-84: the three role demo accounts, each on its own Figma sign-in screen (member 22:408,
// trainer 311:38226, admin 200:7724). Public demo values, not secrets.
const ACCOUNTS = {
  member: { email: "sara@musclehub.com", password: "sara@123", login: "/login", home: /\/app$/ },
  trainer: { email: "bharat@musclehub.com", password: "bharat@123", login: "/trainer/login", home: /\/trainer$/ },
  admin: { email: "suraj@musclehub.com", password: "suraj@123#2027", login: "/admin/login", home: /\/admin$/ },
} as const;
type Role = keyof typeof ACCOUNTS;

async function fill(page: Page, email: string, password: string) {
  await page.getByLabel(/^(Email|Username or email)$/).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function signIn(page: Page, role: Role) {
  const a = ACCOUNTS[role];
  await page.goto(a.login);
  await fill(page, a.email, a.password);
  await expect(page).toHaveURL(a.home);
}

for (const role of Object.keys(ACCOUNTS) as Role[]) {
  test(`${role}: signs in, survives a reload, is sent away from sign-in, signs out`, async ({ page }) => {
    const errors = collectErrors(page);
    const a = ACCOUNTS[role];
    await signIn(page, role);
    await page.reload();
    await expect(page).toHaveURL(a.home);
    await page.goto(a.login);
    await expect(page).toHaveURL(a.home);

    // No password is stored anywhere.
    const saved = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    expect(saved).not.toContain(a.password);

    if (role === "member") {
      await page.getByRole("button", { name: "Open menu" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
    } else if (role === "admin") {
      await page.getByRole("button", { name: /^Account: / }).click();
      await page.getByRole("menuitem", { name: "Sign out" }).click();
    } else {
      await page.goto("/trainer/profile");
      await page.getByRole("button", { name: "Sign out" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
    }
    await expect(page).toHaveURL(new RegExp(`${a.login.replace(/\//g, "\\/")}$`));
    await page.goto(a.home.source.includes("admin") ? "/admin" : a.home.source.includes("trainer") ? "/trainer" : "/app");
    await expect(page).toHaveURL(new RegExp(`${a.login.replace(/\//g, "\\/")}\\?next=`));
    expect(errors).toEqual([]);
  });

  test(`${role}: a wrong password is refused and nothing is signed in`, async ({ page }) => {
    const a = ACCOUNTS[role];
    await page.goto(a.login);
    await fill(page, a.email, "wrong-password");
    await expect(page.getByRole("alert").filter({ hasText: /match|Check your (username|email) and password/ })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(a.login);
    await page.goto(role === "member" ? "/app" : role === "trainer" ? "/trainer" : "/admin");
    await expect(page).toHaveURL(new RegExp(`${a.login.replace(/\//g, "\\/")}\\?next=`));
  });
}

test("each account is refused on another role's screen, with a link to its own", async ({ page }) => {
  const cases: [Role, Role, RegExp][] = [
    ["member", "trainer", /sara@musclehub\.com is a member account/],
    ["trainer", "member", /This is a trainer account/],
    ["admin", "member", /This is a staff account/],
    ["member", "admin", /This is a member account/],
    ["trainer", "admin", /This is a trainer account/],
    ["admin", "trainer", /This is a staff account|is a staff account/],
  ];
  for (const [who, screen, text] of cases) {
    await page.goto(ACCOUNTS[screen].login);
    await fill(page, ACCOUNTS[who].email, ACCOUNTS[who].password);
    const note = page.getByRole("alert").filter({ hasText: text });
    await expect(note).toBeVisible();
    await expect(note.getByRole("link")).toHaveAttribute("href", ACCOUNTS[who].login);
    expect(new URL(page.url()).pathname).toBe(ACCOUNTS[screen].login);
  }
});

test("signed in, each role is kept out of the other surfaces", async ({ page }) => {
  const elsewhere: Record<Role, string[]> = { member: ["/admin", "/trainer"], trainer: ["/admin", "/app"], admin: ["/app", "/trainer"] };
  for (const role of Object.keys(ACCOUNTS) as Role[]) {
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await signIn(page, role);
    for (const path of elsewhere[role]) {
      await page.goto(path);
      await expect(page).toHaveURL(ACCOUNTS[role].home);
    }
  }
});

test("the admin screen returns to the page asked for", async ({ page }) => {
  await page.goto("/admin/scanner");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Fscanner$/);
  await expect(page.getByRole("status").filter({ hasText: "Sign in to continue to QR Scanner." })).toBeVisible();
  await fill(page, ACCOUNTS.admin.email, ACCOUNTS.admin.password);
  await expect(page).toHaveURL(/\/admin\/scanner$/);
});

test("keyboard only: tab to the fields, submit with Enter", async ({ page, isMobile }) => {
  test.skip(isMobile, "Keyboard");
  for (const role of Object.keys(ACCOUNTS) as Role[]) {
    const a = ACCOUNTS[role];
    await page.evaluate(() => localStorage.clear()).catch(() => {});
    await page.goto(a.login);
    const email = page.getByLabel(/^(Email|Username or email)$/);
    for (let i = 0; i < 12 && !(await email.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(email).toBeFocused();
    const ring = await email.evaluate((el) => getComputedStyle(el).borderColor);
    await page.keyboard.type(a.email);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    expect(ring).not.toBe("");
    await page.keyboard.type(a.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(a.home);
  }
});

const SIZES = [
  [360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080],
] as const;

test("every sign-in screen fits each size without sideways scrolling", async ({ page, isMobile }) => {
  test.skip(isMobile, "Sizes set explicitly");
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    for (const role of Object.keys(ACCOUNTS) as Role[]) {
      await page.goto(ACCOUNTS[role].login);
      const submit = page.getByRole("button", { name: "Sign in" });
      await expect(submit).toBeVisible();
      const m = await page.evaluate(() => {
        const d = document.documentElement;
        const form = document.querySelector("form")!.getBoundingClientRect();
        return { over: d.scrollWidth - d.clientWidth, left: form.left, right: form.right, vw: d.clientWidth };
      });
      expect(m.over, `${role} at ${width}×${height}`).toBe(0);
      expect(m.left, `${role} at ${width}×${height}`).toBeGreaterThanOrEqual(0);
      expect(m.right, `${role} at ${width}×${height}`).toBeLessThanOrEqual(m.vw);
      // Member and trainer buttons are 52–56 px (Figma); admin is 41 px with a fine pointer and
      // 44 px on touch (RESPONSIVE-DESIGN); WCAG 2.5.8 asks for at least 24.
      const box = (await submit.boundingBox())!;
      expect(box.height, `${role} submit at ${width}×${height}`).toBeGreaterThanOrEqual(role === "admin" ? 24 : 44);
    }
  }
});
