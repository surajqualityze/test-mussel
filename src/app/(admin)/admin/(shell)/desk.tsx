"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { useGate, type Gate } from "@/features/auth/components/SessionGate";
import { useGymClock, type Query } from "@/features/member/data";
import type { IsoDate } from "@/types/primitives";
import type { MembershipStatus, ScanResult } from "@/types/enums";
import type { DirectoryMember } from "@/services/contracts/members";
import { cn } from "@/lib/utils";
import { NavIcon } from "../_components/AdminNavList";
import { panel, primary, secondary } from "./members/controls";

export type Desk = { gate: Gate; today: IsoDate; now: string };

export function Workspace({ children }: { children: (desk: Desk) => ReactNode }) {
  const gate = useGate();
  const clock = useGymClock();
  return gate && clock ? children({ gate, ...clock }) : <Loading label="Loading workspace…" />;
}

/** Figma 228:10987: grey blocks where the content will be. */
export function Loading({ label = "Loading…", tiles = true }: { label?: string; tiles?: boolean }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{label}</span>
      {tiles && (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-[20px] border border-border bg-surface p-5 motion-reduce:animate-none">
              <div className="h-3 w-1/2 rounded-full bg-bg-subtle" />
              <div className="mt-4 h-7 w-1/3 rounded-full bg-bg-subtle" />
            </div>
          ))}
        </div>
      )}
      <div className="animate-pulse space-y-4 rounded-[20px] border border-border bg-surface p-6 motion-reduce:animate-none">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="flex items-center gap-3">
            <div className="size-9 rounded-full bg-bg-subtle" />
            <div className="h-3 flex-1 rounded-full bg-bg-subtle" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Figma 228:11811: one section failed; the rest of the page still works. */
export function Pending({ query, title = "This section", tiles }: { query: Query<unknown>; title?: string; tiles?: boolean }) {
  if (query.status !== "error") return <Loading tiles={tiles} />;
  return (
    <div role="alert" className={cn(panel, "grid justify-items-center !space-y-3 !py-10 text-center")}>
      <span aria-hidden className="grid size-10 place-items-center rounded-full bg-danger-bg text-danger">
        <NavIcon name="Alert" />
      </span>
      <p className="font-semibold">{title} didn’t load</p>
      <p className="text-xs text-fg-muted">{query.failure.message}</p>
      <button className={secondary} onClick={query.retry}>
        Retry
      </button>
    </div>
  );
}

export const stack = "min-w-0 space-y-5 text-adm-body text-fg wrap-anywhere md:space-y-6";
export const row = "flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0";
export const title = "text-adm-section";
export const link = "inline-flex min-h-8 items-center text-xs font-medium text-accent-text hover:underline pointer-coarse:min-h-11";
/** The 12 px button used inside rows and cards. */
export const small =
  "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-[10px] border border-border-strong bg-surface px-3 text-xs font-medium whitespace-nowrap text-fg shadow-xs hover:bg-bg-subtle disabled:opacity-50 pointer-coarse:min-h-11";
export const smallPrimary = cn(small, "border-transparent bg-accent text-accent-fg hover:bg-accent-hover");
export const danger = cn(primary, "bg-danger text-bg hover:bg-danger hover:opacity-90");
export const time = (s: string) =>
  new Date(s).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" });
export const matches = (m: DirectoryMember, search: string) =>
  [m.fullName, m.memberCode, m.phone, m.email].some((s) => s?.toLowerCase().includes(search.trim().toLowerCase()));
export const profile = (m: Pick<DirectoryMember, "id">, tab: string) => "/admin/members/profile?member=" + m.id + "&tab=" + tab;
/** Frozen and grace members count as active (BUSINESS-ANALYTICS §5). */
export const isActive = (m: DirectoryMember) => m.status === "active" && ["active", "grace", "frozen"].includes(m.validity.status);
export const plural = (n: number, one: string, many = one + "s") => n + " " + (n === 1 ? one : many);

export function Heading({ name, children, label, subtitle }: { name: string; children?: ReactNode; label?: string; subtitle?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 aria-label={label} className="text-adm-display">
            {name}
          </h1>
          <div data-demo-badge className="[&>div]:static!">
            <DemoBadge />
          </div>
        </div>
        {subtitle && <p className="mt-1.5 text-fg-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5 max-md:w-full max-md:*:grow max-md:*:px-3 *:whitespace-nowrap">{children}</div>}
    </header>
  );
}

export type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const tones: Record<Tone, string> = {
  neutral: "bg-bg-subtle text-fg-muted",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
};

export function Pill({ tone = "neutral", dot = false, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={cn("inline-flex w-fit max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-medium whitespace-nowrap", tones[tone])}>
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Initials, or the photo the member uploaded. The name is always written beside it. */
export function Avatar({ name, large = false, photo }: { name: string; large?: boolean; photo?: string | null }) {
  // Only an uploaded picture: seeded storage paths have no file behind them in the demo.
  if (photo?.startsWith("data:image/jpeg;base64,"))
    return <Image unoptimized src={photo} alt="" width={72} height={72} className={cn("shrink-0 rounded-full border border-border object-cover", large ? "size-18" : "size-9")} />;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full border border-border bg-accent-subtle font-medium text-accent-text",
        large ? "size-18 text-xl" : "size-9 text-xs",
      )}
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

export const scanLabels: Record<ScanResult, [string, Tone]> = {
  checked_in: ["Checked in", "success"],
  already_inside: ["Already inside", "info"],
  checked_out: ["Checked out", "neutral"],
  duplicate_ignored: ["Duplicate ignored", "neutral"],
  invalid_qr: ["Invalid code", "danger"],
  qr_revoked: ["Replaced code", "danger"],
  member_inactive: ["Member inactive", "danger"],
  no_membership: ["No membership", "danger"],
  membership_upcoming: ["Not started", "warning"],
  membership_expired: ["Expired", "danger"],
  membership_frozen: ["Frozen", "warning"],
  outside_hours: ["Outside hours", "warning"],
  gym_closed: ["Gym closed", "warning"],
  forbidden: ["Not allowed", "danger"],
};

/** The directory status: what needs attention first (Figma 245:11990). */
export function MemberPill({ member }: { member: DirectoryMember }) {
  const { status } = member.validity;
  const [text, tone]: [string, Tone] =
    member.status === "inactive" ? ["Inactive", "neutral"]
    : member.balanceDue ? ["Balance due", "danger"]
    : member.expiring ? ["Expiring soon", "warning"]
    : status === "none" ? ["No membership", "neutral"]
    : termPill[status];
  return <Pill tone={tone} dot>{text}</Pill>;
}
export const termPill: Record<MembershipStatus, [string, Tone]> = {
  active: ["Active", "success"],
  grace: ["Grace", "warning"],
  frozen: ["Frozen", "info"],
  upcoming: ["Upcoming", "info"],
  expired: ["Expired", "danger"],
  cancelled: ["Cancelled", "neutral"],
};

/** Read-only facts in tinted boxes, as at the top of every membership dialog. */
export const Facts = ({ values }: { values: Record<string, ReactNode> }) => (
  <dl className="grid grid-cols-3 gap-2">
    {Object.entries(values).map(([k, v]) => (
      <div key={k} className="min-w-0 rounded-[12px] bg-bg-subtle p-3">
        <dt className="text-xs text-fg-muted">{k}</dt>
        <dd className="mt-1 text-xs font-medium wrap-anywhere">{v}</dd>
      </div>
    ))}
  </dl>
);
/** Label and value lines in one tinted box: what a change will do. */
export const Effect = ({ values }: { values: Record<string, ReactNode> }) => (
  <dl aria-live="polite" className="divide-y divide-border rounded-[14px] bg-bg-subtle px-4">
    {Object.entries(values).map(([k, v]) => (
      <div key={k} className="flex min-h-10 items-center justify-between gap-4 py-2">
        <dt className="shrink-0 text-xs text-fg-muted">{k}</dt>
        <dd className="min-w-0 text-end font-medium wrap-anywhere">{v}</dd>
      </div>
    ))}
  </dl>
);

/** A name with its second line: the first cell of most tables and list rows. */
export function Person({ name, note, avatar = true }: { name: string; note?: ReactNode; avatar?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {avatar && <Avatar name={name} />}
      <span className="min-w-0">
        <span className="block truncate font-medium text-fg">{name}</span>
        {note && <span className="block text-xs text-fg-muted">{note}</span>}
      </span>
    </span>
  );
}

export interface Stat {
  value: ReactNode;
  note?: ReactNode;
  tone?: Tone;
  icon?: string;
  href?: string;
  /** A filter on the same page instead of a link. */
  onClick?: () => void;
  /** Replaces "View". */
  action?: string;
}

const isStat = (v: ReactNode | Stat): v is Stat => typeof v === "object" && v !== null && "value" in v;
const columns: Record<number, string> = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "xl:grid-cols-4", 5: "md:grid-cols-3 xl:grid-cols-5", 6: "md:grid-cols-3" };

/** KPI tiles (Figma "StatCard"). A tile with `href` or `onClick` opens the rows it counts. */
export function Stats({ values }: { values: Record<string, ReactNode | Stat> }) {
  const entries = Object.entries(values);
  return (
    <dl className={cn("grid grid-cols-2 gap-3 md:gap-4", columns[entries.length] ?? "xl:grid-cols-4")}>
      {entries.map(([label, given]) => {
        const s: Stat = isStat(given) ? given : { value: given };
        const opens = s.href ?? s.onClick;
        const cover = "after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ring";
        const text = (s.action ?? "View") + " →";
        return (
          <div key={label} className={cn("relative flex min-w-0 flex-col gap-1.5 rounded-[20px] border border-border bg-surface p-4 shadow-md md:p-5", opens && "hover:border-border-strong")}>
            <dt className="flex items-center justify-between gap-2 text-fg-muted">
              {label}
              {s.icon && (
                <span className="hidden size-8 shrink-0 place-items-center rounded-[10px] bg-bg-subtle text-accent-text md:grid">
                  <NavIcon name={s.icon} />
                </span>
              )}
            </dt>
            <dd className="text-[22px] leading-[1.15] font-semibold tracking-[-0.5px] tabular-nums md:text-[28px]">{s.value}</dd>
            {(s.note || opens) && (
              <dd className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-fg-muted">
                {s.tone && s.note ? <span className="min-w-0 [&>span]:whitespace-normal"><Pill tone={s.tone}>{s.note}</Pill></span> : <span>{s.note}</span>}
                {s.href ? (
                  <Link href={s.href} aria-label={label + ": " + (s.action ?? "View")} className={cn(cover, "font-medium text-accent-text max-md:text-transparent max-md:absolute")}>
                    {text}
                  </Link>
                ) : (
                  s.onClick && (
                    <button type="button" onClick={s.onClick} aria-label={label + ": " + (s.action ?? "View")} className={cn(cover, "font-medium text-accent-text max-md:text-transparent max-md:absolute")}>
                      {text}
                    </button>
                  )
                )}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

export function Tabs({ items, selected, choose }: { items: string[]; selected: string; choose: (name: string) => void }) {
  return (
    <div className="flex gap-x-5 overflow-x-auto border-b border-border [scrollbar-width:none]">
      {items.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={selected === name}
          onClick={() => choose(name)}
          className="min-h-11 shrink-0 border-b-2 border-transparent font-medium whitespace-nowrap text-fg-muted first-letter:uppercase hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:border-accent aria-pressed:text-fg"
        >
          {name.replaceAll("_", " ")}
        </button>
      ))}
    </div>
  );
}

/** The pill switch for ranges and list filters. `counts` shows " · 12" after a label. */
export function Segmented({ items, selected, choose, counts, label }: { items: readonly string[]; selected: string; choose: (name: string) => void; counts?: readonly number[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-[24px] bg-bg-subtle p-1 text-xs font-medium text-fg-muted shadow-inner [scrollbar-width:none]">
      {items.map((item, i) => (
        <button
          key={item}
          type="button"
          aria-pressed={selected === item}
          onClick={() => choose(item)}
          className="min-h-8 shrink-0 rounded-full px-3.5 hover:text-fg focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-(--admin-selected) aria-pressed:text-fg pointer-coarse:min-h-11"
        >
          {item}
          {counts && <span aria-hidden className="max-md:hidden"> · {counts[i]}</span>}
        </button>
      ))}
    </div>
  );
}

export const chip =
  "min-h-9 max-w-full rounded-full border border-border-strong bg-surface px-3 text-xs font-medium text-fg hover:bg-bg-subtle aria-pressed:border-accent-text aria-pressed:bg-(--admin-selected) pointer-coarse:min-h-11";

export function Search({ label, placeholder, value, change, ...props }: { label: string; value: string; change: (value: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  return (
    <label className="flex h-11 w-full items-center gap-2.5 rounded-[12px] bg-bg-subtle px-3.5 text-fg-muted shadow-inner focus-within:outline-2 focus-within:outline-ring md:w-80">
      <NavIcon name="Search" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-fg-muted"
        value={value}
        maxLength={80}
        onChange={(e) => change(e.target.value)}
        {...props}
      />
    </label>
  );
}

/** "Leads" above the title on a page inside a section. */
export function Back({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-8 w-fit items-center gap-2 text-xs font-medium text-accent-text pointer-coarse:min-h-11">
      <NavIcon name="Prev" /> {children}
    </Link>
  );
}

/** The green line after something was saved. */
export const Saved = ({ text }: { text: string }) =>
  text ? (
    <p role="status" className="flex gap-2.5 rounded-[12px] bg-success-bg p-4 text-success">
      <NavIcon name="Confirm" /> {text}
    </p>
  ) : null;

export function Card({ name, subtitle, action, children, className }: { name: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={name} className={cn(panel, "!space-y-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={title}>{name}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-fg-muted">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ name, text, children }: { name: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-10 text-center">
      <p role="status" className="font-semibold">
        {name}
      </p>
      {text && <p className="max-w-sm text-xs text-fg-muted">{text}</p>}
      {children && <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

/** The blue rule note at the foot of a card or page. */
export function Note({ children, tone = "info" }: { children: ReactNode; tone?: Tone }) {
  return (
    <p className={cn("flex items-start gap-2.5 rounded-[12px] p-3 text-xs", tones[tone])}>
      <NavIcon name="AdminIconInfo" />
      <span className="min-w-0 pt-0.5">{children}</span>
    </p>
  );
}

export interface Column<T> {
  name: string;
  cell: (row: T) => ReactNode;
  end?: boolean;
  /** Hidden below this width. Without it the column always shows, also on phones. */
  from?: "md" | "lg" | "xl";
}
const show = { md: "max-md:hidden", lg: "max-lg:hidden", xl: "max-xl:hidden" };

/**
 * The Figma table: 40 px header, 56 px rows. On phones the header goes and only the columns
 * without `from` stay, which reads as a list. `open` makes the whole row clickable, with one
 * real button per row for keyboards.
 */
export function Table<T extends { id: string | number }>({ label, columns: cols, rows, open, openLabel, empty, size = 10 }: {
  label: string;
  columns: Column<T>[];
  rows: readonly T[];
  open?: (row: T) => void;
  openLabel?: string | ((row: T) => string);
  empty?: ReactNode;
  size?: number;
}) {
  const [page, turn] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  if (!rows.length) return <div className="rounded-[18px] border border-border">{empty ?? <Empty name={"No " + label.toLowerCase()} />}</div>;
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[18px] border border-border bg-surface">
        <table aria-label={label} className="w-full border-collapse text-start">
          <thead className="max-md:sr-only">
            <tr className="h-10 bg-bg-subtle text-xs font-medium text-fg-muted uppercase">
              {cols.map((c) => (
                <th key={c.name} scope="col" className={cn("px-3 text-start font-medium", c.end && "text-end", c.from && show[c.from])}>
                  {c.name}
                </th>
              ))}
              {open && <th className="w-13"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + size).map((r) => (
              <tr key={r.id} onClick={open && (() => open(r))} className={cn("h-14 border-t border-border first:border-t-0 md:first:border-t", open && "cursor-pointer hover:bg-bg-subtle")}>
                {cols.map((c) => (
                  <td key={c.name} className={cn("px-3 py-2 align-middle max-md:px-2", c.end && "text-end tabular-nums", c.from && show[c.from])}>
                    {c.cell(r)}
                  </td>
                ))}
                {open && (
                  <td className="w-13 pe-3 max-md:pe-2">
                    <button
                      type="button"
                      aria-label={typeof openLabel === "function" ? openLabel(r) : (openLabel ?? "Open")}
                      onClick={(e) => {
                        e.stopPropagation();
                        open(r);
                      }}
                      className="grid size-10 place-items-center rounded-[10px] border border-border bg-surface shadow-xs hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <NavIcon name="More" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager start={start} size={size} total={rows.length} current={current} pages={pages} turn={turn} />
    </div>
  );
}

export function Pager({ start, size, total, current, pages, turn }: { start: number; size: number; total: number; current: number; pages: number; turn: (page: number) => void }) {
  const near = [...new Set([1, current - 1, current, current + 1, pages])].filter((n) => n >= 1 && n <= pages);
  const box = "grid h-8 min-w-8 place-items-center rounded-[9px] border border-border px-2 text-xs font-medium hover:bg-bg-subtle disabled:opacity-40 aria-[current=page]:bg-surface aria-[current=page]:text-accent-text aria-[current=page]:shadow-xs pointer-coarse:size-11";
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
      <span>
        Showing {start + 1}–{Math.min(start + size, total)} of {total}
      </span>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-1.5">
          <button type="button" aria-label="Previous page" disabled={current === 1} className={box} onClick={() => turn(current - 1)}>
            <NavIcon name="Prev" />
          </button>
          {near.map((n, i) => (
            <span key={n} className="flex items-center gap-1.5">
              {i > 0 && n - near[i - 1]! > 1 && <span aria-hidden>…</span>}
              <button type="button" aria-label={"Page " + n} aria-current={n === current ? "page" : undefined} className={box} onClick={() => turn(n)}>
                {n}
              </button>
            </span>
          ))}
          <button type="button" aria-label="Next page" disabled={current === pages} className={box} onClick={() => turn(current + 1)}>
            <NavIcon name="Next" />
          </button>
        </nav>
      )}
    </div>
  );
}

/** Label and value lines, as drawers and detail cards show them. */
export function Details({ values, className }: { values: Record<string, ReactNode>; className?: string }) {
  return (
    <dl className={cn("divide-y divide-border rounded-[16px] border border-border px-4", className)}>
      {Object.entries(values).map(([label, value]) => (
        <div key={label} className="flex min-h-11 items-center justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-fg-muted">{label}</dt>
          <dd className="min-w-0 text-end font-medium wrap-anywhere">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A notice only carries text, so its icon follows the kind its heading starts with. */
export const noticeIcon = (heading: string) =>
  heading.startsWith("Payment") ? "Icon8" : heading.startsWith("Membership ending") ? "Clock" : heading.startsWith("Membership") ? "Icon6" : heading.includes("lead") || heading.startsWith("Follow") ? "Icon3" : "Icon1";
