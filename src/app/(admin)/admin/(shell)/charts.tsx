// The admin charts (Figma 224:10056 and 261:20962…22435): plain HTML and SVG on the admin chart
// tokens. Each one is a labelled image with a text table for screen readers and a title per mark.

import { cn } from "@/lib/utils";

export interface Point {
  label: string;
  value: number;
  /** How the value reads in tooltips and the table. */
  text?: string;
}

const read = (p: Point) => p.text ?? String(p.value);

// The wrapper is what hides: a table ignores the 1 px width of `sr-only` and would widen the page.
function Values({ caption, points }: { caption: string; points: readonly Point[] }) {
  return (
    <div className="sr-only"><table>
      <caption>{caption}</caption>
      <tbody>
        {points.map((p, i) => (
          <tr key={i}>
            <th scope="row">{p.label}</th>
            <td>{read(p)}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

const Axis = ({ labels }: { labels: string[] }) => (
  <div aria-hidden className="mt-2.5 flex justify-between text-xs text-fg-muted">
    {labels.map((l, i) => (
      <span key={i}>{l}</span>
    ))}
  </div>
);

/** Every third label and the last one, so twelve months fit a card. */
const sparse = (points: readonly Point[]) => (points.length <= 6 ? points : points.filter((_, i) => i === points.length - 1 || (i % 3 === 0 && i < points.length - 2))).map((p) => p.label);

/** Columns; the last (current) one is cyan. `every` writes the value above and the label below each. */
export function Bars({ caption, points, every = false, height = 136 }: { caption: string; points: readonly Point[]; every?: boolean; height?: number }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  return (
    <figure className="min-w-0">
      <div aria-hidden className={cn("flex items-end", every ? "gap-2" : "gap-1.5")} style={{ height: every ? height + 46 : height }}>
        {points.map((p, i) => {
          const last = i === points.length - 1;
          return (
            <div key={i} title={p.label + ": " + read(p)} className="group flex h-full min-w-0 flex-1 flex-col justify-end text-center text-xs text-fg-muted">
              {every && <span className="mb-1.5 tabular-nums max-md:text-[10px] max-md:tracking-tighter">{read(p)}</span>}
              <span
                className={cn("block w-full rounded-t-[4px] group-hover:opacity-80", last ? "bg-(--admin-bar-now)" : "bg-(--admin-bar)")}
                style={{ height: Math.max((Math.max(p.value, 0) / max) * height, p.value > 0 ? 3 : 1) }}
              />
              {every && <span className={cn("mt-2 truncate", last && "text-accent-text")}>{p.label}</span>}
            </div>
          );
        })}
      </div>
      {!every && <Axis labels={sparse(points)} />}
      <Values caption={caption} points={points} />
    </figure>
  );
}

/** One line, optionally with last year's dashed line, on a zero-free scale so change is visible. */
export function Line({ caption, points, compare, area = false, height = 136 }: { caption: string; points: readonly Point[]; compare?: readonly Point[]; area?: boolean; height?: number }) {
  const all = [...points, ...(compare ?? [])].map((p) => p.value);
  const top = Math.max(...all, 1);
  const low = area ? 0 : Math.max(0, Math.min(...all) - (top - Math.min(...all)) * 0.25);
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 50);
  const y = (v: number) => height - 6 - ((v - low) / (top - low || 1)) * (height - 12);
  const path = (list: readonly Point[]) => list.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p.value)).join("");
  const last = points.at(-1);
  return (
    <figure className="min-w-0">
      <div aria-hidden className="relative" style={{ height }}>
        <svg viewBox={"0 0 100 " + height} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          {[0, 0.5, 1].map((f) => (
            <line key={f} x1="0" x2="100" y1={f * height} y2={f * height} className="stroke-border" vectorEffect="non-scaling-stroke" />
          ))}
          {area && <path d={path(points) + "L100 " + height + "L0 " + height + "Z"} className="fill-(--admin-area)" />}
          {compare && <path d={path(compare)} fill="none" strokeDasharray="4 4" strokeWidth="1.5" className="stroke-(--admin-bar)" vectorEffect="non-scaling-stroke" />}
          <path d={path(points)} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-(--admin-bar-now)" vectorEffect="non-scaling-stroke" />
        </svg>
        {last && <span className="absolute size-2 -translate-1/2 rounded-full bg-(--admin-bar-now) ring-2 ring-surface" style={{ left: x(points.length - 1) + "%", top: y(last.value) }} />}
        <div className="absolute inset-0 flex">
          {points.map((p, i) => (
            <span key={i} title={p.label + ": " + read(p)} className="flex-1 border-s border-transparent hover:border-border-strong" />
          ))}
        </div>
      </div>
      <Axis labels={sparse(points)} />
      <Values caption={caption} points={points} />
    </figure>
  );
}

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const clockHour = (h: number) => (h % 12 || 12) + (h < 12 ? " am" : " pm");
const heat = ["bg-(--admin-heat-0)", "bg-(--admin-heat-1)", "bg-(--admin-heat-2)", "bg-(--admin-heat-3)", "bg-(--admin-heat-4)", "bg-(--admin-heat-5)"];
/** 0 for nothing, then five even steps up to the busiest cell. */
export const heatStep = (value: number, max: number) => (value <= 0 || max <= 0 ? 0 : Math.max(1, Math.ceil((value / max) * 5)));

export function PeakHours({ cells, wide = false, from = 6, to = 22 }: { cells: readonly { weekday: number; hour: number; sessions: number }[]; wide?: boolean; from?: number; to?: number }) {
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const at = (weekday: number, hour: number) => cells.find((c) => c.weekday === weekday && c.hour === hour)?.sessions ?? 0;
  const max = Math.max(...cells.map((c) => c.sessions), 0);
  return (
    <figure className="min-w-0 text-xs text-fg-muted">
      <div aria-hidden className="space-y-1">
        {weekdays.map((name, d) => (
          <div key={name} className="flex items-center gap-1">
            <span className="w-8 shrink-0">{name}</span>
            {hours.map((h) => (
              <span key={h} title={name + " " + clockHour(h) + ": " + at(d + 1, h) + " check-ins"} className={cn("min-w-0 flex-1 rounded-[4px] hover:ring-2 hover:ring-ring", wide ? "h-6" : "h-3.5", heat[heatStep(at(d + 1, h), max)])} />
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2.5 flex justify-between ps-9">
        {[6, 12, 18, 22].map((h) => (
          <span key={h}>{clockHour(h)}</span>
        ))}
      </div>
      <div className="sr-only"><table>
        <caption>Check-ins by weekday and hour</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            {hours.map((h) => (
              <th key={h} scope="col">
                {clockHour(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weekdays.map((name, d) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {hours.map((h) => (
                <td key={h}>{at(d + 1, h)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
}

const share = ["--admin-share-1", "--admin-share-2", "--admin-share-3", "--admin-share-4", "--border-strong"];

/** A ring with its legend; every slice is named with its share, so colour is never the only cue. */
export function Donut({ caption, points }: { caption: string; points: readonly Point[] }) {
  const total = points.reduce((n, p) => n + Math.max(p.value, 0), 0);
  const parts = points.map((p, i) => ({ ...p, part: total ? (Math.max(p.value, 0) / total) * 100 : 0, before: points.slice(0, i).reduce((n, q) => n + (total ? (Math.max(q.value, 0) / total) * 100 : 0), 0) }));
  return (
    <figure className="flex flex-wrap items-center gap-6">
      <svg aria-hidden viewBox="0 0 42 42" className="size-32 shrink-0 -rotate-90">
        <circle cx="21" cy="21" r="16" fill="none" strokeWidth="7" className="stroke-bg-subtle" />
        {parts.map((p, i) => p.part > 0 && (
          <circle key={p.label} cx="21" cy="21" r="16" fill="none" strokeWidth="7" pathLength="100" stroke={"var(" + (share[i] ?? share.at(-1)) + ")"} strokeDasharray={Math.max(p.part - 0.8, 0.4) + " 100"} strokeDashoffset={-p.before}>
            <title>{p.label + ": " + read(p)}</title>
          </circle>
        ))}
      </svg>
      <ul aria-label={caption} className="min-w-36 flex-1 space-y-2.5">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-center gap-2.5" title={read(p)}>
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: "var(" + (share[i] ?? share.at(-1)) + ")" }} />
            <span className="text-xs text-fg-muted">{p.label}</span>
            <strong className="ms-auto font-medium tabular-nums">{Math.round(p.part)}%</strong>
          </li>
        ))}
      </ul>
    </figure>
  );
}

// 5×7 dot digits of the Overview hero, one string of rows per digit.
const digits = ["01110100011000110001100011000101110", "00100011000010000100001000010001110", "01110100010000100010001000100011111", "01110100010000100110000011000101110", "00010001100101010010111110001000010", "11111100001111000001000011000101110", "01110100001000011110100011000101110", "11111000010001000100010000100001000", "01110100011000101110100011000101110", "01110100011000101111000010000101110"];

export function DotNumber({ value }: { value: number }) {
  const text = String(value);
  return (
    <div className="flex gap-4">
      <span className="sr-only">{text}</span>
      {[...text].map((d, i) => (
        <span key={i} aria-hidden className="grid grid-cols-5 gap-1">
          {[...digits[Number(d)]!].map((on, j) => (
            <span key={j} className={cn("size-[11px] rounded-full", on === "1" ? "bg-(--admin-hero-fg)" : "bg-(--admin-hero-dim)")} />
          ))}
        </span>
      ))}
    </div>
  );
}

/** Today against the average weekday, hour by hour, on the navy hero. */
export function HourPairs({ today, average }: { today: number[]; average: number[] }) {
  const max = Math.max(...today, ...average, 1);
  return (
    <figure className="min-w-0">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">Check-ins per hour</span>
        <span aria-hidden className="flex gap-4 text-xs text-(--admin-hero-muted)">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-(--admin-hero-now)" />Today</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-(--admin-hero-dim)" />Average weekday</span>
        </span>
      </figcaption>
      <div aria-hidden className="mt-4 flex h-[130px] items-end justify-between">
        {today.map((n, i) => (
          <div key={i} title={clockHour(i + 6) + ": " + n + " today, " + average[i]!.toFixed(1) + " on an average weekday"} className="flex h-full min-w-0 max-w-6 flex-1 items-end justify-center gap-0.5 hover:opacity-80">
            <span className="max-w-2.5 flex-1 rounded-t-[2px] bg-(--admin-hero-dim)" style={{ height: (average[i]! / max) * 100 + "%" }} />
            <span className="max-w-2.5 flex-1 rounded-t-[2px] bg-(--admin-hero-now)" style={{ height: (n / max) * 100 + "%" }} />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2.5 flex justify-between text-xs text-(--admin-hero-muted)">
        {[6, 10, 14, 18, 22].map((h) => <span key={h}>{clockHour(h)}</span>)}
      </div>
      <Values caption="Check-ins per hour today" points={today.map((value, i) => ({ label: clockHour(i + 6), value }))} />
    </figure>
  );
}

/** The teal progress track (validity, capacity, usage). */
export function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className="h-2 overflow-hidden rounded-full bg-bg-subtle">
      <div className="h-full rounded-full bg-(--admin-meter)" style={{ width: Math.min(100, max ? (value / max) * 100 : 0) + "%" }} />
    </div>
  );
}
