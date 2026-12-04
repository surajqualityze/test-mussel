import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { posts, visibleCategories } from "@/content/blog";
import { blogCategories, categoryBySlug } from "@/content/blog/meta";
import { JournalListing } from "../../../_components/blog/JournalListing";
import { PageHero } from "../../../_components/PageHero";

// Every category in the fixed list is a static param (Cache Components needs at least one);
// a category with no visible articles is a 404, so empty categories never appear [C-48].
export function generateStaticParams() {
  return blogCategories.map((c) => ({ category: c.slug }));
}

function resolve(slug: string) {
  const category = categoryBySlug(slug);
  const list = category ? posts().filter((p) => p.category === category.name) : [];
  return category && list.length > 0 ? { category, list } : undefined;
}

export async function generateMetadata({ params }: PageProps<"/blog/category/[category]">): Promise<Metadata> {
  const found = resolve((await params).category);
  // 404 here too, so the first request for an empty or unknown category is a real 404.
  if (!found) notFound();
  const { category } = found;
  const title = `${category.name} articles`;
  const url = `/blog/category/${category.slug}`;
  return {
    title,
    description: category.description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: `${title} · Mussel Hub`, description: category.description, url, siteName: "Mussel Hub", locale: "en_IN" },
    twitter: { card: "summary", title: `${title} · Mussel Hub`, description: category.description },
  };
}

/** /blog/category/[category] (SEO §6): the Journal filtered to one category. */
export default async function BlogCategoryPage({ params }: PageProps<"/blog/category/[category]">) {
  const found = resolve((await params).category);
  if (!found) notFound();
  const { category, list } = found;

  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Journal", href: "/blog" },
          { label: category.name, href: `/blog/category/${category.slug}` },
        ]}
        eyebrow="Journal"
        title={`${category.name}.`}
        intro={category.description}
      />
      <JournalListing posts={list} categories={visibleCategories()} current={category.slug} featuredLabel={`Latest in ${category.name}`} />
    </>
  );
}
