"use client";

import Link from "next/link";
import { useState } from "react";
import { markRead, useNotices } from "@/features/admin-activity/data";
import { noticeGroups, type DeskNotice } from "@/services/contracts/admin-activity";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Card, Empty, Heading, noticeIcon, Pending, Pill, Saved, Segmented, small, smallPrimary, stack, Workspace, type Desk } from "../desk";
import { displayDate, primary, secondary } from "../members/controls";

export default function NotificationsPage() {
  return <Workspace>{(desk) => <Centre {...desk} />}</Workspace>;
}

const day = /^\d{4}-\d{2}-\d{2}$/;
const readable = (s: string) => s.split(" · ").map((part) => (day.test(part) ? displayDate(part) : part[0]!.toUpperCase() + part.slice(1))).join(" · ");

function Centre({ gate, today }: Desk) {
  const notices = useNotices(gate);
  const [tab, set] = useState("All");
  const [key, select] = useState("");
  const [error, report] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  if (notices.status !== "ready") return <><Heading name="Notifications" /><Pending query={notices} title="Notifications" tiles={false} /></>;
  const all = notices.data;
  const selected = all.find((n) => n.key === key);
  const unread = all.filter((n) => !n.read);
  const rows = tab === "Unread" ? unread : tab === "All" ? all : all.filter((n) => n.group === tab);
  async function mark(keys: string[], back = false) {
    wait(true);
    const res = await markRead(gate, keys, back);
    wait(false);
    report(res.ok ? "" : res.message);
    return res.ok;
  }
  const groups: [string, DeskNotice[]][] = [
    ["Today · " + displayDate(today), rows.filter((n) => n.day >= today)],
    ["Earlier", rows.filter((n) => n.day < today)],
  ];
  return (
    <section className={stack}>
      <Heading name="Notifications" subtitle={(unread.length ? unread.length + " unread" : "Nothing unread") + " · in-app alerts for the owner"}>
        <Link className={secondary} href="/admin/settings?section=Notifications+%26+receipts"><NavIcon name="Icon15" /> Preferences</Link>
        {unread.length > 0 && (
          <button disabled={busy} className={primary} onClick={async () => { const n = unread.length; if (await mark(unread.map((x) => x.key))) notify("All " + n + " marked as read"); }}>
            <NavIcon name="Check" /> Mark all as read
          </button>
        )}
      </Heading>
      <Segmented label="Show" items={["All", "Unread", ...noticeGroups]} counts={[all.length, unread.length, ...noticeGroups.map((g) => all.filter((n) => n.group === g).length)]} selected={tab} choose={(next) => { set(next); notify(""); }} />
      <Saved text={message} />
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>}
      <div className={cn("grid items-start gap-4 xl:gap-5", selected && "lg:grid-cols-[minmax(0,1fr)_380px]")}>
        <div className="min-w-0 space-y-4 max-lg:order-2">
          {!rows.length && <div className="rounded-[20px] border border-border bg-surface shadow-md"><Empty name={tab === "Unread" ? "All caught up" : "No notifications"} text="New alerts appear here and on the bell." /></div>}
          {groups.map(([name, list]) => list.length > 0 && (
            <section key={name} aria-label={name} className="space-y-2">
              <h2 className="text-xs font-medium text-fg-muted">{name}</h2>
              <ul className="divide-y divide-border overflow-hidden rounded-[18px] border border-border bg-surface shadow-xs">
                {list.map((n) => (
                  <li key={n.key}>
                    <button
                      type="button"
                      aria-pressed={n.key === key}
                      className="flex w-full items-center gap-3.5 px-4 py-3 text-start hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-(--admin-selected)"
                      onClick={() => { select(n.key); if (!n.read) void mark([n.key]); }}
                    >
                      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", !n.read && "bg-accent-text")} />
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-bg-subtle text-accent-text"><NavIcon name={noticeIcon(n.heading)} /></span>
                      <span className="min-w-0"><span className={cn("block", !n.read && "font-medium")}>{n.heading}</span><span className="block text-xs text-fg-muted">{n.group} · {readable(n.message)}</span></span>
                      {!n.read && <span className="sr-only">Unread</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {selected && (
          <Card name={selected.heading} className="max-lg:order-1 lg:sticky lg:top-24" action={<button type="button" aria-label="Close" className={small} onClick={() => select("")}><NavIcon name="Close" /></button>}>
            <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted"><Pill tone="info">{selected.group}</Pill>{displayDate(selected.day)}</p>
            <p>{readable(selected.message)}</p>
            <div className="flex flex-wrap gap-2.5">
              <Link className={smallPrimary} href={selected.href}>Open record</Link>
              {selected.read && <button className={small} disabled={busy} onClick={async () => { if (await mark([selected.key], true)) select(""); }}>Mark as unread</button>}
            </div>
            <p className="text-xs text-fg-muted">Built from the demo data in this browser. No alert service runs yet.</p>
          </Card>
        )}
      </div>
    </section>
  );
}
