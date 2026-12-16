import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { unbuiltSections } from "../../_components/nav";

// F5: every dock and Home destination that isn't built yet opens this page, so nothing a member
// can tap is a dead link or a 404. Each section is prerendered; anything else is a real 404.
export const generateStaticParams = () => Object.keys(unbuiltSections).map((section) => ({ section }));

export async function generateMetadata({ params }: PageProps<"/app/[section]">): Promise<Metadata> {
  const section = unbuiltSections[(await params).section];
  return { title: section?.title ?? "Not found" };
}

// The section is URL data, read inside Suspense so the shell around it still renders at once (cacheComponents).
export default function UnbuiltSectionPage({ params }: PageProps<"/app/[section]">) {
  return (
    <Suspense>
      <UnbuiltSection params={params} />
    </Suspense>
  );
}

async function UnbuiltSection({ params }: Pick<PageProps<"/app/[section]">, "params">) {
  const section = unbuiltSections[(await params).section];
  if (!section) notFound();
  return (
    <div className="pt-2">
      {/* The shell's header already shows the title; the page keeps it as its heading for screen readers. */}
      <h1 className="sr-only">{section.title}</h1>
      <section aria-label={`${section.title}: not built yet`} className="rounded-[1.25rem] bg-surface px-6 py-10 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-accent-subtle text-accent-text">
          <Construction aria-hidden className="size-5" />
        </span>
        <p className="mt-4 text-app-heading">Not built yet</p>
        <p className="mx-auto mt-2 max-w-sm text-app-body-sm text-fg-muted">
          {section.title} arrives in a later update of the app.
        </p>
        <Link href="/app" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-app-body font-medium text-accent-fg hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-ring">
          Back to Home
        </Link>
      </section>
    </div>
  );
}
