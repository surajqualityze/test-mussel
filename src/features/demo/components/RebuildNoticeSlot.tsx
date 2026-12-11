"use client";

import { useEffect } from "react";
import { useOnDemand } from "@/lib/use-on-demand";

// The notice and the demo runtime it reads load after mount, never in the first JavaScript (C-63).
const loadNotice = () => import("./RebuildNotice").then((m) => m.default);

/**
 * Where the app shells show the one-time "demo data was refreshed" notice (C-65). Light: it
 * renders nothing until the notice has loaded and has something to say. A failed download shows
 * nothing; the dev tools' data notice still explains the rebuild.
 */
export function RebuildNoticeSlot({ surface, className }: { surface: "app" | "admin"; className?: string }) {
  const [notice, load] = useOnDemand(loadNotice);
  useEffect(load, [load]);
  if (notice.status !== "ready") return null;
  const Notice = notice.value;
  return (
    // Empty when there's nothing to say, so it takes no space.
    <div className={className ? `${className} empty:hidden` : "empty:hidden"}>
      <Notice surface={surface} />
    </div>
  );
}
