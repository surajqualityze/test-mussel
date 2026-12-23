"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { prefetchFor } from "@/content/site/home";
import { helpPage, searchHelp } from "@/content/site/support";
import { buttonClass } from "./SiteButton";

/** Help Center search and topic cards (Figma 205:9204). Searches the topics and the FAQs. */
export function HelpSearch() {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { topics, questions } = searchHelp(query);
  const total = topics.length + questions.length;
  const searching = query.trim() !== "";

  return (
    <>
      <div role="search" className="relative max-w-[720px]">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4.5 size-2.5 -translate-y-1/2 text-fg-muted" strokeWidth={2.5} />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={helpPage.searchPlaceholder}
          placeholder={helpPage.searchPlaceholder}
          className="h-14.25 w-full rounded-full border border-border-strong bg-surface pr-5 pl-9 text-body placeholder:text-fg-muted"
        />
      </div>
      <p role="status" className="sr-only">
        {searching && (total ? `${total} ${total === 1 ? "result" : "results"}` : "No results")}
      </p>

      {searching && total === 0 && (
        <div className="flex flex-col items-start gap-2.5">
          <h2 className="text-web-h3">No results for “{query.trim()}”</h2>
          <p className="text-body text-fg-muted">Check the spelling or try a broader search term.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
            className={buttonClass("outline", "mt-2")}
          >
            Clear search
          </button>
        </div>
      )}

      {topics.length > 0 && (
        <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {topics.map((t) => (
            <li key={t.title} className="relative flex flex-col gap-2 rounded-lg bg-bg-subtle p-6 has-[a:hover]:bg-border/60">
              <h2 className="text-web-h4">{t.title}</h2>
              <p className="text-body-sm text-fg-muted">{t.body}</p>
              {t.href ? (
                <Link href={t.href} prefetch={prefetchFor(t.href)} aria-label={`Browse ${t.title}`} className="text-web-label text-accent-text after:absolute after:inset-0 after:rounded-lg">
                  Browse →
                </Link>
              ) : (
                <p className="text-web-label text-fg-muted">Guide not published yet</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {questions.length > 0 && (
        <section aria-labelledby="matching-questions" className="flex flex-col gap-3">
          <h2 id="matching-questions" className="text-web-h3">
            Questions
          </h2>
          <ul className="max-w-[880px]">
            {questions.map((f) => (
              <li key={f.id} className="border-b border-border">
                <Link href={`/faqs#${f.id}`} className="block py-3.5 text-body underline-offset-4 hover:underline">
                  {f.q}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
