import { expect, test } from "@playwright/test";

// F3.4: home §14 fitness blog (PUBLIC-WEBSITE §3). Local builds show the placeholder drafts
// [C-45]; production deployments hide drafts (unit-tested in tests/unit/blog.test.ts).

test("§14 shows the latest three articles, newest first, marked as drafts", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section", { has: page.locator("#journal-title") });
  const posts = section.locator("[data-post]");
  await expect(posts).toHaveCount(3);
  await expect(posts.nth(0)).toHaveAttribute("data-post", "first-four-weeks");
  await expect(posts.nth(0).getByRole("link")).toHaveAttribute("href", "/blog/first-four-weeks");
  await expect(posts.nth(0)).toContainText("Beginners");
  await expect(posts.nth(0)).toContainText("4 min read");
  await expect(section.getByText("Draft", { exact: true })).toHaveCount(3);
  await expect(section.locator('[data-placeholder="journal"]')).toBeVisible();
  await expect(section.getByRole("link", { name: /All articles/ })).toHaveAttribute("href", "/blog");
});

test("§13 transformations stays out and §14 sits between community and first day", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main section[aria-labelledby]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
  const at = (id: string) => ids.indexOf(id);
  expect(at("journal-title")).toBeGreaterThan(at("community-title"));
  expect(at("first-day-title")).toBeGreaterThan(at("journal-title"));
  await expect(page.getByText(/testimonial|transformation/i)).toHaveCount(0);
});
