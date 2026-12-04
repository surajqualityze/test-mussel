import { createElement, Fragment, type ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { collectHeadings } from "@/content/blog/headings";
import {
  adjacentPosts,
  blogCategories,
  categoriesWithPosts,
  formatPostDate,
  headingId,
  parsePostMeta,
  publishedPosts,
  relatedPosts,
  visiblePosts,
  type CategoryName,
  type PostMeta,
} from "@/content/blog/meta";
import { articleJsonLd, blogSitemapEntries, jsonLdString, ogImage } from "@/content/blog/seo";
import { siteUrl } from "@/lib/site-url";

const post = (slug: string, date: string, draft: boolean, category: CategoryName = "Training"): PostMeta => ({
  slug, title: slug, description: "d", date, author: "Mussel Hub team", category, cover: "blogOverload", readMinutes: 3, tags: [], draft,
});

describe("blog index (A-26, C-45)", () => {
  const posts = [post("old", "2026-01-01", false), post("draft", "2026-03-01", true), post("new", "2026-02-01", false)];

  it("lists newest first and keeps drafts in local and preview builds", () => {
    expect(visiblePosts(posts, {}).map((p) => p.slug)).toEqual(["draft", "new", "old"]);
    expect(visiblePosts(posts, { VERCEL_ENV: "preview" }).map((p) => p.slug)).toEqual(["draft", "new", "old"]);
  });

  it("never shows a draft on a production deployment", () => {
    expect(visiblePosts(posts, { VERCEL_ENV: "production" }).map((p) => p.slug)).toEqual(["new", "old"]);
  });

  it("rejects incomplete metadata with the article's name", () => {
    expect(() => parsePostMeta("broken", { title: "x", draft: "yes" })).toThrow(/"broken".*description.*draft/);
    expect(() => parsePostMeta("bad-cover", { ...post("x", "2026-01-01", false), cover: "nope" })).toThrow(/cover/);
  });
});

describe("blog categories and navigation (C-48)", () => {
  it("only accepts the five SEO §6 categories", () => {
    expect(blogCategories.map((c) => c.slug)).toEqual(["training", "nutrition", "beginners", "recovery", "gym-life"]);
    expect(() => parsePostMeta("x", { ...post("x", "2026-01-01", false), category: "Strength" })).toThrow(/category \(one of Training/);
    expect(() => parsePostMeta("x", { ...post("x", "2026-01-01", false), updated: "soon" })).toThrow(/updated/);
  });

  it("lists only categories that have articles, in the fixed order", () => {
    const list = [post("a", "2026-01-01", false, "Recovery"), post("b", "2026-01-02", false, "Beginners")];
    expect(categoriesWithPosts(list).map((c) => c.name)).toEqual(["Beginners", "Recovery"]);
    expect(categoriesWithPosts([])).toEqual([]);
  });

  it("relates the same category first, then the newest others, never itself", () => {
    const list = visiblePosts([
      post("a", "2026-01-04", false, "Training"),
      post("b", "2026-01-03", false, "Recovery"),
      post("c", "2026-01-02", false, "Training"),
      post("d", "2026-01-01", false, "Nutrition"),
    ], {});
    expect(relatedPosts(list[3], list).map((p) => p.slug)).toEqual(["a", "b"]);
    expect(relatedPosts(list[0], list).map((p) => p.slug)).toEqual(["c", "b"]);
  });

  it("finds newer and older neighbours", () => {
    const list = visiblePosts([post("a", "2026-01-03", false), post("b", "2026-01-02", false), post("c", "2026-01-01", false)], {});
    expect(adjacentPosts(list[0], list)).toEqual({ newer: undefined, older: list[1] });
    expect(adjacentPosts(list[1], list)).toEqual({ newer: list[0], older: list[2] });
  });

  it("builds the table of contents from the article's h2 elements", () => {
    const H2 = ({ children }: { children?: ReactNode }) => createElement("h2", null, children);
    const tree = createElement(
      Fragment,
      null,
      createElement("p", null, "intro"),
      createElement(H2, null, "Weeks one and two: learn the shapes"),
      createElement("h3", null, "small"),
      createElement(H2, null, "What ", createElement("strong", null, "to"), " expect"),
    );
    expect(collectHeadings(tree, H2)).toEqual([
      { id: "weeks-one-and-two-learn-the-shapes", text: "Weeks one and two: learn the shapes" },
      { id: "what-to-expect", text: "What to expect" },
    ]);
    expect(headingId("Know when to hold")).toBe("know-when-to-hold");
  });

  it("formats dates in the site's locale", () => {
    expect(formatPostDate("2026-12-04")).toBe("4 December 2026");
  });
});

describe("blog SEO (SEO §2–4)", () => {
  const env = { NEXT_PUBLIC_SITE_URL: "https://example.test/" };

  it("resolves the site URL from config, then Vercel, then localhost", () => {
    expect(siteUrl(env)).toBe("https://example.test");
    expect(siteUrl({ VERCEL_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });

  it("never uses localhost or a deployment URL on production", () => {
    const prod = { VERCEL_ENV: "production", VERCEL_URL: "mussel-abc.vercel.app" };
    expect(() => siteUrl(prod)).toThrow(/NEXT_PUBLIC_SITE_URL/);
    expect(() => siteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toThrow();
    expect(() => siteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "https://mussel-abc.vercel.app" })).toThrow();
    expect(() => siteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "not a url" })).toThrow();
    expect(siteUrl({ ...prod, NEXT_PUBLIC_SITE_URL: "https://musselhub.example/" })).toBe("https://musselhub.example");
  });

  it("gives drafts no structured data", () => {
    expect(articleJsonLd(post("d", "2026-01-01", true), env)).toBeNull();
  });

  it("describes a published article with verified facts only", () => {
    const ld = articleJsonLd({ ...post("p", "2026-01-01", false), updated: "2026-02-01" }, env)!;
    expect(ld).toMatchObject({
      "@type": "BlogPosting",
      headline: "p",
      datePublished: "2026-01-01",
      dateModified: "2026-02-01",
      author: { "@type": "Organization", name: "Mussel Hub" },
      publisher: { "@type": "Organization", name: "Mussel Hub" },
      url: "https://example.test/blog/p",
    });
    expect(JSON.stringify(ld)).not.toMatch(/rating|review|Person/i);
    expect(articleJsonLd({ ...post("q", "2026-01-01", false), author: "A. Coach" }, env)).not.toHaveProperty("author");
    expect(jsonLdString({ a: "</script>" })).not.toContain("</script>");
  });

  it("crops the cover to 1200×630 for social cards", () => {
    expect(ogImage(post("p", "2026-01-01", false))).toMatchObject({ width: 1200, height: 630, url: expect.stringContaining("w=1200&h=630") });
  });

  it("lists only published articles in the sitemap", () => {
    expect(blogSitemapEntries([post("d", "2026-01-01", true)], env)).toEqual([]);
    const urls = blogSitemapEntries([post("d", "2026-03-01", true, "Recovery"), post("p", "2026-01-01", false)], env).map((e) => e.url);
    expect(urls).toEqual(["https://example.test/blog", "https://example.test/blog/category/training", "https://example.test/blog/p"]);
  });

  it("published means not a draft, whatever the environment", () => {
    expect(publishedPosts([post("d", "2026-01-01", true), post("p", "2026-01-01", false)]).map((p) => p.slug)).toEqual(["p"]);
  });
});
