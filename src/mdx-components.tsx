import Image from "next/image";
import Link from "next/link";
import type { MDXComponents } from "mdx/types";
import { textOf } from "@/content/blog/headings";
import { headingId } from "@/content/blog/meta";
import { siteImages } from "@/content/site/images";

// Long-form typography for blog articles (SPACING-AND-LAYOUT `container-prose`, TYPOGRAPHY).
// The article column sets the 68ch measure; these set rhythm. Server components only, no motion
// in the body (SCROLL-ANIMATIONS § Inner pages).

/**
 * A photo from the image register, with an optional caption. In MDX:
 * `<Figure image="blogBeginners" caption="…" />`. Remote URLs are not allowed in articles, so
 * every image carries the register's alt text and licence (CONTENT-PLACEHOLDERS).
 */
function Figure({ image, caption }: { image: keyof typeof siteImages; caption?: string }) {
  const img = siteImages[image];
  if (!img) throw new Error(`MDX <Figure>: unknown image "${String(image)}"`);
  return (
    <figure className="my-12">
      <div className="relative aspect-3/2 overflow-hidden rounded-xl bg-bg-subtle">
        <Image src={img.src} alt={img.alt} fill sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" />
      </div>
      {caption && <figcaption className="mt-3 text-body-sm text-fg-muted">{caption}</figcaption>}
    </figure>
  );
}

/** Also used directly by the article page to read headings (outside a render, so not via the hook). */
export const mdxComponents: MDXComponents = {
  h2: ({ children }) => (
    <h2 id={headingId(textOf(children))} className="mt-16 scroll-mt-28 text-heading-xl text-balance first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 id={headingId(textOf(children))} className="mt-10 scroll-mt-28 text-heading-md text-balance">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="mt-6 text-body-lg text-pretty first:mt-0">{children}</p>,
  ul: ({ children }) => <ul className="mt-6 grid gap-3 border-l border-border-strong pl-6 text-body-lg">{children}</ul>,
  ol: ({ children }) => <ol className="mt-6 grid list-decimal gap-3 pl-6 text-body-lg marker:text-fg-muted">{children}</ol>,
  li: ({ children }) => <li className="pl-1 text-pretty">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  a: ({ href = "", children }) =>
    href.startsWith("/") ? (
      <Link href={href} className="underline decoration-1 underline-offset-4 hover:text-fg-muted">
        {children}
      </Link>
    ) : (
      <a href={href} rel="noopener noreferrer" className="underline decoration-1 underline-offset-4 hover:text-fg-muted">
        {children}
      </a>
    ),
  blockquote: ({ children }) => (
    <blockquote className="my-10 border-l-4 border-fg pl-6 text-heading-lg text-balance [&_p]:text-heading-lg">{children}</blockquote>
  ),
  hr: () => <hr className="my-14 border-border" />,
  code: ({ children }) => <code className="rounded-xs bg-bg-subtle px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>,
  img: () => {
    throw new Error("Use <Figure image=\"…\" /> in blog articles: images come from the image register.");
  },
  Figure,
};

export function useMDXComponents(): MDXComponents {
  return mdxComponents;
}
