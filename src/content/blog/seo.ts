// Blog SEO (SEO §2–4, §6): Open Graph image, `BlogPosting` JSON-LD and sitemap entries.
// Pure functions over metadata, unit tested in tests/unit/blog.test.ts. Drafts never get
// structured data or sitemap entries, in any environment.

import type { MetadataRoute } from "next";
import { siteImages } from "@/content/site/images";
import { absoluteUrl } from "@/lib/site-url";
import { categoryByName, categoriesWithPosts, publishedPosts, type PostMeta } from "./meta";

type Env = Record<string, string | undefined>;

/** The cover cropped to 1200×630 for Open Graph and Twitter cards (SEO §7: covers ≥ 1200 px). */
export function ogImage(post: PostMeta) {
  const cover = siteImages[post.cover];
  return { url: `${cover.src}?auto=format&fit=crop&w=1200&h=630&q=80`, width: 1200, height: 630, alt: cover.alt };
}

/**
 * `BlogPosting` (SEO §4) with only facts we hold: no person, rating or credential is invented.
 * The author is the organisation, as the article's metadata says. Null for drafts.
 */
export function articleJsonLd(post: PostMeta, env?: Env) {
  if (post.draft) return null;
  const org = { "@type": "Organization", name: "Mussel Hub", url: absoluteUrl("/", env) };
  const url = absoluteUrl(`/blog/${post.slug}`, env);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    image: [ogImage(post).url],
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    // Only the house byline is a known entity; any other author is left out rather than guessed
    // as a Person or an Organization.
    ...(post.author === "Mussel Hub team" && { author: org }),
    publisher: org,
    mainEntityOfPage: url,
    url,
    articleSection: post.category,
    keywords: post.tags.join(", "),
  };
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so it cannot close the tag. */
export const jsonLdString = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");

/**
 * Sitemap entries for the blog (SEO §3): published articles, the categories that have them,
 * and the index once anything is published. Drafts are never listed.
 */
export function blogSitemapEntries(all: readonly PostMeta[], env?: Env): MetadataRoute.Sitemap {
  const published = publishedPosts(all);
  if (published.length === 0) return [];
  const last = (ps: readonly PostMeta[]) => ps.map((p) => p.updated ?? p.date).toSorted().at(-1);
  return [
    { url: absoluteUrl("/blog", env), lastModified: last(published), changeFrequency: "weekly", priority: 0.6 },
    ...categoriesWithPosts(published).map((c) => ({
      url: absoluteUrl(`/blog/category/${c.slug}`, env),
      lastModified: last(published.filter((p) => p.category === c.name)),
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
    ...published.map((p) => ({
      url: absoluteUrl(`/blog/${p.slug}`, env),
      lastModified: p.updated ?? p.date,
      changeFrequency: "monthly" as const,
      priority: 0.5,
      images: [siteImages[p.cover].src],
    })),
  ];
}

export const categoryHref = (name: string) => `/blog/category/${categoryByName(name)?.slug ?? ""}`;
