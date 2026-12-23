import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

export const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Violations as "rule: target, target" lines, so a failing assertion names what broke. The one
 * exception: colour contrast inside a `[data-logotype]` brand mark, which WCAG 1.4.3 exempts ("text
 * that is part of a logo or brand name") and axe cannot recognise. Every other rule still applies
 * to it, and nothing else is skipped.
 */
export async function axeViolations(page: Page, configure: (b: AxeBuilder) => AxeBuilder = (b) => b) {
  const result = await configure(new AxeBuilder({ page }).withTags(WCAG_TAGS)).analyze();
  const lines: string[] = [];
  for (const v of result.violations) {
    const nodes = [];
    for (const n of v.nodes) {
      const selector = n.target.at(-1);
      const logotype =
        v.id === "color-contrast" &&
        typeof selector === "string" &&
        (await page.evaluate((s) => !!document.querySelector(s)?.closest("[data-logotype]"), selector));
      if (!logotype) nodes.push(n.target);
    }
    if (nodes.length) lines.push(`${v.id}: ${nodes.join(", ")}`);
  }
  return lines;
}

/**
 * axe-core limitation (4.14, checked in `getGrid`/`getRectStack`): every `position: fixed`
 * element goes on one grid anchored to `<html>`, and its background is read from whatever sits
 * at the centre of the whole document, not from what is actually behind it. On a long page the
 * site header's white-on-hero text is then measured against an unrelated section in the middle
 * of the page: it passes or fails by luck (it passed in F3.1–F3.2 only because the centre
 * happened to be a black band).
 *
 * Workaround that keeps the check strict: for the scan, re-anchor the header as
 * `position: absolute` at the current scroll offset. It occupies exactly the same pixels, with
 * the same colours and the same elements beneath it, so axe measures it against its real
 * backdrop. Nothing is excluded, hidden or relaxed. Returns a function that restores it.
 */
export async function anchorFixedHeader(page: Page) {
  await page.evaluate(() => {
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    if (!header) throw new Error("No [data-site-header] on the page");
    header.style.position = "absolute";
    header.style.top = `${window.scrollY}px`;
  });
  return () =>
    page.evaluate(() => {
      const header = document.querySelector<HTMLElement>("[data-site-header]");
      header?.style.removeProperty("position");
      header?.style.removeProperty("top");
    });
}

export type BackdropContrast = { name: string; ratio: number; required: number };

/**
 * Text over a photo is something axe cannot judge (it reports "needs review"), so this measures
 * it directly, strictly: hide the header (opacity 0, which no descendant can override),
 * screenshot what is behind it, and for each text item compute WCAG 2.x contrast against EVERY backdrop pixel inside its box (translucent text blended
 * in, as painted) and keep the worst. Required: 4.5:1, or 3:1 for large text (≥ 24 px, or ≥ 18.66 px
 * bold). Decoding happens in the page (canvas), so no image library is needed.
 */
export async function headerBackdropContrast(page: Page): Promise<BackdropContrast[]> {
  const targets = await page.evaluate(() => {
    const header = document.querySelector<HTMLElement>("[data-site-header]")!;
    const items = [
      ...header.querySelectorAll<HTMLElement>('a[aria-label="MuscleHub home"] span:last-child, nav[aria-label="Primary"] a, a[href="/login"]'),
    ].filter((el) => el.getClientRects().length > 0 && el.offsetParent !== null);
    return items.map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      const bold = Number(cs.fontWeight) >= 700;
      return {
        name: (el.textContent ?? "").trim() || el.getAttribute("aria-label") || el.tagName,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        color: cs.color,
        required: size >= 24 || (bold && size >= 18.66) ? 3 : 4.5,
      };
    });
  });
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-site-header]")!.style.setProperty("opacity", "0"));
  const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
  await page.evaluate(() => document.querySelector<HTMLElement>("[data-site-header]")!.style.removeProperty("opacity"));

  return page.evaluate(
    async ({ png, targets }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const scale = img.width / window.innerWidth;
      const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      return targets.map((t) => {
        // Computed colours can be oklch(); let the canvas convert them to sRGB.
        const probe = document.createElement("canvas").getContext("2d")!;
        probe.fillStyle = t.color;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b, a255] = probe.getImageData(0, 0, 1, 1).data;
        const a = a255 / 255;
        const data = ctx.getImageData(t.rect.x * scale, t.rect.y * scale, Math.max(1, t.rect.w * scale), Math.max(1, t.rect.h * scale)).data;
        // Every backdrop pixel counts; the reported ratio is the worst one. Translucent text is
        // blended into each pixel first, as the browser paints it.
        let ratio = Infinity;
        for (let i = 0; i < data.length; i += 4) {
          const bg = lum(data[i], data[i + 1], data[i + 2]);
          const fg = lum(r * a + data[i] * (1 - a), g * a + data[i + 1] * (1 - a), b * a + data[i + 2] * (1 - a));
          ratio = Math.min(ratio, (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05));
        }
        return { name: t.name, ratio: Math.round(ratio * 100) / 100, required: t.required };
      });
    },
    { png, targets },
  );
}
