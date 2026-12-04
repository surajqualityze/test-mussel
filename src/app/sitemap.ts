import type { MetadataRoute } from "next";
import { allPosts } from "@/content/blog";
import { blogSitemapEntries } from "@/content/blog/seo";

// Sitemap (SEO §3). F3.5b adds the blog: published articles, their categories and the index;
// drafts are never listed [C-48]. F3.5d adds the static pages and programs, plus robots.ts.
// The whole site stays noindex until L1 [C-46].
export default function sitemap(): MetadataRoute.Sitemap {
  return blogSitemapEntries(allPosts);
}
