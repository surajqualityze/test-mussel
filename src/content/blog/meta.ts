// Blog metadata checks and publishing rules, kept free of .mdx imports so they can be unit
// tested (tests/unit/blog.test.ts). The article list itself is in ./index.ts.

import { siteImages } from "@/content/site/images";

import { blogCategories } from "./routes";

export { blogCategories };

export type BlogCategory = (typeof blogCategories)[number];
export type CategoryName = BlogCategory["name"];

export const categoryByName = (name: string) => blogCategories.find((c) => c.name === name);
export const categoryBySlug = (slug: string) => blogCategories.find((c) => c.slug === slug);

export type PostMeta = {
  slug: string;
  title: string;
  description: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** ISO date of the last meaningful edit, when there was one. */
  updated?: string;
  author: string;
  category: CategoryName;
  cover: keyof typeof siteImages;
  readMinutes: number;
  tags: readonly string[];
  draft: boolean;
};

const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const isoDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Fails the build with the article's name if its metadata is incomplete. */
export function parsePostMeta(slug: string, raw: unknown): PostMeta {
  const m = (raw ?? {}) as Record<string, unknown>;
  const problems = [
    !str(m.title) && "title",
    !str(m.description) && "description",
    !isoDate(m.date) && "date (YYYY-MM-DD)",
    m.updated !== undefined && !isoDate(m.updated) && "updated (YYYY-MM-DD)",
    !str(m.author) && "author",
    !(typeof m.category === "string" && categoryByName(m.category)) && `category (one of ${blogCategories.map((c) => c.name).join(", ")})`,
    !(typeof m.cover === "string" && m.cover in siteImages) && "cover (a key of placeholders.json)",
    !(typeof m.readMinutes === "number" && m.readMinutes > 0) && "readMinutes",
    !(Array.isArray(m.tags) && m.tags.every(str)) && "tags",
    typeof m.draft !== "boolean" && "draft",
  ].filter(Boolean);
  if (problems.length) throw new Error(`Blog article "${slug}" has invalid metadata: ${problems.join(", ")}`);
  return { slug, ...(m as Omit<PostMeta, "slug">) };
}

type Env = Record<string, string | undefined>;

/** Newest first. Drafts are left out of production deployments (C-34, CONTENT-PLACEHOLDERS). */
export function visiblePosts(posts: readonly PostMeta[], env: Env = process.env): PostMeta[] {
  const production = env.VERCEL_ENV === "production";
  return posts.filter((p) => !(production && p.draft)).toSorted((a, b) => b.date.localeCompare(a.date));
}

/** Published articles only (never drafts, in any environment): sitemap and structured data. */
export function publishedPosts(posts: readonly PostMeta[]): PostMeta[] {
  return posts.filter((p) => !p.draft).toSorted((a, b) => b.date.localeCompare(a.date));
}

/** Categories that have at least one of the given articles, in the fixed order. */
export function categoriesWithPosts(posts: readonly PostMeta[]): BlogCategory[] {
  return blogCategories.filter((c) => posts.some((p) => p.category === c.name));
}

/**
 * Up to `n` other articles: same category first (SEO §6), then the newest of the rest.
 * `posts` must already be filtered to what the reader may see.
 */
export function relatedPosts(post: PostMeta, posts: readonly PostMeta[], n = 2): PostMeta[] {
  const others = posts.filter((p) => p.slug !== post.slug);
  const same = others.filter((p) => p.category === post.category);
  return [...same, ...others.filter((p) => p.category !== post.category)].slice(0, n);
}

/** Neighbours in date order: `newer` and `older` (either may be missing). */
export function adjacentPosts(post: PostMeta, posts: readonly PostMeta[]) {
  const i = posts.findIndex((p) => p.slug === post.slug);
  if (i === -1) return { newer: undefined, older: undefined };
  return { newer: posts[i - 1], older: posts[i + 1] };
}

/** URL fragment for a heading: lower case, letters and digits joined by hyphens. */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** "4 December 2026" (en-IN, the site's locale). */
export function formatPostDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
