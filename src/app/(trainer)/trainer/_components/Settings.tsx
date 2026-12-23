"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { clock12, relativeDay, timeOf } from "@/features/trainer/format";
import { dayOf, minutes } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { SettingKey, TrainerNotification } from "@/services/contracts/trainer";
import { portalScreen, usePortal } from "./portal";
import { Btn, Card, Icon, IconDisc, KV, List, Note, Pill, Row, rowLink, Section, StateCard, type TrainerIconName } from "./ui/base";
import { Chips, Field, Toggle } from "./ui/forms";
import { Page } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

// 10 Notifications, Messages, Settings, Help.

const groups = { all: "All", bookings: "Bookings", clients: "Clients", gym: "From the gym" } as const;
type Group = keyof typeof groups;

export const Notifications = portalScreen(function NotificationsScreen() {
  const { view, run } = usePortal();
  const { go, busy } = useRun();
  const [group, setGroup] = useState<Group>("all");
  const today = dayOf(view.now);
  const shown = view.notifications.filter((n) => group === "all" || n.group === group);
  const unread = (g: Group) => view.notifications.filter((n) => !n.read && (g === "all" || n.group === g)).length;
  if (!view.notifications.length) return <Page title="Notifications" back="/trainer"><StateCard icon="bell" title="You’re all caught up" actions={<Btn look="glass" href="/trainer/settings">Notification settings</Btn>}><p>Booking requests, client updates and messages from the gym will appear here.</p></StateCard></Page>;
  const item = (n: TrainerNotification) => (
    <Link key={n.id} href={n.href} onClick={() => { if (!n.read) void run({ type: "read", id: n.id }); }} className={cn(rowLink, "flex gap-3 py-3")}>
      <IconDisc name={n.icon} size={36} />
      <span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{n.title}</span><span className="block text-glass-caption">{n.body}</span><span className="block text-glass-caption text-fg-muted">{dayOf(n.at) === today ? timeOf(n.at) : `${relativeDay(dayOf(n.at), view.now)}, ${timeOf(n.at)}`}</span></span>
      {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-info-text"><span className="sr-only">Unread</span></span>}
    </Link>
  );
  const parts = [["Today", shown.filter((n) => dayOf(n.at) === today)], ["Earlier", shown.filter((n) => dayOf(n.at) !== today)]] as const;
  return (
    <Page title="Notifications" back="/trainer">
      <Chips label="Show" value={group} onChange={setGroup} options={(Object.keys(groups) as Group[]).map((g) => [g, `${groups[g]}${g !== "all" && unread(g) ? ` ${unread(g)}` : ""}`] as const)} />
      <div className="flex items-center justify-between text-glass-note"><p role="status" className="text-fg-muted">{unread("all") ? `${unread("all")} unread` : "All read"}</p>{unread("all") > 0 && <button type="button" disabled={busy} onClick={() => void go({ type: "read", id: null }, "All marked as read")} className="-my-3 min-h-11 cursor-pointer rounded-xs hover:underline">Mark all read</button>}</div>
      {parts.map(([title, list]) => list.length > 0 && <Section key={title} title={title}><List>{list.map(item)}</List></Section>)}
      {!shown.length && <Card><p className="text-glass-note text-fg-muted">Nothing here yet.</p></Card>}
    </Page>
  );
});

export const Messages = portalScreen(function MessagesScreen() {
  return (
    <Page title="Messages" back="/trainer/profile">
      <StateCard className="rounded-[28px]" icon="mail" title="Messaging isn’t available yet" actions={<><Btn href="/trainer/bookings">Go to booking requests</Btn><Btn look="ghost" href="/trainer/workouts">Client logs to review</Btn></>}><Pill className="mx-auto">Future capability</Pill><p>For now you can add a message when you decline or suggest a booking time, and comment on logs your clients share with you.</p></StateCard>
    </Page>
  );
});

export function SignOutRow() {
  const { gate } = usePortal();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 w-full cursor-pointer items-center gap-3 py-3 text-left text-glass-body font-medium"><IconDisc name="logout" />Sign out</button>
      {open && <Sheet title="Sign out of the Trainer Portal?" center hideTitle onClose={() => setOpen(false)}><div className="flex flex-col items-center gap-3 text-center"><IconDisc name="logout" size={56} /><h2 className="text-glass-heading">Sign out of the Trainer Portal?</h2><p className="text-glass-note text-fg-muted">Pending requests stay waiting. You won’t get booking alerts on this device until you sign in again.</p><Btn onClick={() => void gate.signOut()}>Sign out</Btn><Btn look="ghost" onClick={() => setOpen(false)}>Cancel</Btn></div></Sheet>}
    </div>
  );
}

const alerts: [SettingKey, string, string?][] = [["bookings", "Booking requests", "New, joined and expiring"], ["reminders", "Session reminders", "30 min before each session"], ["logs", "Client logs shared with me"], ["recommendations", "Recommendation answers"], ["packages", "Package ending for a client", "7 days before"]];

export const TrainerSettings = portalScreen(function SettingsScreen() {
  const { view } = usePortal();
  const { go, problem } = useRun();
  const [editing, setEditing] = useState(false);
  const s = view.settings;
  const save = (part: Partial<typeof s>) => go({ type: "settings", value: { ...s, ...part } });
  return (
    <Page title="Settings" back="/trainer/profile">
      <Section title="Account">
        <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Username">@{view.profile.username}</KV><KV label="Role">Trainer · set by the owner</KV><KV label="Sign-in">Account created by the gym</KV></dl><div className="border-t border-divider"><Row href="/trainer/forgot-password" title="Change password" sub="We send a link to your email" /></div></Card>
        <p className="px-0.5 text-glass-caption text-fg-muted">Ask the owner if your username needs to change.</p>
      </Section>
      <Section title="Notify me about">
        <List>
          {alerts.map(([key, label, sub]) => <Row key={key} title={label} sub={sub} end={<Toggle label={label} checked={s[key]} onChange={(on) => void save({ [key]: on })} />} />)}
          <Row title="From the gym" sub="Always on" end={<Icon name="lock" size={16} className="text-fg-subtle" />} />
        </List>
      </Section>
      <Section title="Quiet hours">
        <List>
          <Row title="Pause alerts at night" sub={`${clock12(minutes(s.quietFrom))} – ${clock12(minutes(s.quietTo))}`} end={<Toggle label="Quiet hours" checked={s.quiet} onChange={(quiet) => void save({ quiet })} />} />
          {s.quiet && <button type="button" onClick={() => setEditing(true)} className="flex min-h-14 w-full cursor-pointer items-center justify-between text-left text-glass-body font-medium">Change times<Icon name="chevron-right" size={16} className="text-fg-muted" /></button>}
        </List>
      </Section>
      {problem && <Note tone="danger" live>{problem}</Note>}
      <Section title="More"><List><Row href="/trainer/help" title="Help & legal" /><Row href="/trainer/profile/preview" title="What members can see about you" /><SignOutRow /></List></Section>
      {editing && <QuietSheet from={s.quietFrom} to={s.quietTo} save={(quietFrom, quietTo) => void save({ quietFrom, quietTo }).then((ok) => ok && setEditing(false))} problem={problem} onClose={() => setEditing(false)} />}
    </Page>
  );
});

function QuietSheet({ from: a, to: b, save, problem, onClose }: { from: string; to: string; save: (from: string, to: string) => void; problem: string | null; onClose: () => void }) {
  const [from, setFrom] = useState(a);
  const [to, setTo] = useState(b);
  return <Sheet title="Quiet hours" onClose={onClose}><div className="grid grid-cols-2 gap-2"><Field label="From" type="time" step={900} value={from} onChange={setFrom} /><Field label="To" type="time" step={900} value={to} onChange={setTo} /></div>{problem && <Note tone="danger" live>{problem}</Note>}<Btn disabled={!from || !to || from === to} onClick={() => save(from, to)}>Save times</Btn><Btn look="ghost" onClick={onClose}>Cancel</Btn></Sheet>;
}

const topics: Record<string, { icon: TrainerIconName; title: string; text: readonly string[] }> = {
  bookings: { icon: "attendance", title: "How booking requests work", text: ["A client asks for one of your open slots. The request stays Pending until you confirm or decline it.", "Clients can ask up to 14 days ahead and at least 12 hours before the session. An unanswered request expires 2 hours before its start.", "If the time doesn’t suit you, suggest up to three others. The booking changes only when the client accepts.", "No session is used by a request, a decline or a change you make."] },
  sessions: { icon: "history", title: "How sessions are counted", text: ["A completed session uses 1 from the package.", "A client who cancels 12 hours or more ahead uses none. A later cancellation or a no-show uses 1.", "When you cancel, no session is used.", "If something was counted wrongly, open the booking and ask the owner to correct it. Records are corrected, never deleted."] },
  workouts: { icon: "workouts", title: "Recommending workouts", text: ["Open a template and choose a client with an active package.", "They compare it with their own plan and accept or decline. Their plan never changes without a yes.", "A recommendation expires after 14 days without an answer.", "You see a client’s own workout logs only if they share them with you."] },
  "shift-pass": { icon: "qr", title: "Checking in with your QR", text: ["Open Shift pass and show the code at the front desk when you arrive and when you leave.", "The code changes every 20 seconds and works once, so a screenshot is refused.", "Forgot to scan? Open Attendance and ask for a correction. The owner approves it."] },
  terms: { icon: "note", title: "Terms of use", text: [] },
  privacy: { icon: "shield", title: "Privacy policy", text: [] },
  conduct: { icon: "user-check", title: "Trainer code of conduct", text: [] },
};
const isLegal = (id: string) => !topics[id]!.text.length;

export const Help = portalScreen(function HelpScreen() {
  return (
    <Page title="Help & legal" back="/trainer/profile">
      <Section title="Help"><List>{Object.keys(topics).filter((t) => !isLegal(t)).map((t) => <Row key={t} href={`/trainer/help/${t}`} lead={<IconDisc name={topics[t]!.icon} />} title={topics[t]!.title} />)}</List></Section>
      <Note tone="info">Need something changed, like your shift, packages or a session that was counted wrongly? Ask the owner or the front desk.</Note>
      <Section title="Legal"><List>{Object.keys(topics).filter(isLegal).map((t) => <Row key={t} href={`/trainer/help/${t}`} title={topics[t]!.title} sub="Provided by the gym · placeholder" />)}</List></Section>
      <p className="text-glass-caption text-fg-subtle">MuscleHub Trainer Portal · prototype</p>
    </Page>
  );
});

export const HelpTopic = portalScreen(function HelpTopicScreen() {
  const id = useParams<{ topic: string }>().topic;
  const topic = Object.hasOwn(topics, id) ? topics[id] : undefined;
  if (!topic) return <Page title="Help" back="/trainer/help"><StateCard icon="help" title="This topic isn’t here" actions={<Btn href="/trainer/help">See all help</Btn>} /></Page>;
  return <Page title={topic.title} back="/trainer/help"><Card className="space-y-3">{topic.text.length ? topic.text.map((p) => <p key={p} className="text-glass-lead">{p}</p>) : <><Pill tone="warning">Placeholder</Pill><p className="text-glass-lead">The gym hasn’t provided this document yet. Ask the front desk for a copy.</p></>}</Card></Page>;
});
