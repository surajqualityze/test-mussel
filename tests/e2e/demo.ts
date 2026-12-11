import { expect, type BrowserContext, type Locator, type Page } from "@playwright/test";

// Helpers for the browser-demo specs (F2e.5, C-57). They drive the dev pages the way a reviewer
// does: the "Demo data" menu, the panels, and localStorage only to read what was saved.

export const DEV = "/admin/_dev?mockLatency=none";
export const OUTBOX = "/admin/_dev/outbox?mockLatency=none";
export const DATA_KEY = "musclehub:demo:v1:data";
export const OUTBOX_KEY = "musclehub:demo:v1:outbox";
export const CLOCK_KEY = "musclehub:demo:v1:clock";

/**
 * A fixed demo "now" inside gym hours: Friday 4 Dec 2026, 10:30 in the gym's time zone (demo
 * hours 06:00–22:00 Mon–Sat). Specs that check members in pin the demo clock here, so they pass
 * at any real time of day; the opening-hours rule itself is unchanged.
 */
export const DEMO_NOW = "2026-12-04T05:00:00.000Z";
export const DEMO_NOW_GYM_LOCAL = "2026-12-04T10:30";

/**
 * Pins the demo clock to DEMO_NOW before any page of this context loads, so the seed is generated
 * for that day too. Only when nothing is pinned yet: a test that changes the clock keeps its change
 * across reloads.
 */
export async function pinDemoClock(context: BrowserContext) {
  await context.addInitScript(
    ([key, now]) => {
      try {
        if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({ fixedNow: now }));
      } catch {
        // Storage blocked: the test pins the clock from the panel instead (pinDemoClockFromPanel).
      }
    },
    [CLOCK_KEY, DEMO_NOW] as const,
  );
}

/** Pins the demo clock to DEMO_NOW from the "Demo clock" panel, the way a reviewer would. */
export async function pinDemoClockFromPanel(page: Page) {
  const panel = region(page, "Demo clock");
  await panel.getByLabel("Pin the demo clock to (gym-local)").fill(DEMO_NOW_GYM_LOCAL);
  await panel.getByRole("button", { name: "Pin", exact: true }).click();
  await expect(panel.getByText("Pinned", { exact: true })).toBeVisible();
}

/** Console errors and uncaught exceptions, React hydration errors included (AC-FDS-07). */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

/** Opens the dev page and waits until the demo data has loaded after hydration. */
export async function openDev(page: Page, path = DEV) {
  const res = await page.goto(path);
  expect(res?.status(), path).toBe(200);
  await expect(diagnostic(page, "Revision")).toHaveText(/^\d+$/);
}

export const region = (page: Page, name: string) => page.getByRole("region", { name });

/** The value next to a label in the Diagnostics panel. */
export const diagnostic = (page: Page, label: string): Locator =>
  region(page, "Diagnostics").locator("dt", { hasText: new RegExp(`^${label}$`) }).locator("xpath=following-sibling::dd[1]");

export async function revision(page: Page): Promise<number> {
  return Number(await diagnostic(page, "Revision").innerText());
}

export const badge = (page: Page) => page.getByRole("button", { name: "Demo data: open demo menu" });
export const menu = (page: Page) => page.getByRole("dialog", { name: "Demo menu" });

/** Signs in as a persona from the "Demo data" menu and closes it; returns the name shown. */
export async function signInAs(page: Page, persona: "Owner" | "Receptionist" | "Member A" | "Member B"): Promise<string> {
  await badge(page).click();
  await menu(page).getByRole("button", { name: persona, exact: true }).click();
  const line = menu(page).getByText(/^Signed in as /);
  await expect(line).toBeVisible();
  const name = (await line.innerText()).replace(/^Signed in as /, "");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  return name;
}

/** Who the "Demo data" menu says is signed in. */
export async function signedInAs(page: Page): Promise<string> {
  await badge(page).click();
  const text = await menu(page).getByText(/^(Signed in as .+|Signed out)$/).innerText();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  return text;
}

interface SavedData {
  revision: number;
  data: { sessions: { id: string; memberId: string; checkOutAt: string | null }[]; leads: unknown[] };
}

/** What is saved in localStorage right now. */
export async function saved(page: Page): Promise<SavedData> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), DATA_KEY);
}

/** Members with an open visit, from saved data. */
export const openVisits = (d: SavedData) => d.data.sessions.filter((s) => s.checkOutAt === null);

export async function checkInNext(page: Page) {
  await region(page, "Inside now (demo helper)").getByRole("button", { name: "Check in next member" }).click();
}

/** Runs "Check data now" and expects every record, integrity and business-rule check to pass. */
export async function expectDataChecksPass(page: Page) {
  const panel = region(page, "Demo data");
  await panel.getByRole("button", { name: "Check data now" }).click();
  await expect(panel.getByText("Every check passed: records, integrity and business rules.")).toBeVisible();
}
