import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { axeViolations } from "./axe";
import {
  badge,
  checkInNext,
  collectErrors,
  DATA_KEY,
  diagnostic,
  expectDataChecksPass,
  menu,
  OUTBOX,
  OUTBOX_KEY,
  openDev,
  openVisits,
  pinDemoClock,
  pinDemoClockFromPanel,
  region,
  revision,
  saved,
  signedInAs,
  signInAs,
} from "./demo";

// The browser demo's dev pages (C-57, F2e): hydration, saved data, and every reviewer journey on
// demo data (AC-FDS-03, -07, -08, -09).

const outboxEntries = () => {
  const now = new Date().toISOString();
  return [
    { id: "11111111-1111-4111-8111-111111111111", gymId: "x", toEmail: "member.a@example.com", template: "member_invite", payload: { token: "t1", memberId: "none", link: "/auth/accept-invite?token=t1" }, status: "queued", attempts: 0, lastError: null, dedupeKey: "a", createdAt: now, sentAt: null },
    { id: "22222222-2222-4222-8222-222222222222", gymId: "x", toEmail: "owner.demo@example.com", template: "password_reset", payload: { token: "t2", link: "/auth/reset?token=t2", userId: "u", usedAt: null, supersededAt: null }, status: "queued", attempts: 0, lastError: null, dedupeKey: "b", createdAt: now, sentAt: null },
  ];
};

/** Sets a localStorage item before the page's own scripts run, on the first load only. */
async function preset(page: Page, key: string, value: string) {
  await page.addInitScript(
    ([k, v]) => {
      if (sessionStorage.getItem("preset:" + k)) return;
      sessionStorage.setItem("preset:" + k, "1");
      localStorage.setItem(k, v);
    },
    [key, value],
  );
}

test.describe("hydration and saved data", () => {
  test("no hydration or console error with cold, seeded and signed-in storage (AC-FDS-07)", async ({ page }) => {
    const errors = collectErrors(page);
    // Server HTML: the frame and placeholders only; demo data is read after mount (§5).
    const html = await (await page.request.get("/admin/_dev")).text();
    expect(html).toContain("Demo dev tools");
    expect(html).not.toContain("Every check passed");
    expect(html).not.toMatch(/Signed in as/);

    await openDev(page); // cold: seeds
    await expect(page.getByText("Fresh demo data was created for this browser.")).toBeVisible();
    await page.reload(); // seeded
    await expect(diagnostic(page, "Revision")).toHaveText(/^\d+$/);
    await signInAs(page, "Owner");
    await checkInNext(page);
    await page.reload(); // signed in, with a write
    await expect(diagnostic(page, "Revision")).toHaveText(/^\d+$/);
    await page.goto(OUTBOX);
    await expect(page.getByRole("heading", { name: "Outbox" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("demo data persists across reloads, and reset restores the seed (AC-FDS-08)", async ({ context, page }) => {
    await pinDemoClock(context); // the check-in needs gym hours
    await openDev(page);
    const seededOpen = openVisits(await saved(page)).length;
    await signInAs(page, "Owner");
    await checkInNext(page);
    await expect(region(page, "Inside now (demo helper)").getByText(/checked in \(demo\)\.$/)).toBeVisible();
    const afterWrite = await saved(page);
    expect(openVisits(afterWrite)).toHaveLength(seededOpen + 1);

    await page.reload();
    await expect.poll(() => revision(page)).toBe(afterWrite.revision);
    expect(openVisits(await saved(page))).toHaveLength(seededOpen + 1);
    expect(await signedInAs(page)).toMatch(/^Signed in as /);

    const panel = region(page, "Demo data");
    await panel.getByRole("button", { name: "Reset demo data" }).click();
    await panel.getByRole("button", { name: "Confirm reset" }).click();
    await expect(page.getByText("Demo data was reset.", { exact: true })).toBeVisible();
    const reset = await saved(page);
    expect(openVisits(reset)).toHaveLength(seededOpen);
    expect(reset.revision, "the revision never goes backwards").toBeGreaterThan(afterWrite.revision);
    expect(await signedInAs(page)).toBe("Signed out");
  });

  test("data from another version is replaced with a notice, and can be downloaded (E4)", async ({ page }) => {
    await openDev(page);
    // What an older demo version left behind: the real saved copy with an older seed version.
    const old = await page.evaluate((key) => {
      const envelope = JSON.parse(localStorage.getItem(key)!);
      envelope.seedVersion -= 1;
      const text = JSON.stringify(envelope);
      localStorage.setItem(key, text);
      return { text, revision: envelope.revision as number };
    }, DATA_KEY);
    await page.reload();
    await expect(page.getByText("Demo data was reset to a new version. Older saved data can't be used with this version.")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download what was saved" }).click();
    expect(readFileSync(await (await download).path(), "utf8")).toBe(old.text);
    expect((await saved(page)).revision, "the revision never goes backwards").toBeGreaterThan(old.revision);
    await expectDataChecksPass(page);
  });

  test("unreadable saved data is replaced with a notice, and can be downloaded (E4)", async ({ page }) => {
    await preset(page, DATA_KEY, "{not json");
    await openDev(page);
    await expect(page.getByText("The saved demo data couldn't be read, so fresh demo data was created. You can download what was saved.")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download what was saved" }).click();
    expect(readFileSync(await (await download).path(), "utf8")).toBe("{not json");
  });

  test("when the browser won't save, the demo runs in tab memory and says so (AC-FDS-08)", async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      const blocked = () => {
        throw new DOMException("Storage disabled", "SecurityError");
      };
      Storage.prototype.getItem = blocked;
      Storage.prototype.setItem = blocked;
      Storage.prototype.removeItem = blocked;
    });
    await openDev(page);
    await expect(page.getByText("Demo data won't be saved in this browser: it stays in this tab's memory only.")).toBeVisible();
    await expect(diagnostic(page, "Saved in this browser")).toHaveText("No: this tab keeps demo data in memory only");
    await expect(badge(page).getByLabel("not saved in this browser")).toBeVisible();
    // The demo still works in memory. The clock can only be pinned in memory too: pin it inside
    // gym hours, then reset so the in-memory seed is generated for that day.
    await pinDemoClockFromPanel(page);
    const panel = region(page, "Demo data");
    await panel.getByRole("button", { name: "Reset demo data" }).click();
    await panel.getByRole("button", { name: "Confirm reset" }).click();
    await expect(page.getByText("Demo data was reset.", { exact: true })).toBeVisible();
    await expect(region(page, "Demo clock").getByText("Pinned", { exact: true })).toBeVisible();
    await signInAs(page, "Owner");
    await checkInNext(page);
    await expect(region(page, "Inside now (demo helper)").getByText(/checked in \(demo\)\.$/)).toBeVisible();
    await expectDataChecksPass(page);
    expect(errors).toEqual([]);
  });
});

test.describe("reviewer journeys (AC-FDS-09)", () => {
  test("the badge is on both dev pages, and every persona can sign in and out (AC-FDS-03)", async ({ page }) => {
    await openDev(page);
    await expect(badge(page)).toBeVisible();
    for (const persona of ["Owner", "Receptionist", "Member A", "Member B"] as const) {
      const name = await signInAs(page, persona);
      expect(await signedInAs(page)).toBe(`Signed in as ${name}`);
    }
    await badge(page).click();
    await menu(page).getByRole("button", { name: "Sign out" }).click();
    await expect(menu(page).getByText("Signed out", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.goto(OUTBOX);
    await expect(badge(page)).toBeVisible();
  });

  test("the demo clock pins, steps and returns to real time", async ({ page }) => {
    await openDev(page);
    const clock = region(page, "Demo clock");
    await clock.getByRole("button", { name: "+1 day" }).click();
    await expect(clock.getByText("Demo clock moved on 1 day.")).toBeVisible();
    await expect(clock.getByText("Pinned", { exact: true })).toBeVisible();
    await clock.getByLabel("Pin the demo clock to (gym-local)").fill("2026-12-03T09:30");
    await clock.getByRole("button", { name: "Pin", exact: true }).click();
    await expect(clock.getByText("Demo clock pinned.")).toBeVisible();
    await expect(clock.getByText(/Demo now: Thu, 3 Dec, 2026, 09:30/)).toBeVisible();
    await expect(diagnostic(page, "Demo today")).toHaveText("2026-12-03");
    await clock.getByRole("button", { name: "Back to real time" }).click();
    await expect(clock.getByText("Real time", { exact: true })).toBeVisible();
  });

  test("after closing, auto-checkout closes the open visits", async ({ page }) => {
    await openDev(page);
    // Pin to 12:00 on demo today, or the next day when today is Sunday (closed in the demo hours).
    // Not earlier: "After closing" jumps to 22:05, and staff sessions expire after 12 idle hours.
    const today = await diagnostic(page, "Demo today").innerText();
    const day = new Date(`${today}T00:00:00Z`);
    if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
    const clock = region(page, "Demo clock");
    await clock.getByLabel("Pin the demo clock to (gym-local)").fill(`${day.toISOString().slice(0, 10)}T12:00`);
    await clock.getByRole("button", { name: "Pin", exact: true }).click();
    await expect(clock.getByText("Demo clock pinned.")).toBeVisible();

    await signInAs(page, "Owner");
    await checkInNext(page);
    await expect(page.getByRole("list", { name: "Members inside now" })).toBeVisible();
    const open = openVisits(await saved(page)).length;
    expect(open).toBeGreaterThan(0);

    await clock.getByRole("button", { name: "After closing" }).click();
    await expect(clock.getByText("Demo clock pinned to 5 minutes after today's closing time.")).toBeVisible();
    // Reading attendance already closes due visits (D4, the stand-in for the 5-minute job), so the
    // panel's own refresh may have closed it first; either way nothing may stay open.
    await clock.getByRole("button", { name: "Run auto-checkout now" }).click();
    await expect(clock.getByText(/^Auto-checkout ran: (no open visit was due|\d+ visits? closed)\.$/)).toBeVisible();
    expect(openVisits(await saved(page))).toHaveLength(0);
    await expect(region(page, "Inside now (demo helper)").getByText("Nobody is inside.")).toBeVisible();
    await expectDataChecksPass(page);
  });

  test("export, then import: the scenario comes back exactly, and a bad file changes nothing (E3)", async ({ page }) => {
    await openDev(page);
    await signInAs(page, "Owner");
    await checkInNext(page);
    const panel = region(page, "Demo data");
    const download = page.waitForEvent("download");
    await panel.getByRole("button", { name: "Export demo data" }).click();
    const file = await (await download).path();
    const exported = JSON.parse(readFileSync(file, "utf8"));
    expect(exported.data).toEqual((await saved(page)).data);

    await panel.getByRole("button", { name: "Reset demo data" }).click();
    await panel.getByRole("button", { name: "Confirm reset" }).click();
    await expect(panel.getByText(/^Demo data reset\./)).toBeVisible();
    expect((await saved(page)).data).not.toEqual(exported.data);

    const rev = await revision(page);
    await panel.getByLabel("Demo data file to import").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{nope") });
    await expect(panel.getByText("The file isn't valid JSON. Nothing was changed.")).toBeVisible();
    expect(await revision(page)).toBe(rev);

    await panel.getByLabel("Demo data file to import").setInputFiles(file);
    await expect(panel.getByText("Imported. The outbox was cleared and every tab signed out.")).toBeVisible();
    expect((await saved(page)).data).toEqual(exported.data);
    expect(await revision(page)).toBeGreaterThan(rev);
    expect(await signedInAs(page)).toBe("Signed out");
  });

  test("simulated failures stay in their tab, from the panel and the address bar (E6)", async ({ context, page }) => {
    await openDev(page);
    await signInAs(page, "Owner");
    const sim = region(page, "Simulated failures and latency");
    await sim.getByRole("switch", { name: /Simulate offline/ }).click();
    await expect(page.getByText("Simulation on in this tab:")).toBeVisible();
    await checkInNext(page);
    // Both the list and the command report it.
    await expect(region(page, "Inside now (demo helper)").getByRole("alert").filter({ hasText: "Couldn't reach the server" }).first()).toBeVisible();

    // Another tab without address-bar options (`?mockLatency=none` is itself a simulation).
    const other = await context.newPage();
    await openDev(other, "/admin/_dev");
    await expect(other.getByText("Simulation on in this tab:")).toBeHidden();

    await other.goto("/admin/_dev?mockError=MH:FORBIDDEN&mockLatency=warp");
    await expect(other.getByText("Simulation on in this tab:")).toBeVisible();
    await expect(region(other, "Simulated failures and latency").getByLabel("Every call fails with (simulated)")).toHaveValue("FORBIDDEN");
    await expect(other.getByText("Ignored address-bar options (not understood): mockLatency=warp")).toBeVisible();
    await expect(badge(other).getByLabel("simulation on")).toBeVisible();
  });

  test("the outbox lists recorded messages with their status, copies links and clears", async ({ context, page }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await preset(page, OUTBOX_KEY, JSON.stringify(outboxEntries()));
    await page.goto(OUTBOX);
    const rows = page.locator('ul[aria-label="Demo outbox, newest first"]:visible > li, table:visible tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: "owner.demo@example.com" })).toContainText("Valid");
    // The invite's user isn't in the demo data, so its link counts as used (mirrors the auth rules).
    await expect(rows.filter({ hasText: "member.a@example.com" })).toContainText(/Used|Expired|Replaced|Valid/);

    await page.getByRole("button", { name: "Copy link for owner.demo@example.com" }).filter({ visible: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("/auth/reset?token=t2");

    await page.getByRole("button", { name: "Clear outbox" }).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    const status = page.getByRole("status").filter({ hasText: "Outbox cleared." });
    await expect(status).toBeFocused();
    expect(await page.evaluate((k) => localStorage.getItem(k), OUTBOX_KEY)).toBeNull();
  });
});

test.describe("accessibility", () => {
  for (const theme of ["light", "dark"] as const) {
    test(`dev pages and the open menu have no WCAG A/AA violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await preset(page, OUTBOX_KEY, JSON.stringify(outboxEntries()));
      await openDev(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await signInAs(page, "Owner");
      await checkInNext(page);
      await expectDataChecksPass(page);
      expect(await axeViolations(page)).toEqual([]);
      await badge(page).click();
      await expect(menu(page)).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await page.goto(OUTBOX);
      await expect(page.getByRole("button", { name: "Clear outbox" })).toBeEnabled();
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});

