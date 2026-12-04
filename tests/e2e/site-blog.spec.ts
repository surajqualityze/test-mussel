import { expect, test, type Page } from "@playwright/test";
import { anchorFixedHeader, axeViolations } from "./axe";

// F3.5b: Journal pages (PUBLIC-WEBSITE §2 Blog, SEO §2–6) [C-48]. Local builds show the three
// placeholder drafts; production behaviour (drafts 404, no sitemap entries, no JSON-LD) is
// unit-tested in tests/unit/blog.test.ts because production builds are blocked in Phase 1A.

const articles = [
  { slug: "first-four-weeks", title: "Your first four weeks of strength training", category: "Beginners" },
  { slug: "progressive-overload", title: "Progressive overload, explained", category: "Training" },
  { slug: "recovery-basics", title: "Sleep, protein and recovery: the basics", category: "Recovery" },
] as const;

/** Routes linked from the site that later milestones build (F3.5c, F4). */
const UNBUILT = ["/plans", "/free-trial", "/contact", "/login"];

function consoleErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function expectCleanPage(page: Page, errors: string[]) {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page).toHaveTitle(/· Mussel Hub$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.waitForLoadState("networkidle");
  expect(errors, errors.join("\n")).toEqual([]);
  const restore = await anchorFixedHeader(page);
  expect(await axeViolations(page)).toEqual([]);
  await restore();
}

test.describe("Journal pages", () => {
  test.use({ reducedMotion: "reduce" });

  test("/blog features the newest article and indexes the rest", async ({ page }) => {
    const errors = consoleErrors(page);
    const res = await page.goto("/blog");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle("Journal · Mussel Hub");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/blog$/);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).locator('[aria-current="page"]')).toHaveText("Journal");

    await expect(page.locator("[data-featured-post]")).toHaveAttribute("data-featured-post", "first-four-weeks");
    await expect(page.locator("#featured-title a")).toHaveAttribute("href", "/blog/first-four-weeks");
    const rows = page.locator("#more-title ~ div [data-post]");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toHaveAttribute("data-post", "progressive-overload");
    await expect(rows.nth(0)).toContainText("02");
    await expect(rows.nth(0)).toContainText("Why getting stronger means doing a little more");
    await expect(rows.nth(0).locator("time")).toHaveAttribute("datetime", "2026-12-03");

    await expect(page.getByText("Draft", { exact: true })).toHaveCount(3);
    await expect(page.locator('[data-placeholder="journal"]')).toBeVisible();
    await expectCleanPage(page, errors);
  });

  test("category links list only categories that have articles", async ({ page }) => {
    await page.goto("/blog");
    const nav = page.getByRole("navigation", { name: "Journal categories" });
    await expect(nav.getByRole("link")).toHaveText(["All articles", "Training", "Beginners", "Recovery"]);
    await expect(nav.getByRole("link", { name: "All articles" })).toHaveAttribute("aria-current", "page");
    await nav.getByRole("link", { name: "Training" }).click();
    await expect(page).toHaveURL(/\/blog\/category\/training$/);
  });

  test("a category page lists its articles with its own metadata", async ({ page }) => {
    const errors = consoleErrors(page);
    const res = await page.goto("/blog/category/training");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle("Training articles · Mussel Hub");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /lifts, sets, reps/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/blog\/category\/training$/);
    await expect(page.locator("[data-featured-post]")).toHaveAttribute("data-featured-post", "progressive-overload");
    await expect(page.getByRole("navigation", { name: "Journal categories" }).locator('[aria-current="page"]')).toHaveText("Training");
    await expectCleanPage(page, errors);
  });

  test("empty and unknown categories are 404s", async ({ page }) => {
    for (const path of ["/blog/category/nutrition", "/blog/category/gym-life", "/blog/category/strength", "/blog/category", "/blog/%E0%A4", "/programs/%ZZ"]) {
      expect((await page.goto(path))?.status(), path).toBe(404);
    }
  });

  for (const a of articles) {
    test(`/blog/${a.slug} renders the article, its metadata and navigation`, async ({ page }) => {
      const errors = consoleErrors(page);
      const res = await page.goto(`/blog/${a.slug}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveText(a.title);
      await expect(page).toHaveTitle(`${a.title} · Mussel Hub`);

      const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
      await expect(crumbs.getByRole("link")).toHaveText(["Home", "Journal", a.category]);
      await expect(crumbs.locator('[aria-current="page"]')).toHaveText(a.title);

      // Drafts say so in the page itself, and get no structured data.
      await expect(page.locator('[data-placeholder="article"]')).toContainText("coach’s review");
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);

      // SEO metadata (SEO §2).
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/blog/${a.slug}$`));
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
      await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /w=1200&h=630/);
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
      await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute("content", /^2026-12-0\d/);

      // Body, table of contents (every link lands on a heading), author, neighbours, related.
      await expect(page.locator("[data-article-body] h2")).toHaveCount(3);
      // Two copies: a sticky list from lg, a collapsible one below; only one is ever displayed.
      const hrefs = await page.locator('nav[aria-label="On this page"] a').evaluateAll((els) => els.map((e) => e.getAttribute("href")));
      expect(hrefs).toHaveLength(6);
      expect(new Set(hrefs).size).toBe(3);
      for (const href of hrefs) await expect(page.locator(`[data-article-body] h2${href}`)).toHaveCount(1);
      await expect(page.getByRole("complementary", { name: "About the author" })).toContainText("Mussel Hub team");
      await expect(page.getByRole("navigation", { name: "Newer and older articles" }).getByRole("link")).not.toHaveCount(0);
      await expect(page.locator("[data-related]")).toHaveCount(2);
      await expect(page.locator(`[data-related="${a.slug}"]`)).toHaveCount(0);
      await expect(page.locator("[data-reading-progress]")).toHaveCount(1);
      await expectCleanPage(page, errors);
    });
  }

  test("an unknown article is a 404", async ({ page }) => {
    expect((await page.goto("/blog/not-an-article"))?.status()).toBe(404);
  });

  // Regression: with Cache Components the prerendered shell used to go out first with a 200 on
  // a slug's first or concurrent requests; src/proxy.ts now answers unknown slugs before rendering.
  test("unknown slugs are 404s on first and concurrent requests", async ({ request }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const paths = ["blog", "programs", "blog/category"].flatMap((base) => [1, 2, 3].map((n) => `/${base}/new-${id}-${n}`));
    const statuses = await Promise.all([...paths, ...paths].map(async (p) => `${p} ${(await request.get(p)).status()}`));
    expect(statuses.filter((s) => !s.endsWith(" 404"))).toEqual([]);
  });

  test("a table of contents link jumps to its section", async ({ page, isMobile }) => {
    await page.goto("/blog/progressive-overload");
    if (isMobile) await page.locator("summary", { hasText: "On this page" }).click();
    await page.locator('nav[aria-label="On this page"]').filter({ visible: true }).getByRole("link", { name: "Keep a record" }).click();
    await expect(page).toHaveURL(/#keep-a-record$/);
    await expect(page.locator("#keep-a-record")).toBeInViewport();
  });
});

test("the sitemap lists no drafts", async ({ request }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  expect(xml).toContain("<urlset");
  expect(xml).not.toContain("/blog");
});

test("header, footer and home Journal links reach the blog", async ({ page, isMobile }) => {
  await page.goto("/");
  const journal = page.locator("section", { has: page.locator("#journal-title") });
  await journal.getByRole("link", { name: /All articles/ }).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.getByRole("heading", { level: 1, name: /Train smarter/ })).toBeVisible();

  await page.goto("/");
  await journal.locator('[data-post="recovery-basics"] a').click();
  await expect(page.getByRole("heading", { level: 1, name: "Sleep, protein and recovery: the basics" })).toBeVisible();

  await expect(page.locator("footer").getByRole("link", { name: "Blog", exact: true })).toHaveAttribute("href", "/blog");
  if (!isMobile) {
    await page.locator("[data-site-header]").getByRole("link", { name: "Blog", exact: true }).click();
    await expect(page).toHaveURL(/\/blog$/);
  }
});

test("every internal link on the Journal pages resolves", async ({ page, request }) => {
  const paths = ["/blog", "/blog/category/training", ...articles.map((a) => `/blog/${a.slug}`)];
  const links = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((els) => els.map((e) => e.getAttribute("href") ?? ""))) {
      links.add(href.split("#")[0]);
    }
  }
  const broken: string[] = [];
  for (const href of links) {
    if (UNBUILT.some((r) => href === r || href.startsWith(`${r}?`))) continue;
    const status = (await request.get(href)).status();
    if (status !== 200) broken.push(`${href} → ${status}`);
  }
  expect(broken).toEqual([]);
  expect(links.size).toBeGreaterThan(10);
});
