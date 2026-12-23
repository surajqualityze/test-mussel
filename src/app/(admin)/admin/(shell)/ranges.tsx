"use client";

import { useState } from "react";
import { addDays, daysBetween, monthEnd, monthStart } from "@/lib/iso-date";
import type { IsoDate } from "@/types/primitives";
import { Segmented } from "./desk";
import { inputStyle } from "./members/controls";

export const presets = ["Today", "7D", "30D", "MTD", "Custom"] as const;
export type Preset = (typeof presets)[number];
export interface Range {
  preset: Preset;
  from: IsoDate;
  to: IsoDate;
}

export function rangeFor(preset: Preset, today: IsoDate, custom?: { from: IsoDate; to: IsoDate }): Range {
  const from = preset === "Today" ? today : preset === "7D" ? addDays(today, -6) : preset === "30D" ? addDays(today, -29) : monthStart(today);
  return { preset, from, to: today, ...(preset === "Custom" && custom) };
}

/** The same elapsed days last month for MTD, else the equally long period just before (BUSINESS-ANALYTICS). */
export function before({ preset, from, to }: Range): { from: IsoDate; to: IsoDate } {
  if (preset !== "MTD") return { from: addDays(from, -1 - daysBetween(from, to)), to: addDays(from, -1) };
  const start = monthStart(addDays(from, -1));
  const end = addDays(start, daysBetween(from, to));
  return { from: start, to: end > monthEnd(start) ? monthEnd(start) : end };
}

const day = (d: IsoDate, month = true) =>
  new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", ...(month && { month: "short" }) });
/** "1–8 Dec", "28 Nov – 4 Dec" or "4 Dec". */
export const spanText = ({ from, to }: { from: IsoDate; to: IsoDate }) =>
  from === to ? day(from) : from.slice(0, 7) === to.slice(0, 7) ? day(from, false) + "–" + day(to) : day(from) + " – " + day(to);

export const monthName = (month: string, long = false) =>
  new Date(month.slice(0, 7) + "-01").toLocaleDateString("en-GB", { timeZone: "UTC", month: long ? "long" : "short" });

export function RangePicker({ range, today, change }: { range: Range; today: IsoDate; change: (range: Range) => void }) {
  const [draft, edit] = useState({ from: range.from as string, to: range.to as string });
  function custom(next: typeof draft) {
    edit(next);
    if (next.from && next.to && next.from <= next.to && next.to <= today && daysBetween(next.from as IsoDate, next.to as IsoDate) <= 366)
      change({ preset: "Custom", from: next.from as IsoDate, to: next.to as IsoDate });
  }
  const wrong = range.preset === "Custom" && (!draft.from || !draft.to || draft.from > draft.to || draft.to > today || daysBetween(draft.from as IsoDate, draft.to as IsoDate) > 366);
  return (
    <div className="flex max-w-full flex-wrap items-center gap-2.5">
      <Segmented
        label="Period"
        items={presets}
        selected={range.preset}
        choose={(name) => {
          edit({ from: range.from, to: range.to });
          change(name === "Custom" ? { ...range, preset: "Custom" } : rangeFor(name as Preset, today));
        }}
      />
      {range.preset === "Custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="From" className={inputStyle + " !w-auto"} value={draft.from} max={draft.to || today} onChange={(e) => custom({ ...draft, from: e.target.value })} />
          <span aria-hidden>–</span>
          <input type="date" aria-label="To" className={inputStyle + " !w-auto"} value={draft.to} min={draft.from} max={today} onChange={(e) => custom({ ...draft, to: e.target.value })} />
          {wrong && <p role="alert" className="w-full text-xs text-danger">Choose a start before the end, up to today and within a year.</p>}
        </div>
      )}
    </div>
  );
}
