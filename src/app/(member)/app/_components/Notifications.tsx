"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useGate } from "@/features/auth/components/SessionGate";
import { markRead, useNotifications, useGymClock } from "@/features/member/data";
import { formatTime, formatDay } from "@/features/member/home-model";
import type { GymId, IsoDate, NotificationId } from "@/types/primitives";
import { AccountIcon, MemberPhoto, accountColumn, groupTitle, roundButton } from "./AccountUI";

export function Notifications() {
  const session = useGate()?.session;
  return session ? <Inbox gymId={session.gymId} /> : null;
}

function Inbox({ gymId }: { gymId: GymId }) {
  const inbox = useNotifications(gymId);
  const clock = useGymClock();
  const router = useRouter();
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const rows = inbox.status === "ready" ? inbox.data : [];
  const unread = rows.filter((n) => !n.readAt).map((n) => n.id);
  async function read(ids: NotificationId[], link?: string | null) {
    setBusy(true);
    setError("");
    if (ids.length) {
      const result = await markRead(gymId,ids);
      if (!result.ok) {
        setError(result.message);
        setBusy(false);
        return;
      }
    }
    if (link) router.push(link);
    setBusy(false);
  }
  return <div className={accountColumn}>
    <MemberPhoto name="notifications" />
    <header className="flex flex-wrap items-center gap-3">
      <Link aria-label="Back to Home" href="/app" className={roundButton}><AccountIcon name="back" /></Link>
      <h1 className="text-glass-title font-semibold">Notifications</h1>
      {unread.length > 0 && <button className="ms-auto min-h-11 text-glass-label" disabled={busy} onClick={() => void read(unread)}>Mark all read</button>}
    </header>
    {error && <p role="alert">{error}</p>}
    {inbox.status === "loading" && <p role="status">Loading notifications…</p>}
    {inbox.status === "error" && <button onClick={inbox.retry}>Couldn’t load notifications. Try again</button>}
    {inbox.status === "ready" && !rows.length && <section className="mt-[136px] flex flex-col items-center gap-3.5 text-center">
      <div className="grid size-[88px] place-items-center rounded-full border border-border bg-glass-float backdrop-blur-[12px]"><AccountIcon name="empty" size={36} /></div>
      <h2 className="text-glass-title">You’re all caught <strong className="font-semibold">up</strong></h2>
      <p className="text-glass-body text-fg-muted">Gym announcements, reminders and records will appear here.</p>
    </section>}
    {clock && ["Today", "Earlier"].map((group) => {
      const items = rows.filter((n) => (n.data?.day === clock.today) === (group === "Today"));
      if (!items.length) return null;
      return <section key={group}>
        <h2 className={groupTitle}>{group}</h2>
        <ul className="space-y-2">{items.map((n) => (
          <li key={n.id}>
            <button type="button" disabled={busy} className="flex w-full items-center gap-3 rounded-[20px] border border-border-strong bg-surface-glass p-3.5 text-start backdrop-blur-[20px]" onClick={() => void read(n.readAt ? [] : [n.id],n.link)}>
              <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-border bg-surface"><AccountIcon name={n.kind} /></span>
              <span className="min-w-0 flex-1 text-glass-label">{n.title}<span className="mt-1 block text-glass-body-sm text-fg-muted">{n.body}</span></span>
              <span className="flex flex-col items-end gap-2 text-glass-caption text-fg-muted">
                {group === "Today" ? formatTime(n.createdAt,"Asia/Kolkata") : formatDay(n.data?.day as IsoDate,{day:"numeric",month:"short"})}
                {!n.readAt && <span><span className="sr-only">Unread</span><AccountIcon name="unread" size={8} /></span>}
              </span>
            </button>
          </li>
        ))}</ul>
      </section>;
    })}
  </div>;
}
