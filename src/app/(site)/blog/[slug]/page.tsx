import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { allPosts, loadPost, postBySlug, posts } from "@/content/blog";
import { adjacentPosts, categoryByName, formatPostDate, relatedPosts, type PostMeta } from "@/content/blog/meta";
import { articleJsonLd, jsonLdString, ogImage } from "@/content/blog/seo";
import { collectHeadings } from "@/content/blog/headings";
import { freeTrialHref } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { mdxComponents } from "@/mdx-components";
import { DraftChip, PostMetaLine } from "../../_components/blog/PostList";
import { Breadcrumbs } from "../../_components/PageHero";
import { PageCta } from "../../_components/PageCta";
import { PlaceholderNote } from "../../_components/PlaceholderNote";
import { SiteMotion } from "../../_components/SiteMotion";

/** A table of contents helps from this many `##` sections (SEO §6: "for long posts"). */
const TOC_MIN_HEADINGS = 3;

// Every article in the repository is a static param (Cache Components needs at least one, and
// on production every article may still be a draft). Drafts 404 on production: `postBySlug`
// only finds what this deployment may show, so no draft content is rendered there [C-48].
export function generateStaticParams() {
  return allPosts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = postBySlug((await params).slug);
  // 404 here too, so the first request for an unknown slug (or a draft on production) is a real 404.
  if (!post) notFound();
  const url = `/blog/${post.slug}`;
  const image = ogImage(post);
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      url,
      siteName: "MuscleHub",
      locale: "en_IN",
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      authors: [post.author],
      section: post.category,
      tags: [...post.tags],
      images: [image],
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, images: [image] },
  };
}

/** /blog/[slug] (PUBLIC-WEBSITE §2 Blog, SEO §6, SCROLL-ANIMATIONS § Inner pages). */
export default async function BlogArticlePage({ params }: PageProps<"/blog/[slug]">) {
  const post = postBySlug((await params).slug);
  if (!post) notFound();

  const Post = await loadPost(post.slug);
  // The compiled article is a plain function of its components: call it once to read its headings.
  const headings = collectHeadings(Post({ components: mdxComponents }), mdxComponents.h2);
  const visible = posts();
  const { newer, older } = adjacentPosts(post, visible);
  const related = relatedPosts(post, visible, 2);
  const category = categoryByName(post.category);
  const cover = siteImages[post.cover];
  const jsonLd = articleJsonLd(post);
  const toc = headings.length >= TOC_MIN_HEADINGS ? headings : [];

  return (
    <>
      {/* Reading progress (SCROLL-ANIMATIONS § Inner pages): CSS scroll-driven, no JavaScript. */}
      <div aria-hidden data-reading-progress className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-fg" />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />}

      <article data-article={post.slug}>
        <header className="mx-auto max-w-[1680px] px-5 pt-28 sm:px-8 md:pt-32 lg:px-12 lg:pt-36">
          <Breadcrumbs
            trail={[
              { label: "Home", href: "/" },
              { label: "Journal", href: "/blog" },
              ...(category ? [{ label: category.name, href: `/blog/category/${category.slug}` }] : []),
              { label: post.title, href: `/blog/${post.slug}` },
            ]}
          />
          <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-9 xl:col-span-8">
              <div className="flex flex-wrap items-center gap-2">
                {category && (
                  <Link
                    href={`/blog/category/${category.slug}`}
                    className="inline-flex h-8 items-center rounded-full border border-border-strong px-3.5 text-label transition-colors duration-200 hover:bg-bg-subtle"
                  >
                    {category.name}
                  </Link>
                )}
                {post.draft && <DraftChip className="h-8" />}
              </div>
              <h1 data-reveal="words" className="mt-6 text-display-lg text-balance">
                {post.title}
              </h1>
              <p className="mt-6 max-w-2xl text-body-lg text-pretty text-fg-muted">{post.description}</p>
            </div>
            <dl className="grid grid-cols-2 gap-4 border-t sm:grid-cols-3 border-border pt-5 text-body-sm lg:col-span-3 lg:grid-cols-1 lg:gap-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 xl:col-span-3 xl:col-start-10">
              <div>
                <dt className="text-fg-muted">Written by</dt>
                <dd className="mt-0.5 font-medium">{post.author}</dd>
              </div>
              <div>
                <dt className="text-fg-muted">{post.updated ? "Updated" : "Published"}</dt>
                <dd className="mt-0.5 font-medium">
                  <time dateTime={post.updated ?? post.date}>{formatPostDate(post.updated ?? post.date)}</time>
                </dd>
              </div>
              <div>
                <dt className="text-fg-muted">Reading time</dt>
                <dd className="mt-0.5 font-medium">{post.readMinutes} min</dd>
              </div>
            </dl>
          </div>
          <div data-reveal="clip" className="relative mt-12 aspect-4/3 overflow-hidden rounded-xl bg-bg-subtle sm:aspect-16/9 md:mt-16 md:rounded-2xl lg:aspect-21/9">
            <div data-reveal-media className="absolute inset-0">
              <Image src={cover.src} alt={cover.alt} fill priority sizes="(min-width: 1704px) 1600px, 100vw" className="object-cover" />
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-[1680px] gap-10 px-5 pt-14 sm:px-8 md:pt-20 lg:grid-cols-12 lg:gap-8 lg:px-12">
          {toc.length > 0 && (
            <aside className="hidden lg:col-span-3 lg:block">
              <nav aria-label="On this page" className="sticky top-28">
                <p className="text-eyebrow text-fg-muted uppercase">On this page</p>
                <TocList items={toc} />
              </nav>
            </aside>
          )}

          <div className="min-w-0 lg:col-span-7 lg:col-start-5 xl:col-span-6 xl:col-start-5">
            <div className="max-w-[68ch]">
              {post.draft && (
                <PlaceholderNote id="article" className="mb-10 rounded-lg border border-dashed border-border-strong p-4">
                  Draft, not published. This article is general guidance and needs a coach’s review before it goes live.
                </PlaceholderNote>
              )}
              {toc.length > 0 && (
                <details className="group mb-10 rounded-lg border border-border lg:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 text-label [&::-webkit-details-marker]:hidden">
                    On this page
                    <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-open:rotate-90" strokeWidth={1.75} />
                  </summary>
                  <nav aria-label="On this page" className="border-t border-border px-4 pb-4">
                    <TocList items={toc} />
                  </nav>
                </details>
              )}

              <div data-article-body>
                <Post />
              </div>

              <aside aria-label="About the author" className="mt-16 flex items-start gap-4 border-t border-border pt-8">
                <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-bg-inverse text-fg-inverse">
                  <span className="size-2.5 rounded-full bg-accent" />
                </span>
                <div>
                  <p className="text-label text-fg-muted">Written by</p>
                  <p className="mt-0.5 text-heading-md">{post.author}</p>
                  <p className="mt-2 text-body-sm text-fg-muted">
                    Published <time dateTime={post.date}>{formatPostDate(post.date)}</time>
                    {post.updated && (
                      <>
                        {" "}· Updated <time dateTime={post.updated}>{formatPostDate(post.updated)}</time>
                      </>
                    )}
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </article>

      {(newer || older) && (
        <nav aria-label="Newer and older articles" className="mx-auto mt-20 max-w-[1680px] px-5 sm:px-8 md:mt-28 lg:px-12">
          <ul className="grid border-y border-border sm:grid-cols-2">
            <li className="border-border sm:border-r">{newer && <Neighbour post={newer} direction="newer" />}</li>
            <li className="border-t border-border sm:border-t-0">{older && <Neighbour post={older} direction="older" />}</li>
          </ul>
        </nav>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="mx-auto max-w-[1680px] px-5 pt-20 sm:px-8 md:pt-28 lg:px-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="related-title" className="text-display-lg text-balance">
              Keep reading.
            </h2>
            <Link href="/blog" className="text-label underline-offset-4 hover:underline">
              All articles
            </Link>
          </div>
          <ul className="mt-10 grid gap-10 md:grid-cols-2 md:gap-8">
            {related.map((p) => (
              <li key={p.slug} data-related={p.slug} data-reveal="up">
                <RelatedCard post={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="pt-20 md:pt-28">
        <PageCta title="Put it into practice on a free trial day." label="Try for free" href={freeTrialHref} />
      </div>
      <SiteMotion />
    </>
  );
}

function TocList({ items }: { items: readonly { id: string; text: string }[] }) {
  return (
    <ol className="mt-4 grid gap-1 border-l border-border">
      {items.map((h) => (
        <li key={h.id}>
          <a href={`#${h.id}`} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-body-sm text-fg-muted transition-colors duration-200 hover:border-fg hover:text-fg">
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

function Neighbour({ post, direction }: { post: PostMeta; direction: "newer" | "older" }) {
  const newer = direction === "newer";
  const Icon = newer ? ArrowLeft : ArrowRight;
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`group flex h-full flex-col gap-3 py-8 sm:px-8 ${newer ? "sm:pl-0" : "sm:items-end sm:pr-0 sm:text-right"}`}
    >
      <span className="inline-flex items-center gap-2 text-label text-fg-muted">
        {newer && <Icon aria-hidden className="size-4 transition-transform duration-200 group-hover:-translate-x-1" strokeWidth={1.75} />}
        {newer ? "Newer article" : "Older article"}
        {!newer && <Icon aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-1" strokeWidth={1.75} />}
      </span>
      <span className="text-heading-lg text-balance transition-colors duration-200 group-hover:text-fg-muted">{post.title}</span>
    </Link>
  );
}

function RelatedCard({ post }: { post: PostMeta }) {
  const cover = siteImages[post.cover];
  return (
    <Link href={`/blog/${post.slug}`} className="group grid gap-5">
      <span className="relative block aspect-3/2 overflow-hidden rounded-xl bg-bg-subtle">
        <Image
          src={cover.src}
          alt=""
          fill
          sizes="(min-width: 1704px) 800px, (min-width: 768px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 ease-out-quart group-hover:scale-[1.03]"
        />
      </span>
      <span className="flex flex-col gap-3">
        <span className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 items-center rounded-full border border-border-strong px-3 text-label">{post.category}</span>
          {post.draft && <DraftChip />}
        </span>
        <span className="text-heading-xl text-balance transition-colors duration-200 group-hover:text-fg-muted">{post.title}</span>
        <PostMetaLine post={post} />
      </span>
    </Link>
  );
}
