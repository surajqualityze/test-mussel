"use client";

import { useEffect, useState } from "react";
import { clsx as cn } from "clsx";

/** "On this page" links. The section at the top of the screen is marked as the current one. */
export function LegalToc({ sections }: { sections: readonly { id: string; title: string }[] }) {
  const [active, setActive] = useState(sections[0].id);
  useEffect(() => {
    const update = () => {
      const above = sections.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) <= 140);
      setActive((above.at(-1) ?? sections[0]).id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [sections]);
  return (
    <ul className="flex flex-col gap-3">
      {sections.map((s) => (
        <li key={s.id} className="flex">
          <a
            href={`#${s.id}`}
            aria-current={s.id === active ? "location" : undefined}
            className={cn("text-body-sm transition-colors duration-150 hover:text-fg", s.id === active ? "text-fg" : "text-fg-muted")}
          >
            {s.title}
          </a>
        </li>
      ))}
    </ul>
  );
}
