import { expect, test } from "@playwright/test";

// F3.3: home §11 trainer introduction and §12 membership plans (PUBLIC-WEBSITE §3).

test("§11 introduces coaching without trainer cards and marks its claims", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section", { has: page.locator("#coaching-title") });
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("Coached, not just supervised.");
  await expect(section.locator("ol > li")).toHaveCount(3);
  await expect(section.getByRole("link", { name: /Meet the trainers/ })).toHaveAttribute("href", "/trainers");
  await expect(section.locator('[data-placeholder="coaching"]')).toBeVisible();
});

test("§12 shows four equal placeholder plans priced 'Ask at reception'", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section", { has: page.locator("#plans-title") });
  const cards = section.locator("[data-plan]");
  await expect(cards).toHaveCount(4);
  await expect(cards.getByRole("heading", { level: 3 })).toHaveText(["Monthly", "Quarterly", "Half-yearly", "Annual"]);
  await expect(section.getByText("Ask at reception")).toHaveCount(4);
  await expect(section.locator('[data-tone="inverse"]')).toHaveCount(0); // no highlighted plan until the owner picks one
  await expect(section.getByText("₹")).toHaveCount(0); // no invented prices
  await expect(section.getByRole("link", { name: "Enquire about the Quarterly plan" })).toHaveAttribute("href", "/contact?topic=membership&plan=quarterly");
  await expect(section.getByText("Payments at the gym: cash, UPI or bank transfer.")).toBeVisible();
  await expect(section.locator('[data-placeholder="plans"]')).toBeVisible();
});

test("sections 10 → 11 → 12 → 12b run in the approved order", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main section[aria-labelledby]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-labelledby")));
  const order = ["fit-title", "coaching-title", "plans-title", "community-title"].map((id) => ids.indexOf(id));
  expect(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1]))).toBe(true);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("plans and coaching are readable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#coaching-title")).toBeVisible();
    await expect(page.locator("[data-plan]").first()).toBeVisible();
  });
});
