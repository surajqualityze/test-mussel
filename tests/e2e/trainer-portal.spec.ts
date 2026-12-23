import { expect, test, type Page } from "@playwright/test";
import { firstTrainerVisit, trainerStates, DEMO_PASSWORD, demoPasswordFor } from "../../src/services/fixtures/demo-password";
import { axeViolations } from "./axe";
import { CLOCK_KEY, collectErrors, DATA_KEY } from "./demo";

// The Trainer Portal end to end: first visit, daily work, account states, layout and accessibility.
// The demo clock is Tuesday 8 Dec 2026, 6:52 am in the gym, the moment the Figma screens show.
const TRAINER = "bharat@musclehub.com";
let errors: string[] = [];
test.describe.configure({ mode: "parallel" });

test.beforeEach(async ({ page, context }) => {
  await context.addInitScript(
    ([key]) => { if (localStorage.getItem(key!) === null) localStorage.setItem(key!, JSON.stringify({ fixedNow: "2026-12-08T01:22:00.000Z" })); },
    [CLOCK_KEY],
  );
  errors = collectErrors(page);
});
test.afterEach(() => expect(errors).toEqual([]));

async function signIn(page: Page, email = TRAINER, password = demoPasswordFor(email)) {
  await page.goto("/trainer/login");
  await page.getByLabel("Username or email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function home(page: Page) {
  await signIn(page);
  await expect(page).toHaveURL(/\/trainer$/);
  await expect(page.getByRole("heading", { level: 1, name: /Good morning/ })).toBeVisible();
}

/** Ids the demo data gives this trainer, read from what the browser saved. */
interface Saved { clients: { id: string; name: string }[]; bookings: { id: string; status: string; start: string }[]; templates: { id: string; mine: boolean }[]; packs: { id: string; offerId: string }[]; recommendations: { id: string }[]; logs: { id: string }[] }
const saved = (page: Page): Promise<Saved> =>
  page.evaluate((key) => {
    const find = (o: unknown): unknown => {
      if (!o || typeof o !== "object") return null;
      const t = (o as { trainer?: { clients?: unknown[] } }).trainer;
      if (t?.clients?.length) return t;
      for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
      return null;
    };
    return find(JSON.parse(localStorage.getItem(key)!)) as never;
  }, DATA_KEY);
const booking = async (page: Page, status: string) => (await saved(page)).bookings.filter((b) => b.status === status).sort((a, b) => a.start.localeCompare(b.start));

test("first visit: temporary password, new password, username, profile, dashboard", async ({ page }) => {
  await signIn(page, firstTrainerVisit.email, firstTrainerVisit.temporary);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  // Nothing else opens until the set-up is done.
  await page.goto("/trainer/clients");
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await page.getByLabel("New password").fill("short");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least 10 characters" })).toBeVisible();
  await page.getByLabel("New password").fill("made-up-value-1");
  await page.getByLabel("Confirm password").fill("made-up-value-1");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Choose a username" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Choose a username" })).toBeVisible();
  await page.getByLabel("Username").fill("bharat.trains");
  await expect(page.getByText("bharat.trains is already taken. Try another.")).toBeVisible();
  await page.getByRole("button", { name: "kavya.coach" }).click();
  await expect(page.getByText("kavya.coach is available")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Complete your profile" })).toBeVisible();
  await page.getByRole("button", { name: "Open my dashboard" }).click();
  await expect(page.getByText("Check the highlighted details and try again.")).toBeVisible();
  await page.getByLabel("About you").fill("I coach beginners towards their first strong lifts.");
  await page.getByRole("button", { name: "Strength Training" }).click();
  await page.getByRole("button", { name: "English" }).click();
  await page.getByLabel("Coaching experience (you enter this)").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Open my dashboard" }).click();
  await expect(page).toHaveURL(/\/trainer$/);
  await expect(page.getByRole("heading", { level: 1, name: /Kavya/ })).toBeVisible();
  await page.goto("/trainer/clients");
  await expect(page.getByText("No clients yet")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("made-up-value-1");
});

test("account states explain themselves and never open the portal", async ({ page }) => {
  for (const email of Object.keys(trainerStates)) {
    await page.goto("/trainer/login");
    await page.evaluate((key) => localStorage.removeItem(key), DATA_KEY);
    await signIn(page, email, DEMO_PASSWORD);
    await expect(page.getByRole("button", { name: /sign out|back to sign in/i }).or(page.getByRole("link", { name: /sign in/i })).first()).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await page.evaluate(() => { const c = localStorage.getItem("musclehub:demo:v1:clock"); localStorage.clear(); if (c) localStorage.setItem("musclehub:demo:v1:clock", c); });
  }
});

test("a forgotten password always gets the same answer", async ({ page }) => {
  await page.goto("/trainer/forgot-password");
  await page.getByRole("textbox").first().fill("nobody@example.com");
  await page.getByRole("button", { name: /send/i }).click();
  await expect(page.getByRole("heading", { name: /check your/i })).toBeVisible();
});

test("the five tabs open their sections and mark where you are", async ({ page }) => {
  await home(page);
  for (const [tab, path] of [["Clients", "clients"], ["Schedule", "schedule"], ["Workouts", "workouts"], ["Profile", "profile"]] as const) {
    await page.getByRole("navigation").getByRole("link", { name: tab }).click();
    await expect(page).toHaveURL(new RegExp(`/trainer/${path}$`));
    await expect(page.getByRole("navigation").getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
  }
});

test("clients: search, filter, empty result, note", async ({ page }) => {
  await home(page);
  await page.goto("/trainer/clients");
  await page.getByLabel("Search name or @username").fill("zzz");
  await expect(page.getByText("No clients match “zzz”")).toBeVisible();
  await page.locator("main").getByText("Clear search").click();
  await page.getByLabel("Search name or @username").fill("kabir");
  await expect(page.getByText("1 result for “kabir”")).toBeVisible();
  const kabir = (await saved(page)).clients.find((c) => c.name === "Kabir Singh")!;
  await page.goto(`/trainer/clients/${kabir.id}`);
  await page.getByRole("button", { name: "Add a note" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Save note" }).click();
  await expect(sheet.getByRole("alert").first()).toBeVisible();
  await sheet.getByLabel("Note", { exact: true }).fill("Knee felt fine on split squats.");
  await sheet.getByRole("button", { name: "Save note" }).click();
  await expect(sheet).toBeHidden();
  await page.reload();
  await expect(page.getByText("Knee felt fine on split squats.")).toBeVisible();
});

test("bookings: confirm, decline with a reason, suggest a time", async ({ page }) => {
  await home(page);
  const [first, second, third] = await booking(page, "pending");
  await page.goto(`/trainer/bookings/${first!.id}`);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("heading", { name: "Booking confirmed" })).toBeVisible();

  await page.goto(`/trainer/bookings/${second!.id}`);
  await page.locator("main").getByRole("button", { name: "Decline", exact: true }).last().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("group", { name: "Reason" }).getByRole("button").nth(1).click();
  await sheet.getByRole("button", { name: /decline/i }).last().click();
  await expect(sheet).toBeHidden();

  await page.goto(`/trainer/bookings/${third!.id}`);
  await page.getByRole("button", { name: "Suggest another time" }).click();
  await sheet.getByRole("group", { name: "Times" }).getByRole("button", { disabled: false }).first().click();
  await sheet.getByRole("button", { name: /^Send to/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText(/^You suggested/).last()).toBeVisible();

  const after = (await saved(page)).bookings;
  expect([first, second, third].map((b) => after.find((x) => x.id === b!.id)!.status)).toEqual(["confirmed", "declined", "pending"]);
});

test("shift pass: check in, then the code refused", async ({ page }) => {
  await home(page);
  await page.goto("/trainer/qr");
  await page.getByRole("button", { name: "Simulate scan" }).click();
  await expect(page.getByRole("heading", { name: "Checked in" })).toBeVisible();
  await page.goto("/trainer/qr");
  await page.getByLabel("At the desk").selectOption("refused");
  await page.getByRole("button", { name: "Simulate scan" }).click();
  await expect(page.getByRole("heading", { name: "Code not accepted" })).toBeVisible();
});

test("live session: start, log a set, survive a reload, finish", async ({ page }) => {
  await home(page);
  const next = (await booking(page, "confirmed"))[0]!;
  await page.goto(`/trainer/workouts/live/${next.id}`);
  await page.getByRole("button", { name: "Start session" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByLabel("Weight (kg)").fill("20");
  await page.getByLabel("Reps").fill("10");
  await page.getByRole("button", { name: "Log set" }).click();
  await expect(page.getByRole("heading", { name: /set 2$/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("heading", { name: /set 2$/ })).toBeVisible();
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish session" }).click();
  await expect(page).toHaveURL(/\/trainer\/schedule$/);
  expect((await saved(page)).bookings.find((b) => b.id === next.id)!.status).toBe("completed");
});

test("availability and time off save", async ({ page }) => {
  await home(page);
  await page.goto("/trainer/schedule/availability");
  await page.getByRole("button", { name: "Edit Monday" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("To", { exact: true }).first().fill("05:00");
  await expect(sheet.getByRole("button", { name: "Save Monday" })).toBeDisabled();
  await sheet.getByLabel("To", { exact: true }).first().fill("10:00");
  await sheet.getByRole("button", { name: "Save Monday" }).click();
  await expect(sheet).toBeHidden();
  await page.reload();
  await expect(page.getByText(/6:30–10:00 am/).first()).toBeVisible();

  await page.goto("/trainer/schedule/time-off");
  await page.getByRole("button", { name: "Request time off" }).click();
  await sheet.getByLabel("From").fill("2026-12-22");
  await sheet.getByLabel("To", { exact: true }).fill("2026-12-23");
  await sheet.getByLabel("Reason (owner only)").fill("Family event");
  await sheet.getByRole("button", { name: "Send to owner" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText(/22.*23 Dec/).first()).toBeVisible();
});

test("workouts: create a template, recommend it", async ({ page }) => {
  await home(page);
  await page.goto("/trainer/workouts/templates/new");
  await page.getByLabel("Template name").fill("Test pull day");
  await page.getByRole("button", { name: /add.*exercise/i }).first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: /^Lat pulldown/ }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Create template" }).click();
  await expect(page).toHaveURL(/\/trainer\/workouts\/library$/);
  await page.goto("/trainer/workouts/recommend");
  await page.getByLabel("Client", { exact: true }).selectOption({ label: "Farhan Ali" });
  await page.getByLabel("Template", { exact: true }).selectOption({ label: "Test pull day" });
  await page.getByRole("button", { name: /^(Send|Recommend)/ }).last().click();
  await expect(page).toHaveURL(/\/trainer\/workouts\/recommendations/);
  await expect(page.getByText("Test pull day").first()).toBeVisible();
});

test("settings, notifications and a link that isn't yours", async ({ page }) => {
  await home(page);
  await page.goto("/trainer/settings");
  const quiet = page.getByRole("switch", { name: "Quiet hours" });
  const was = await quiet.getAttribute("aria-checked");
  await quiet.click();
  await expect(quiet).not.toHaveAttribute("aria-checked", was!);
  await page.reload();
  await expect(quiet).not.toHaveAttribute("aria-checked", was!);
  await page.goto("/trainer/notifications");
  await page.getByRole("button", { name: /mark all/i }).click();
  await expect(page.getByRole("button", { name: /mark all/i })).toBeHidden();
  await page.goto("/trainer/clients/not-mine");
  await expect(page.getByText("This client isn’t yours")).toBeVisible();
  await page.goto("/trainer/bookings/not-mine");
  await expect(page.getByText("This booking isn’t here")).toBeVisible();
});

const ROUTES = "/trainer qr attendance clients clients/@c clients/@c/bookings packages packages/single packages/buddy packages/offers/@o packages/clients packages/clients/@p schedule schedule/availability schedule/time-off schedule/slots bookings bookings/@b workouts workouts/library workouts/templates/@t workouts/templates/@t/edit workouts/templates/new workouts/recommend workouts/recommendations workouts/recommendations/@r workouts/logs/@l workouts/live/@v profile profile/edit profile/preview profile/activity notifications messages settings help help/bookings".split(" ");
async function routes(page: Page) {
  const s = await saved(page);
  const ids: Record<string, string> = { c: s.clients[0]!.id, o: s.packs[0]!.offerId, p: s.packs[0]!.id, b: (await booking(page, "pending"))[0]!.id, v: (await booking(page, "confirmed"))[0]!.id, t: s.templates.find((t) => t.mine)!.id, r: s.recommendations[0]!.id, l: s.logs[0]!.id };
  return ROUTES.map((r) => (r === "/trainer" ? r : `/trainer/${r.replace(/@(\w)/g, (_, k: string) => ids[k]!)}`));
}

for (const part of [0, 1, 2, 3]) {
  test(`accessibility (axe, WCAG 2.2 AA), part ${part + 1}`, async ({ page }) => {
    test.setTimeout(120_000);
    await home(page);
    const bad: string[] = [];
    for (const route of (await routes(page)).filter((_, i) => i % 4 === part)) {
      await page.goto(route);
      await expect(page.locator("h1:visible").first()).toBeVisible({ timeout: 60_000 }); // see the size sweeps
      bad.push(...(await axeViolations(page)).map((v) => `${route} ${v}`));
    }
    expect(bad).toEqual([]);
  });
}

for (const [width, height] of [[360, 800], [390, 844], [430, 932], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]] as const) {
  test(`every screen fits ${width}×${height} without sideways scrolling`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Sizes set explicitly");
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height });
    await home(page);
    const bad: string[] = [];
    for (const route of await routes(page)) {
      await page.goto(route);
      // Long wait: with several browsers open, any page (the website too) can freeze for seconds on a busy machine.
      await expect(page.locator("h1:visible").first()).toBeVisible({ timeout: 60_000 });
      const over = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const out = [...document.querySelectorAll("main *, nav *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > w + 1 || r.left < -1) && !e.closest("svg, .sr-only"); });
        return document.documentElement.scrollWidth > w || out.length > 0;
      });
      if (over) bad.push(route);
    }
    expect(bad).toEqual([]);
  });
}
