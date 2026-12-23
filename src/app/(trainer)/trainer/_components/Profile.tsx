"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { onDay } from "@/features/trainer/agenda";
import { fullDate, monthYear, plural, weekOf } from "@/features/trainer/format";
import { addDays } from "@/lib/iso-date";
import { clientState, dayOf } from "@/lib/trainer/rules";
import { photoOf, portalScreen, usePortal } from "./portal";
import { ProfileFields, profileValue } from "./ProfileFields";
import { SignOutRow } from "./Settings";
import { Avatar, Btn, Card, Cta, Icon, IconDisc, KV, List, Note, Pill, Row, Section, Title, type TrainerIconName } from "./ui/base";
import { Chips, Field } from "./ui/forms";
import { Page, Split, Tiles } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

// 04 Trainer Profile.

const names = (full: string) => { const parts = full.split(" "); return { light: parts.slice(0, -1).join(" "), bold: parts.at(-1)! }; };
const Tags = ({ items }: { items: readonly string[] }) => <div className="flex flex-wrap gap-2">{items.map((s) => <span key={s} className="inline-flex h-9 items-center rounded-full border border-border bg-surface px-4 text-glass-label text-fg-muted">{s}</span>)}</div>;

/** The large photo with the name over it, or initials when there is no photo. */
function PhotoHero({ preview }: { preview?: boolean }) {
  const { view } = usePortal();
  const photo = photoOf(view);
  return (
    <div className="relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-[32px] border border-border-strong bg-surface-glass p-5 sm:min-h-[430px]">
      {photo ? <><Image src={photo} alt={`${view.name}, trainer`} fill unoptimized className="object-cover object-[50%_15%]" /><span aria-hidden className="absolute inset-0 bg-linear-to-t from-bg via-bg/30 to-transparent" /></> : <span className="absolute inset-x-0 top-[22%] grid place-items-center"><Avatar name={view.name} size={72} /></span>}
      <div className="relative space-y-2">
        <div className="flex flex-wrap gap-2"><Pill tone="success" icon="check">Verified by the gym</Pill><Pill tone="white" icon="workouts">Trainer</Pill></div>
        <Title {...names(view.name)} />
        <p className="px-0.5 text-glass-note text-fg-muted">{preview ? `Personal trainer · ${view.profile.experience} coaching` : `@${view.profile.username} · PT at ${view.gym}`}</p>
      </div>
    </div>
  );
}

export const TrainerProfile = portalScreen(function ProfileScreen() {
  const { view } = usePortal();
  const today = dayOf(view.now);
  const unread = view.notifications.filter((n) => !n.read).length;
  const waiting = view.recommendations.filter((r) => r.status === "waiting").length;
  const active = view.clients.filter((c) => ["active", "expiring"].includes(clientState(c, view, today))).length;
  const menu: [TrainerIconName, string, string | undefined, string][] = [
    ["profile", "Edit profile", "Photo, bio and certifications", "/trainer/profile/edit"], ["eye", "Preview as a member", "How your profile looks in the Member App", "/trainer/profile/preview"],
    ["metrics", "My activity", "Sessions and clients", "/trainer/profile/activity"], ["qr", "Shift pass", "Check in and out at the desk", "/trainer/qr"], ["attendance", "Availability", "Hours, time off and leave", "/trainer/schedule/availability"],
    ["bell", "Notifications", unread ? `${unread} unread` : "All read", "/trainer/notifications"], ["mail", "Messages", "Coming later", "/trainer/messages"], ["settings", "Settings", undefined, "/trainer/settings"], ["help", "Help & legal", undefined, "/trainer/help"],
  ];
  return (
    <Split
      left={<><PhotoHero /><Tiles className="rounded-[22px]" items={[{ value: active, label: "active clients" }, { value: weekOf(today).flatMap((d) => onDay(d, view)).length, label: "sessions this week" }, { value: waiting, label: "waiting on clients" }]} /></>}
      right={<>
        <Section title="Specialises in"><Tags items={view.profile.specialisations} /></Section>
        <Section title="Speaks"><Tags items={view.profile.languages} /></Section>
        <List>{menu.map(([icon, title, sub, href]) => <Row key={href} href={href} lead={<IconDisc name={icon} />} title={title} sub={sub} />)}<SignOutRow /></List>
      </>}
    />
  );
});

export const EditProfile = portalScreen(function EditProfileScreen() {
  const { view } = usePortal();
  const { go, busy, problem, errors } = useRun();
  const router = useRouter();
  const [value, setValue] = useState(() => profileValue(view));
  const [adding, setAdding] = useState(false);
  return (
    <Page title="Edit profile" back="/trainer/profile" close>
      <ProfileFields view={view} value={value} onChange={setValue} errors={errors} />
      <Section title="Certifications">
        {view.profile.certifications.length ? <List>{view.profile.certifications.map((c) => <Row key={c.id} lead={<IconDisc name="shield" />} title={c.name} sub={`${c.issuer}${c.validUntil ? ` · valid until ${fullDate(c.validUntil)}` : ""}${c.file ? ` · ${c.file}` : ""}`} end={c.verified ? <Pill tone="success" icon="check">Checked</Pill> : <Pill tone="warning" icon="clock">Pending</Pill>} />)}</List> : <Card><p className="text-glass-note text-fg-muted">None yet. Add certificates the owner can check, so members see them on your profile.</p></Card>}
        <Btn look="glass" onClick={() => setAdding(true)}>Add a certification</Btn>
      </Section>
      <Section title="Set by the owner">
        <Card className="py-1"><dl className="divide-y divide-divider">{[["Name on profile", view.name], ["Training packages and prices", plural(view.offers.length, "pack")], ["Gym floor shift", "Set by the gym"]].map(([label, value]) => <div key={label} className="relative space-y-0.5 py-3 pr-8"><dt className="text-glass-caption text-fg-subtle">{label}</dt><dd className="text-glass-body font-medium">{value}</dd><Icon name="lock" size={16} className="absolute top-1/2 right-0 -translate-y-1/2 text-fg-subtle" /></div>)}</dl></Card>
      </Section>
      {problem && !Object.keys(errors).length && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "profile", value }, "Profile saved").then((ok) => ok && router.push("/trainer/profile"))}>{busy ? "Saving…" : "Save changes"}</Cta>
      <Btn look="ghost" href="/trainer/profile">Cancel</Btn>
      {adding && <CertificationSheet onClose={() => setAdding(false)} />}
    </Page>
  );
});

function CertificationSheet({ onClose }: { onClose: () => void }) {
  const { go, busy, problem, errors } = useRun();
  const [name, setName] = useState("");
  const [issuer, setIssuer] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [file, setFile] = useState<string | null>(null);
  return (
    <Sheet title="Add a certification" onClose={onClose}>
      <p className="text-glass-note text-fg-muted">The owner checks the document before it shows on your profile. Until then it’s marked “Pending” and only you can see it.</p>
      <Field look="above" label="Certification name" value={name} onChange={setName} maxLength={80} error={errors.name} />
      <Field look="above" label="Issued by" value={issuer} onChange={setIssuer} maxLength={80} error={errors.issuer} />
      <Field look="above" label="Valid until (optional)" type="date" value={validUntil} onChange={setValidUntil} error={errors.validUntil} />
      <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-dashed border-border-strong px-4 py-2 text-center text-glass-body font-medium hover:bg-surface has-focus-visible:outline-2 has-focus-visible:outline-ring"><Icon name="plus" size={16} /><span className="min-w-0 truncate">{file ?? "Attach a photo or PDF"}<span className="block text-glass-caption font-normal text-fg-subtle">Prototype only: nothing is uploaded</span></span><input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name.slice(0, 120) ?? null)} /></label>
      {problem && !Object.keys(errors).length && <Note tone="danger" live>{problem}</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "certify", value: { name, issuer, validUntil: validUntil || null, file } }, "Sent to the owner").then((ok) => ok && onClose())}>{busy ? "Sending…" : "Send to the owner"}</Cta>
      <Btn look="ghost" onClick={onClose}>Cancel</Btn>
    </Sheet>
  );
}

export const ProfilePreview = portalScreen(function PreviewScreen() {
  const { view } = usePortal();
  const p = view.profile;
  const checked = p.certifications.filter((c) => c.verified);
  return (
    <Page title="Preview" back="/trainer/profile">
      <p className="flex h-8 w-fit items-center gap-1.5 rounded-full bg-warning px-3.5 text-glass-chip text-accent-fg"><Icon name="eye" size={14} />This is how members see you</p>
      <PhotoHero preview />
      <Card className="space-y-3"><h2 className="text-glass-overline text-fg-overline uppercase">Specialises in</h2><Tags items={p.specialisations} /><h2 className="text-glass-overline text-fg-overline uppercase">Speaks</h2><Tags items={p.languages} /></Card>
      <Card className="space-y-2"><h2 className="text-glass-overline text-fg-overline uppercase">About</h2><p className="text-glass-note whitespace-pre-line">{p.bio}</p>{checked.map((c) => <p key={c.id} className="flex items-center gap-2 text-glass-note"><Icon name="shield" size={16} />{c.name} · {c.issuer}</p>)}</Card>
      <Card className="space-y-1"><h2 className="text-glass-overline text-fg-overline uppercase">Training packs</h2><p className="text-glass-body font-medium">{view.offers.length ? `Single and Buddy packs, ${Math.min(...view.offers.map((o) => o.sessions))} to ${Math.max(...view.offers.map((o) => o.sessions))} sessions` : "No packs available yet"}</p><p className="text-glass-caption text-fg-muted">Prices are set by the gym. Pay at the front desk; nothing is charged in the app.</p></Card>
      <Cta disabled>See packs</Cta>
      <Btn look="glass" disabled>Choose a slot</Btn>
      <p className="text-glass-caption text-fg-subtle">Buttons are switched off in this preview.</p>
    </Page>
  );
});

export const Activity = portalScreen(function ActivityScreen() {
  const { view } = usePortal();
  const [period, setPeriod] = useState<"month" | "week" | "all">("month");
  const today = dayOf(view.now);
  const from = period === "month" ? addDays(today, -29) : period === "week" ? weekOf(today)[0]! : view.joined;
  const inside = (at: string | null) => !!at && dayOf(at) >= from && dayOf(at) <= today;
  const past = view.bookings.filter((b) => inside(b.start));
  const count = (s: string) => past.filter((b) => b.status === s).length;
  const answered = view.recommendations.filter((r) => ["accepted", "declined"].includes(r.status) && inside(r.decided));
  const rows = [["Completed", count("completed")], ["Member cancelled, 12 h+ ahead · none used", count("cancelled_early")], ["Late cancellations · used", count("cancelled_late")], ["No-shows · used", count("no_show")], ["Cancelled by you · none used", count("cancelled_by_trainer")]] as const;
  const state = (s: string) => view.clients.filter((c) => clientState(c, view, today) === s).length;
  return (
    <Page title="My activity" back="/trainer/profile">
      <Chips label="Period" value={period} onChange={setPeriod} options={[["month", "Last 30 days"], ["week", "This week"], ["all", "Since joining"]]} />
      <p className="text-glass-caption text-fg-muted">{fullDate(from)} – {fullDate(today)}</p>
      <Tiles className="rounded-[22px]" items={[{ value: count("completed"), label: "sessions completed" }, { value: new Set(past.filter((b) => b.status === "completed").flatMap((b) => view.packs.find((p) => p.id === b.packId)!.clientIds)).size, label: "clients trained" }, { value: `${answered.filter((r) => r.status === "accepted").length} of ${answered.length}`, label: "accepted by clients" }]} />
      <Section title="Bookings"><Card className="py-1"><dl className="divide-y divide-divider">{rows.map(([k, v]) => <KV key={k} label={k}>{v}</KV>)}<KV label="Total past bookings">{rows.reduce((n, [, v]) => n + v, 0)}</KV></dl></Card></Section>
      <Section title="Clients today"><Card className="py-1"><dl className="divide-y divide-divider"><KV label="Active">{state("active")}</KV><KV label="Package expiring">{state("expiring")}</KV><KV label="No sessions left or completed">{state("completed")}</KV><KV label="Inactive">{state("inactive")}</KV><KV label="Training here since">{monthYear(view.joined)}</KV></dl></Card></Section>
      <Section title="Pay and payouts"><Note icon="lock">Pay isn’t shown in the Trainer Portal. Ask the gym owner about your sessions, packages or payouts.</Note></Section>
    </Page>
  );
});
