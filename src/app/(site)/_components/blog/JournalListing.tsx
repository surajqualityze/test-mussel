import type { BlogCategory, PostMeta } from "@/content/blog";
import { freeTrialHref } from "@/content/site/home";
import { PageCta } from "../PageCta";
import { PlaceholderNote } from "../PlaceholderNote";
import { SiteMotion } from "../SiteMotion";
import { CategoryNav, FeaturedPost, PostIndex } from "./PostList";

/**
 * Body of `/blog` and `/blog/category/[category]` below the page hero: category links, the
 * newest article featured, then the rest as a numbered index. Every visible article is listed
 * on one page; paginated pages are added when there are more than 12 [C-48].
 */
export function JournalListing({
  posts,
  categories,
  current,
  featuredLabel,
}: {
  posts: readonly PostMeta[];
  categories: readonly BlogCategory[];
  current?: string;
  featuredLabel?: string;
}) {
  const [featured, ...rest] = posts;
  const drafts = posts.some((p) => p.draft);

  return (
    <>
      {categories.length > 0 && (
        <div className="mt-12 md:mt-16">
          <CategoryNav categories={categories} current={current} />
        </div>
      )}

      {featured ? (
        <div className="mt-8 md:mt-10">
          <FeaturedPost post={featured} label={featuredLabel} />
        </div>
      ) : (
        <p data-journal-empty className="mx-auto mt-16 max-w-[1680px] px-5 text-body-lg text-fg-muted sm:px-8 lg:px-12">
          The first articles are being written. Check back soon.
        </p>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="more-title" className="mx-auto max-w-[1680px] px-5 pt-20 sm:px-8 md:pt-28 lg:px-12">
          <h2 id="more-title" className="text-heading-xl">
            More articles
          </h2>
          <div className="mt-8 md:mt-10">
            <PostIndex posts={rest} start={2} />
          </div>
        </section>
      )}

      {drafts && (
        <div className="mx-auto max-w-[1680px] px-5 pt-10 sm:px-8 lg:px-12">
          <PlaceholderNote id="journal">
            These articles are drafts for layout review. They are not published, and a coach will review them before they go live.
          </PlaceholderNote>
        </div>
      )}

      <div className="pt-20 md:pt-28">
        <PageCta title="Put it into practice on a free trial day." label="Try for free" href={freeTrialHref} />
      </div>
      <SiteMotion />
    </>
  );
}
