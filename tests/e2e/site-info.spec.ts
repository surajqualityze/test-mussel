import { expect, test, type Page } from "@playwright/test";
import { anchorFixedHeader, axeViolations } from "./axe";

// Web · 01 Informational, 02 Support and 03 Legal & policy (Figma 190:7171–7173).
// Figma comparisons and every frame's status: docs/qa/PUBLIC-WEBSITE-AND-SHARED-STATES-IMPLEMENTATION.md.

const PAGES = [
  ["/about", "Gym software that stays out of the way.", "About"],
  ["/contact", "Get in touch.", "Contact Us"],
  ["/safety", "Train safely.", "Safety Guidelines"],
  ["/help", "How can we help?", "Help Center"],
  ["/faqs", "Frequently asked questions", "FAQs"],
  ["/report", "Report a problem", "Report a Problem"],
  ["/feedback", "Share your feedback", "Feedback"],
  ["/privacy", "Privacy Policy", "Privacy Policy"],
  ["/terms", "Terms & Conditions", "Terms & Conditions"],
  ["/cookies", "Cookie Policy", "Cookie Policy"],
  ["/membership-policy", "Membership Policy", "Membership Policy"],
  ["/refund-policy", "Cancellation & Refund Policy", "Cancellation & Refund Policy"],
  ["/acceptable-use", "Acceptable Use Policy", "Acceptable Use Policy"],
] as const;
const LEGAL = PAGES.slice(7).map(([path]) => path);

const headingLevels = (page: Page) => page.locator("h1, h2, h3, h4").evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => Number(e.tagName[1])));

test.describe("each page", () => {
  test.use({ reducedMotion: "reduce" });

  for (const [path, h1, title] of PAGES) {
    test(`${path} opens directly, in order, with no errors or axe violations`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page).toHaveTitle(`${title} · MuscleHub`);
      await expect(page.locator("h1")).toHaveText([h1]);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      const levels = await headingLevels(page);
      levels.forEach((l, i) => expect(l - (levels[i - 1] ?? 0), `heading ${i} of ${levels}`).toBeLessThanOrEqual(1));
      await page.waitForLoadState("networkidle");
      expect(errors, errors.join("\n")).toEqual([]);
      const restore = await anchorFixedHeader(page);
      expect(await axeViolations(page)).toEqual([]);
      await restore();
    });
  }
});

test("every internal link on the public pages resolves, and none leads to a page without a design", async ({ page, request }) => {
  const links = new Map<string, string>();
  for (const path of ["/", "/facilities", "/programs", "/programs/strength", "/trainers", "/no-such-page", "/errors/403", ...PAGES.map(([p]) => p)]) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"], a[href^="#"]').evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).href))) links.set(href, path);
  }
  const paths = [...new Set([...links.keys()].map((h) => new URL(h).pathname))];
  expect(paths).not.toContain("/plans");
  expect(paths).not.toContain("/free-trial");
  const statuses = await Promise.all(paths.map(async (p) => [p, (await request.get(p)).status()] as const));
  expect(statuses.filter(([p, s]) => s !== 200 && p !== "/no-such-page")).toEqual([]);

  // Links into a page land on something that exists.
  const targets = [...links].map(([h, from]) => ({ url: new URL(h), from })).filter(({ url }) => url.hash && url.pathname !== "/no-such-page");
  for (const p of new Set(targets.map((t) => t.url.pathname))) {
    await page.goto(p);
    for (const t of targets.filter((x) => x.url.pathname === p)) {
      await expect(page.locator(`[id="${t.url.hash.slice(1)}"]`), `${t.from} → ${p}${t.url.hash}`).toHaveCount(1);
    }
  }
});

test("Plans opens the plans on the home page", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("link", { name: "View plans" }).click();
  await expect(page).toHaveURL(/\/#plans$/);
  await page.waitForLoadState("networkidle"); // the pinned zones row lengthens the page on desktop
  await expect(page.locator("#plans-title")).toBeInViewport();
});

test("a link straight to the plans keeps them in view while the page above sets up", async ({ page }) => {
  await page.goto("/#plans");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#plans-title")).toBeInViewport();
});

test.describe("contact form", () => {
  test("the trial and plan links arrive with their subject filled in", async ({ page }) => {
    await page.goto("/contact?topic=free-trial");
    await expect(page.getByLabel("Subject")).toHaveValue("Free trial day");
    await page.goto("/contact?topic=membership&plan=quarterly");
    await expect(page.getByLabel("Subject")).toHaveValue("Membership question");
    await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue("I’d like to know more about the Quarterly plan.");
    await page.goto("/contact?topic=constructor&plan=nope");
    await expect(page.getByLabel("Subject")).toHaveValue("Membership question");
    await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue("");
  });

  test("checks the fields, then says plainly that nothing was sent", async ({ page }) => {
    await page.goto("/contact");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("[data-demo-form]")).toBeVisible();
    await page.getByRole("button", { name: "Send message" }).click();
    const name = page.getByLabel("Name");
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("Enter your name.");
    await name.fill("Sara Shah");
    await expect(name).not.toHaveAttribute("aria-invalid");
    const mail = page.getByLabel("Email", { exact: true });
    await mail.fill("sara");
    await page.getByRole("textbox", { name: "Message" }).fill("Hello");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(mail).toBeFocused();
    await mail.fill("sara@example.com");

    const requests: string[] = [];
    page.on("request", (r) => r.method() !== "GET" && requests.push(r.url()));
    await page.getByRole("button", { name: "Send message" }).click();
    const heading = page.getByRole("heading", { level: 1, name: "Your message wasn’t sent" });
    await expect(heading).toBeFocused();
    await expect(page.getByText("Demo: no message is sent or saved.")).toBeVisible();
    expect(requests).toEqual([]);
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/sara/i);
    expect(page.url()).not.toMatch(/sara/i);

    await page.getByRole("button", { name: "Send another message" }).click();
    await expect(page.getByLabel("Name")).toHaveValue("");
  });
});

test("the problem report checks its fields and attachment, and is not sent", async ({ page }) => {
  await page.goto("/report");
  await page.waitForLoadState("networkidle");
  const send = page.getByRole("button", { name: "Send report" });
  await send.click();
  await expect(page.getByLabel("What happened?")).toBeFocused();
  await page.getByLabel("What happened?").fill("The code did not refresh.");
  await page.getByLabel("Email for follow-up").fill("sara@example.com");
  const file = page.getByLabel("Attachment (optional)");
  await file.setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") });
  await send.click();
  await expect(page.getByText("Choose a PNG or JPG image.")).toBeVisible();
  await file.setInputFiles({ name: "screen.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await expect(page.getByText("screen.png")).toBeVisible();
  await expect(page.getByText("Choose a PNG or JPG image.")).toHaveCount(0);
  await send.click();
  await expect(page.getByRole("heading", { level: 1, name: "Your report wasn’t sent" })).toBeFocused();
  await expect(page.getByRole("link", { name: "Back to Help Center" })).toHaveAttribute("href", "/help");
});

test("feedback needs a rating, which the keyboard can set, and is not sent", async ({ page }) => {
  await page.goto("/feedback");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Your feedback").fill("More kettlebells");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("radio", { name: "1, poor" })).toBeFocused();
  await expect(page.getByRole("group", { name: "How would you rate MuscleHub?" })).toHaveAccessibleDescription("Choose a rating from 1 to 5.");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "2" })).toBeChecked();
  await expect(page.getByText("Choose a rating from 1 to 5.")).toHaveCount(0);
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your feedback wasn’t sent" })).toBeFocused();
});

test("Help Center search filters topics and questions, and recovers from no results", async ({ page }) => {
  await page.goto("/help");
  await page.waitForLoadState("networkidle");
  const search = page.getByRole("searchbox", { name: "Search help articles" });
  await search.fill("scanner");
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveText(["Front desk & scanner", "Still need help?"]);
  await search.fill("zzz");
  await expect(page.getByRole("heading", { name: "No results for “zzz”" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(page.getByRole("link", { name: /^Browse / })).toHaveCount(6);
  await expect(page.getByText("Guide not published yet")).toHaveCount(2);
  await search.fill("facial");
  await page.getByRole("link", { name: "Does MuscleHub use facial recognition?" }).click();
  await expect(page).toHaveURL(/\/faqs#facial-recognition$/);
  await expect(page.locator("#facial-recognition p")).toBeVisible();
});

test("FAQs open and close with the keyboard, first one open, and open from a link", async ({ page }) => {
  await page.goto("/faqs");
  await expect(page.locator("details")).toHaveCount(10);
  await expect(page.locator("details[open]")).toHaveCount(1);
  await expect(page.locator("#account p")).toBeVisible();
  const summary = page.locator("#screenshot summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#screenshot p")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#screenshot p")).toBeHidden();
  await page.goto("/faqs#freeze-cancel");
  await expect(page.locator("#freeze-cancel").getByRole("link")).toHaveText(["Membership Policy", "Cancellation & Refund Policy"]);
  await expect(page.locator("#freeze-cancel p")).toBeInViewport();
});

for (const path of LEGAL) {
  test(`${path} is marked as a draft and its contents list works`, async ({ page, isMobile }) => {
    await page.goto(path);
    await expect(page.locator('[data-placeholder="legal"]')).toContainText("Draft for legal review");
    if (isMobile) await page.locator("summary", { hasText: "On this page" }).click();
    const links = page.getByRole("navigation", { name: "On this page" }).filter({ visible: true }).getByRole("link");
    const sections = page.locator("article h2");
    expect(await links.allTextContents()).toEqual(await sections.allTextContents());
    await links.nth(2).click();
    await expect(sections.nth(2)).toBeInViewport();
    expect(new URL(page.url()).hash).toBe(`#${await sections.nth(2).getAttribute("id")}`);
    if (!isMobile) await expect(links.nth(2)).toHaveAttribute("aria-current", "location");
  });
}

test("the mobile menu reaches the pages and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu is for phones and tablets.");
  await page.goto("/about");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Open menu" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu.getByRole("link", { name: "Plans" })).toHaveAttribute("href", "/#plans");
  await menu.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(menu).toHaveCount(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("FAQs, legal pages and topics are readable, and a form never puts data in the address", async ({ page }) => {
    await page.goto("/faqs");
    await page.locator("#data summary").click();
    await expect(page.locator("#data p")).toBeVisible();
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "11. Contact" })).toBeVisible();
    await page.goto("/contact");
    await page.getByLabel("Name").fill("Sara");
    await page.getByRole("button", { name: "Send message" }).click();
    expect(page.url()).toMatch(/\/contact$/);
  });
});

test.describe("responsive", () => {
  test.use({ reducedMotion: "reduce" });
  const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];

  for (const path of ["/", "/facilities", "/programs", "/programs/strength", "/trainers", "/blog", ...PAGES.map(([p]) => p), "/no-such-page", ...["401", "403", "500", "503", "offline", "session-expired"].map((s) => `/errors/${s}`)]) {
    test(`${path} fits every width`, async ({ page, isMobile }) => {
      test.skip(isMobile, "Sets its own widths.");
      await page.goto(path);
      const problems: string[] = [];
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        // Measure the layout of this width, not a frame still being laid out for the last one.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        expect(await page.evaluate(() => window.innerWidth)).toBe(width);
        problems.push(
          ...(await page.evaluate((w) => {
            const out: string[] = [];
            const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
            if (over > 0) out.push(`${w}: page scrolls sideways by ${over}`);
            for (const el of document.querySelectorAll<HTMLElement>("h1, h2, h3, p, dd, summary, a, button, input, select, textarea")) {
              const r = el.getBoundingClientRect();
              if (!r.width || getComputedStyle(el).position === "absolute" || el.closest("[aria-hidden]")) continue;
              // Carousels are meant to run off the edge: the visitor swipes them.
              let scroller = el.parentElement;
              while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowX)) scroller = scroller.parentElement;
              if (scroller) continue;
              if (r.left < -0.5 || r.right > w + 0.5) out.push(`${w}: ${el.tagName} "${el.textContent?.slice(0, 30)}" is cut off`);
              // WCAG 2.2 target size: 24 px, except links inside a sentence.
              const control = el.matches("button, input:not([type=file]), select, textarea, summary") || (el.matches("a") && getComputedStyle(el).display.includes("flex"));
              if (control && r.height < 24) out.push(`${w}: ${el.tagName} "${el.textContent?.slice(0, 30)}" is ${r.height} px high`);
            }
            return out;
          }, width)),
        );
      }
      expect(problems).toEqual([]);
    });
  }
});
