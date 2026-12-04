import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { clsx as cn } from "clsx";
import { latestPosts, type PostMeta } from "@/content/blog";
import { prefetchFor } from "@/content/site/home";
import { siteImages } from "@/content/site/images";
import { PlaceholderNote } from "./PlaceholderNote";

/**
 * Home §14 fitness blog (PUBLIC-WEBSITE §3 row 14): the latest three articles. Editorial split
 * rather than three equal cards: the newest article large on the left, the next two stacked on
 * the right (compact rows with thumbnails on phones and tablets). Renders nothing when no article is visible (production with drafts only).
 */
export function Journal() {
  const posts = latestPosts(3);
  if (posts.length === 0) return null;
  const [lead, ...rest] = posts;
  const drafts = posts.some((p) => p.draft);

  return (
    <section aria-labelledby="journal-title" className="mx-auto max-w-[1680px] px-5 py-24 sm:px-8 md:py-32 lg:px-12 lg:py-40">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-eyebrow text-accent-text uppercase">Journal</p>
          <h2 id="journal-title" className="mt-4 max-w-2xl text-display-lg text-balance">
            Train smarter <span className="text-fg-muted">between sessions.</span>
          </h2>
        </div>
        <Link
          href="/blog"
          prefetch={prefetchFor("/blog")}
          className="group inline-flex items-center gap-2 self-start text-label sm:self-auto"
        >
          All articles
          <span className="grid size-9 place-items-center rounded-full border border-border-strong transition-[background-color,color,rotate] duration-200 group-hover:rotate-45 group-hover:bg-bg-inverse group-hover:text-fg-inverse">
            <ArrowUpRight aria-hidden className="size-4" strokeWidth={1.75} />
          </span>
        </Link>
      </header>

      <ul className="mt-12 grid gap-10 lg:mt-16 lg:grid-cols-12 lg:gap-8">
        <li data-post={lead.slug} className="lg:col-span-7">
          <PostLink post={lead} variant="lead" />
        </li>
        <li className="lg:col-span-5">
          <ul className="grid gap-8 border-border lg:h-full lg:content-start lg:gap-0 lg:border-l lg:pl-8">
            {rest.map((post) => (
              <li key={post.slug} data-post={post.slug} className="lg:border-b lg:border-border lg:py-8 lg:first:pt-0">
                <PostLink post={post} variant="row" />
              </li>
            ))}
          </ul>
        </li>
      </ul>

      {drafts && (
        <PlaceholderNote id="journal" className="mt-10">
          These articles are drafts for layout review. They are not published, and a coach will review them before they go live.
        </PlaceholderNote>
      )}
    </section>
  );
}

function PostLink({ post, variant }: { post: PostMeta; variant: "lead" | "row" }) {
  const cover = siteImages[post.cover];
  const href = `/blog/${post.slug}`;
  const lead = variant === "lead";
  return (
    <Link
      href={href}
      prefetch={prefetchFor(href)}
      className={cn("group grid gap-5", !lead && "grid-cols-[7rem_1fr] items-start sm:grid-cols-[10rem_1fr] lg:grid-cols-1")}
    >
      <span
        data-reveal={lead ? "clip" : undefined}
        className={cn("relative block aspect-3/2 overflow-hidden rounded-lg bg-bg-subtle md:rounded-xl", lead ? "lg:aspect-4/3" : "lg:aspect-16/9")}
      >
        <Image
          src={cover.src}
          alt=""
          fill
          sizes={lead ? "(min-width: 1704px) 940px, (min-width: 1024px) 56vw, 100vw" : "(min-width: 1704px) 620px, (min-width: 1024px) 38vw, 160px"}
          className="object-cover transition-transform duration-500 ease-out-quart group-hover:scale-[1.03]"
        />
      </span>
      <span className="flex flex-col gap-3">
        <span className="flex flex-wrap items-center gap-2 text-label">
          <span className="inline-flex h-7 items-center rounded-full border border-border-strong px-3">{post.category}</span>
          {post.draft && <span className="inline-flex h-7 items-center rounded-full bg-bg-subtle px-3 text-fg-muted">Draft</span>}
        </span>
        <span className={cn("block text-balance transition-colors duration-200 group-hover:text-fg-muted", lead ? "text-heading-xl" : "text-heading-md")}>
          {post.title}
        </span>
        {lead && <span className="block max-w-xl text-body text-pretty text-fg-muted">{post.description}</span>}
        <span className="text-body-sm text-fg-muted">{post.readMinutes} min read</span>
      </span>
    </Link>
  );
}
