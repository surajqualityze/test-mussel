// Blog index (PUBLIC-WEBSITE §5: MDX in the repo [A-26]). Each article exports `metadata`
// [C-45]; this file lists the articles and checks their metadata at build time (./meta.ts).
// Drafts are placeholders (CONTENT-PLACEHOLDERS) and never reach a production deployment;
// local and preview builds show them so the design can be reviewed.
//
// To add an article: create ./{slug}.mdx exporting `metadata`, add one line to `articles` and
// add its slug to `articleSlugs` in ./routes.ts.

import type { MDXContent } from "mdx/types";
import { metadata as firstFourWeeks } from "./first-four-weeks.mdx";
import { metadata as progressiveOverload } from "./progressive-overload.mdx";
import { metadata as recoveryBasics } from "./recovery-basics.mdx";
import { categoriesWithPosts, parsePostMeta, visiblePosts, type PostMeta } from "./meta";
import { articleSlugs } from "./routes";

export type { BlogCategory, PostMeta } from "./meta";

type Article = { meta: PostMeta; load: () => Promise<{ default: MDXContent }> };

const articles: readonly Article[] = [
  { meta: parsePostMeta("first-four-weeks", firstFourWeeks), load: () => import("./first-four-weeks.mdx") },
  { meta: parsePostMeta("progressive-overload", progressiveOverload), load: () => import("./progressive-overload.mdx") },
  { meta: parsePostMeta("recovery-basics", recoveryBasics), load: () => import("./recovery-basics.mdx") },
];

/** Every article in the repository, drafts included (static params; pages 404 the hidden ones). */
export const allPosts: readonly PostMeta[] = articles.map((a) => a.meta);

// src/proxy.ts 404s any slug outside ./routes.ts, so the two lists must agree (fails the build).
if (allPosts.map((p) => p.slug).join() !== [...articleSlugs].join()) {
  throw new Error("src/content/blog/routes.ts `articleSlugs` must list every article in src/content/blog/index.ts, in the same order");
}

/** What a reader may see on this deployment, newest first. */
export const posts = () => visiblePosts(allPosts);

export const latestPosts = (n = 3) => posts().slice(0, n);

/** A visible article by slug, or undefined (unknown, or a draft on production). */
export const postBySlug = (slug: string) => posts().find((p) => p.slug === slug);

export const visibleCategories = () => categoriesWithPosts(posts());

export async function loadPost(slug: string): Promise<MDXContent> {
  const article = articles.find((a) => a.meta.slug === slug);
  if (!article) throw new Error(`No blog article "${slug}"`);
  return (await article.load()).default;
}
