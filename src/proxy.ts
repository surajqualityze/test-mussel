import { NextResponse, type NextRequest } from "next/server";
import { articleSlugs, blogCategories } from "@/content/blog/routes";
import { programs } from "@/content/site/programs";
import { errorRoutes } from "@/content/site/system-states";

// Real 404s for unknown slugs on the website's dynamic routes (SEO: no "soft 404s").
// With Cache Components the prerendered shell is sent first with a 200, so a `notFound()` in
// the page for a slug outside generateStaticParams can only stream the not-found UI (Next.js
// docs, loading.md § Status codes). The documented fix is to check the slug here, before
// rendering. Known slugs pass through untouched; drafts on production are already static 404s.
const known: Record<string, ReadonlySet<string>> = {
  programs: new Set(programs.map((p) => p.slug)),
  blog: new Set(articleSlugs),
  category: new Set(blogCategories.map((c) => c.slug)),
  errors: new Set(Object.keys(errorRoutes)),
};

/** True when the path names a page that exists (or is a static 404 built from a known slug). */
export function isKnownPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  // `/blog/category` alone matches `/blog/:slug`; it is no page, so it has no slug to accept.
  const [section, raw] = parts[0] === "blog" && parts[1] === "category" ? ["category", parts[2]] : [parts[0], parts[1]];
  if (!raw) return false;
  let slug: string;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return false; // Malformed percent-encoding (e.g. `%ZZ`) would otherwise throw a 500.
  }
  return known[section]?.has(slug) ?? false;
}

export function proxy(request: NextRequest) {
  if (!isKnownPath(request.nextUrl.pathname)) {
    // A path no route matches: Next.js renders the not-found page with a 404 status.
    return NextResponse.rewrite(new URL("/_unknown", request.url));
  }
}

export const config = {
  matcher: ["/programs/:slug", "/blog/:slug", "/blog/category/:category", "/errors/:state"],
};
