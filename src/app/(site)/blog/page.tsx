import type { Metadata } from "next";
import { posts, visibleCategories } from "@/content/blog";
import { JournalListing } from "../_components/blog/JournalListing";
import { PageHero } from "../_components/PageHero";

const description = "Practical articles on strength training, recovery and getting started at the gym, from Mussel Hub.";

export const metadata: Metadata = {
  title: "Journal",
  description,
  alternates: { canonical: "/blog" },
  openGraph: { type: "website", title: "Journal · Mussel Hub", description, url: "/blog", siteName: "Mussel Hub", locale: "en_IN" },
  twitter: { card: "summary", title: "Journal · Mussel Hub", description },
};

/** /blog (PUBLIC-WEBSITE §2 Blog, SEO §6): every visible article, newest featured. */
export default function BlogPage() {
  return (
    <>
      <PageHero
        trail={[
          { label: "Home", href: "/" },
          { label: "Journal", href: "/blog" },
        ]}
        eyebrow="Journal"
        title="Train smarter"
        titleMuted="between sessions."
        intro="Practical reading on training, recovery and getting started, kept short enough to use."
      />
      <JournalListing posts={posts()} categories={visibleCategories()} />
    </>
  );
}
