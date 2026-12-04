"use client";

import { useState } from "react";
import { Download, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unreadableDemoData, useDemoData } from "../data";
import { downloadText } from "./download";

const MESSAGES = {
  seeded: "Fresh demo data was created for this browser.",
  "reset-new-version": "Demo data was reset to a new version. Older saved data can't be used with this version.",
  "reset-unreadable": "The saved demo data couldn't be read, so fresh demo data was created. You can download what was saved.",
  "reset-by-user": "Demo data was reset.",
  imported: "Demo data was imported.",
  "replaced-in-other-tab": "Demo data was replaced in another tab (reset, import or cleared storage). This tab now shows what is saved.",
} as const;

/** Explains why demo data was (re)built, and offers unreadable data for download (E4). */
export function DataNotice() {
  const state = useDemoData();
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (state.status !== "ready") return null;
  const unreadable = state.notice === "reset-unreadable" || state.notice === "reset-new-version" ? unreadableDemoData() : null;
  const id = `${state.notice}:${state.revision}`;
  const persistentNote = !state.persistent && "Demo data won't be saved in this browser: it stays in this tab's memory only.";
  if ((!state.notice || dismissed === id) && !persistentNote) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-info-border bg-info-bg px-4 py-3 text-adm-body-sm text-fg">
      <Info aria-hidden className="size-4 shrink-0 text-info" />
      <div className="min-w-0 flex-1 basis-60 space-y-1">
        {state.notice && dismissed !== id && <p>{MESSAGES[state.notice]}</p>}
        {persistentNote && <p>{persistentNote}</p>}
      </div>
      {unreadable && (
        <Button size="sm" variant="secondary" onClick={() => downloadText("mussel-hub-unreadable-demo-data.txt", unreadable, "text/plain")}>
          <Download aria-hidden />
          Download what was saved
        </Button>
      )}
      {state.notice && dismissed !== id && (
        <Button size="sm" variant="ghost" onClick={() => setDismissed(id)}>
          Dismiss
        </Button>
      )}
    </div>
  );
}
