import { expect, test, type Page } from "@playwright/test";

// The public website never loads the browser demo (C-57 E5, E7; C-37). On every public page: no
// script the page loads carries the mock-runtime marker or the demo password, there is no "Demo
// data" badge, and nothing is written to demo storage. The dev page is the positive control: the
// same checks must find all three there, or the checks are blind.
// The import graph and lint rules behind this are unit-tested in tests/unit/website-boundary.test.ts.

const PUBLIC = [
  "/",
  "/about",
  "/facilities",
  "/programs",
  "/programs/strength",
  "/trainers",
  "/contact",
  "/safety",
  "/help",
  "/faqs",
  "/report",
  "/feedback",
  "/privacy",
  "/terms",
  "/cookies",
  "/membership-policy",
  "/refund-policy",
  "/acceptable-use",
  "/blog",
  "/blog/first-four-weeks",
  "/blog/category/training",
] as const;

const MARKER = "MH_MOCK_RUNTIME";
const DEMO_PASSWORD = "demo-password";
const DEMO_STORAGE = "musclehub:demo:";

interface Loaded {
  scripts: number;
  /** Script URLs whose source contains each needle. */
  found: { marker: string[]; password: string[] };
  badge: number;
  demoKeys: string[];
}

/** Loads a page, reads the source of every script it loaded, and looks for demo traces. */
async function inspect(page: Page, path: string): Promise<Loaded> {
  const bodies: Promise<{ url: string; text: string }>[] = [];
  page.on("response", (res) => {
    if (res.request().resourceType() === "script" && res.ok()) bodies.push(res.text().then((text) => ({ url: res.url(), text }), () => ({ url: res.url(), text: "" })));
  });
  const res = await page.goto(path);
  expect(res?.status(), path).toBe(200);
  await page.waitForLoadState("networkidle");
  // Inline scripts (the RSC payload) count too.
  const inline = await page.locator("script:not([src])").evaluateAll((els) => els.map((e) => e.textContent ?? "").join("\n"));
  const scripts = [...(await Promise.all(bodies)), { url: `${path} (inline)`, text: inline }];
  const having = (needle: string) => scripts.filter((s) => s.text.includes(needle)).map((s) => s.url);
  return {
    scripts: scripts.length,
    found: { marker: having(MARKER), password: having(DEMO_PASSWORD) },
    badge: await page.getByRole("button", { name: /demo data/i }).count(),
    demoKeys: await page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)), DEMO_STORAGE),
  };
}

test.describe("public website boundary", () => {
  for (const path of PUBLIC) {
    test(`${path} loads no demo code, badge or demo data`, async ({ page }) => {
      const loaded = await inspect(page, path);
      expect(loaded.scripts, "scripts were read").toBeGreaterThan(1);
      expect(loaded.found.marker, "scripts with the mock-runtime marker").toEqual([]);
      expect(loaded.found.password, "scripts with the demo password").toEqual([]);
      expect(loaded.badge, "Demo data badge").toBe(0);
      expect(loaded.demoKeys, "demo storage written").toEqual([]);
    });
  }

  test("positive control: the dev page trips every check", async ({ page }) => {
    const loaded = await inspect(page, "/admin/_dev");
    expect(loaded.found.marker.length, "marker found in the dev page's scripts").toBeGreaterThan(0);
    expect(loaded.found.password.length, "demo password found in the dev page's scripts").toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "Demo data: open demo menu" })).toBeVisible();
    await expect.poll(() => page.evaluate((prefix) => Object.keys(localStorage).filter((k) => k.startsWith(prefix)).length, DEMO_STORAGE)).toBeGreaterThan(0);
  });
});
