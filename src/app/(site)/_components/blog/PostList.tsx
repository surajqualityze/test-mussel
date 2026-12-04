import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { clsx as cn } from "clsx";
import type { BlogCategory, PostMeta } from "@/content/blog";
import { formatPostDate } from "@/content/blog/meta";
import { siteImages } from "@/content/site/images";

// Journal listing pieces (PUBLIC-WEBSITE §2 Blog): category links, the featured article in a
// dark inset frame, and a numbered editorial index for the rest. Server components; no motion
// beyond the shared reveal hooks.

export function DraftChip({ className }: { className?: string }) {
  return <span className={cn("inline-flex h-7 items-center rounded-full bg-bg-subtle px-3 text-label text-fg-muted", className)}>Draft</span>;
}

export function PostMetaLine({ post, className }: { post: PostMeta; className?: string }) {
  return (
    <span className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-fg-muted", className)}>
      <time dateTime={post.date}>{formatPostDate(post.date)}</time>
      <span aria-hidden>·</span>
      <span>{post.readMinutes} min read</span>
    </span>
  );
}

/**
 * Category links (SEO §6: `/blog/category/{slug}`). Only categories with visible articles are
 * listed, so a link never leads to an empty page. The current one carries `aria-current`.
 */
export function CategoryNav({ categories, current }: { categories: readonly BlogCategory[]; current?: string }) {
  const items = [{ label: "All articles", href: "/blog", slug: undefined }, ...categories.map((c) => ({ label: c.name, href: `/blog/category/${c.slug}`, slug: c.slug }))];
  return (
    <nav aria-label="Journal categories" className="mx-auto max-w-[1680px] px-5 sm:px-8 lg:px-12">
      <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {items.map((item) => {
          const active = item.slug === current;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-4 text-label transition-colors duration-200",
                  active ? "border-bg-inverse bg-bg-inverse text-fg-inverse" : "border-border-strong hover:bg-bg-subtle",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The newest article, large, in a dark inset frame (the page's one black section; the header
 * switches to dark glass over it). The title is the link; it stretches over the whole frame.
 */
export function FeaturedPost({ post, label = "Latest article" }: { post: PostMeta; label?: string }) {
  const cover = siteImages[post.cover];
  const href = `/blog/${post.slug}`;
  return (
    <section aria-labelledby="featured-title" className="px-3">
      <div
        data-tone="inverse"
        data-header-dark
        data-featured-post={post.slug}
        className="group relative mx-auto grid max-w-[1680px] overflow-hidden rounded-xl bg-bg text-fg md:rounded-2xl lg:grid-cols-12"
      >
        <div data-reveal="clip" className="relative aspect-4/3 overflow-hidden sm:aspect-16/9 lg:col-span-7 lg:aspect-auto lg:min-h-[34rem]">
          <div data-reveal-media className="absolute inset-0">
            <Image
              src={cover.src}
              alt={cover.alt}
              fill
              priority
              sizes="(min-width: 1704px) 960px, (min-width: 1024px) 58vw, 100vw"
              className="object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.03]"
            />
          </div>
        </div>
        <div className="flex flex-col justify-between gap-10 p-6 sm:p-10 lg:col-span-5 lg:p-12 xl:p-14">
          <div>
            <p className="text-eyebrow text-accent-text uppercase">{label}</p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 items-center rounded-full border border-border-strong px-3 text-label">{post.category}</span>
              {post.draft && <DraftChip />}
            </div>
            <h2 id="featured-title" className="mt-5 text-display-lg text-balance">
              <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-ring">
                {post.title}
              </Link>
            </h2>
            <p className="mt-5 max-w-md text-body-lg text-pretty text-fg-muted">{post.description}</p>
          </div>
          <div className="flex items-end justify-between gap-6">
            <PostMetaLine post={post} />
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-accent-fg transition-[rotate] duration-200 group-hover:rotate-45">
              <ArrowUpRight className="size-5" strokeWidth={1.75} />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Numbered editorial index (ref 2's numbered list, not a card grid): number, category and date,
 * title and excerpt, thumbnail. `start` continues the numbering after the featured article.
 */
export function PostIndex({ posts, start = 1, headingLevel = "h3" }: { posts: readonly PostMeta[]; start?: number; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <ol className="border-b border-border">
      {posts.map((post, i) => {
        const cover = siteImages[post.cover];
        return (
          <li
            key={post.slug}
            data-post={post.slug}
            data-reveal="up"
            className="group relative grid grid-cols-[1fr_6.5rem] gap-x-5 gap-y-4 border-t border-border py-8 sm:grid-cols-[1fr_11rem] md:py-10 lg:grid-cols-12 lg:gap-x-8"
          >
            <span aria-hidden className="text-heading-lg text-fg-muted tabular-nums lg:col-span-1">
              {String(start + i).padStart(2, "0")}
            </span>
            <div className="col-start-1 flex flex-col gap-3 lg:col-span-6 lg:col-start-2 lg:row-start-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-7 items-center rounded-full border border-border-strong px-3 text-label">{post.category}</span>
                {post.draft && <DraftChip />}
              </span>
              <Heading className="text-heading-xl text-balance transition-colors duration-200 group-hover:text-fg-muted">
                <Link href={`/blog/${post.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring">
                  {post.title}
                </Link>
              </Heading>
              <p className="max-w-xl text-body text-pretty text-fg-muted">{post.description}</p>
              <PostMetaLine post={post} />
            </div>
            <div className="relative col-start-2 row-span-2 row-start-1 aspect-4/5 self-start overflow-hidden rounded-lg bg-bg-subtle sm:aspect-4/3 lg:col-span-3 lg:col-start-9 lg:row-span-1 lg:aspect-16/10 lg:rounded-xl">
              <Image
                src={cover.src}
                alt=""
                fill
                sizes="(min-width: 1704px) 520px, (min-width: 1024px) 30vw, (min-width: 640px) 176px, 104px"
                className="object-cover transition-transform duration-500 ease-out-quart group-hover:scale-[1.04]"
              />
            </div>
            <span aria-hidden className="hidden size-10 place-items-center self-start justify-self-end rounded-full border border-border-strong transition-[background-color,color,rotate] duration-200 group-hover:rotate-45 group-hover:bg-bg-inverse group-hover:text-fg-inverse lg:col-span-1 lg:col-start-12 lg:row-start-1 lg:grid">
              <ArrowUpRight className="size-4" strokeWidth={1.75} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
