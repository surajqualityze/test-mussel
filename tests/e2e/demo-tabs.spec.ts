import { expect, test } from "@playwright/test";
import { checkInNext, collectErrors, diagnostic, expectDataChecksPass, openDev, openVisits, pinDemoClock, pinDemoClockFromPanel, region, revision, saved, signedInAs, signInAs } from "./demo";

// Two tabs of one browser (one Playwright context: shared localStorage, storage events and
// BroadcastChannel), as a reviewer would have them (FRONTEND-DATA-STRATEGY §4, C-57).

test.describe("two tabs", () => {
  // Check-ins need gym hours: every test starts on the pinned demo clock (DEMO_NOW).
  test.beforeEach(async ({ context }) => pinDemoClock(context));

  test("a sign-in, a clock change and a data change in one tab show in the other", async ({ context, page: a }) => {
    const errors = collectErrors(a);
    await openDev(a);
    const b = await context.newPage();
    errors.push(...collectErrors(b));
    await openDev(b);

    const owner = await signInAs(a, "Owner");
    await expect.poll(() => signedInAs(b)).toBe(`Signed in as ${owner}`);

    // The check-in runs on the pinned demo clock, inside gym hours, before the clock goes back to real time.
    await checkInNext(a);
    const checkedIn = (await region(a, "Inside now (demo helper)").getByText(/checked in \(demo\)\.$/).innerText()).replace(/ checked in \(demo\)\.$/, "");
    await expect.poll(() => revision(b)).toBe(await revision(a));
    await expect(b.getByRole("list", { name: "Members inside now" })).toContainText(checkedIn);

    const clockB = region(b, "Demo clock");
    const demoNowB = () => clockB.getByText(/^Demo now:/).innerText();
    const before = await demoNowB();
    await region(a, "Demo clock").getByRole("button", { name: "+1 hour" }).click();
    await expect.poll(demoNowB).not.toBe(before);
    await expect(clockB.getByText("Pinned", { exact: true })).toBeVisible();
    await region(a, "Demo clock").getByRole("button", { name: "Back to real time" }).click();
    await expect(clockB.getByText("Real time", { exact: true })).toBeVisible();
    // Pinned again from tab A, with the panel's own control.
    await pinDemoClockFromPanel(a);
    await expect(clockB.getByText("Pinned", { exact: true })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("a reset in one tab signs the other out and tells it the data was replaced (E2)", async ({ context, page: a }) => {
    await openDev(a);
    await signInAs(a, "Owner");
    const b = await context.newPage();
    await openDev(b);
    await checkInNext(b);

    const panel = region(a, "Demo data");
    await panel.getByRole("button", { name: "Reset demo data" }).click();
    await panel.getByRole("button", { name: "Confirm reset" }).click();
    await expect(panel.getByText(/^Demo data reset\./)).toBeVisible();

    await expect(b.getByText("Demo data was replaced in another tab (reset, import or cleared storage). This tab now shows what is saved.")).toBeVisible();
    await expect.poll(() => revision(b)).toBe(await revision(a));
    expect(await signedInAs(b)).toBe("Signed out");
  });
});

test.describe("simultaneous writes (C-57 E8)", () => {
  test.beforeEach(async ({ context }) => pinDemoClock(context)); // check-ins need gym hours
  // Accepted limitation: two tabs saving at nearly the same moment can lose one update. What must
  // never happen is corruption: every saved copy passes every record, integrity and business check.
  test("writes from two tabs at the same moment never corrupt the data", async ({ context, page: a }) => {
    const errors = collectErrors(a);
    await openDev(a);
    await signInAs(a, "Owner");
    const b = await context.newPage();
    errors.push(...collectErrors(b));
    await openDev(b);

    const before = await saved(a);
    const ROUNDS = 6;
    for (let i = 0; i < ROUNDS; i++) {
      // Both tabs press at once; Playwright sends the two clicks without waiting for either.
      await Promise.all([checkInNext(a), checkInNext(b)]);
      await Promise.all(
        [a, b].map((p) => expect(region(p, "Inside now (demo helper)").getByRole("button", { name: "Check in next member" })).toBeEnabled()),
      );
    }

    // Both tabs settle on the same saved copy.
    await expect.poll(async () => (await revision(a)) === (await revision(b))).toBe(true);
    const after = await saved(a);
    expect(await revision(a)).toBe(after.revision);
    expect(after.revision).toBeGreaterThan(before.revision);

    // No corruption: every check passes in both tabs, and no member has two open visits.
    await expectDataChecksPass(a);
    await expectDataChecksPass(b);
    const open = openVisits(after);
    expect(new Set(open.map((s) => s.memberId)).size, "one open visit per member").toBe(open.length);

    // Some check-ins may be lost or refused as a repeat scan (accepted); at least one per round lands.
    const added = open.length - openVisits(before).length;
    test.info().annotations.push({ type: "E8", description: `${ROUNDS} rounds of 2 simultaneous check-ins: ${added} visits saved, revision ${before.revision} → ${after.revision}` });
    expect(added).toBeGreaterThanOrEqual(1);
    expect(added).toBeLessThanOrEqual(ROUNDS * 2);
    await expect(diagnostic(a, "Saved in this browser")).toHaveText("Yes");
    expect(errors).toEqual([]);
  });
});
