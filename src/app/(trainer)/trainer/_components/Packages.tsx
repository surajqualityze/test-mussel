"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { balanceOf, categoryName, dayMonth, first, midDay, fullDate, packName, packSize, plural, rupees } from "@/features/trainer/format";
import { dayOf } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { ClientPack, PackCategory, PackOffer, TrainerView } from "@/services/contracts/trainer";
import { packCategories } from "@/types/trainer";
import { photoOf, portalScreen, usePortal } from "./portal";
import { Faces } from "./rows";
import { Avatar, Btn, Card, Icon, IconDisc, KV, List, Note, Pill, Row, Section, StateCard, Title } from "./ui/base";
import { CategoryDot, CategoryPill, categoryText } from "./ui/category";
import { Chips } from "./ui/forms";
import { Page, Tiles } from "./ui/layout";
import { Sheet } from "./ui/overlay";
import { useRun } from "./use-run";

// 06 Packages. The owner sets prices, sessions and validity; a trainer reads them (C-68, TR-2).

type PackGroup = "active" | "expiring" | "completed";
const inGroup = (p: ClientPack, g: PackGroup, v: TrainerView) => { const s = balanceOf(p, v).state; return g === "completed" ? s === "completed" || s === "expired" : g === "expiring" ? s === "expiring" : s === "active" || s === "expiring"; };
const months = (n: number) => plural(n, "month");

export const PackagesHome = portalScreen(function PackagesScreen() {
  const { view } = usePortal();
  const count = (g: PackGroup) => view.packs.filter((p) => inGroup(p, g, view)).length;
  const kind = (buddy: boolean) => view.offers.filter((o) => o.buddy === buddy);
  const priced = (list: PackOffer[]) => { const none = list.filter((o) => o.price === null).length; return `${list.length} packs · ${list.length - none} priced${none ? `, ${none} not configured` : ""}`; };
  return (
    <Page title="Training packages" back="/trainer/clients">
      <Title overline={`${view.name} · @${view.profile.username}`} light="Your" bold="packages" />
      <p className="text-glass-note text-fg-muted">Training packages are separate from gym memberships. A membership gives gym access; a package gives a set number of sessions with you.</p>
      <Tiles items={[{ value: count("active"), label: "Active client packages" }, { value: <span className={cn(count("expiring") && "text-warning-text")}>{count("expiring")}</span>, label: "Expiring client packages" }, { value: count("completed"), label: "Completed client packages" }]} />
      {view.packs.length > 0 && <Btn look="glass" href="/trainer/packages/clients">See client packages</Btn>}
      <Section title="Available to you">
        <div className="space-y-4">
          <Card className="py-1"><Row href="/trainer/packages/single" lead={<IconDisc name="profile" size={44} />} title="Single packs" sub={`1 member · ${priced(kind(false))}`} /></Card>
          <Card className="py-1"><Row href="/trainer/packages/buddy" lead={<IconDisc name="group" size={44} />} title="Buddy packs" sub={`2 members, shared pool · ${priced(kind(true))}`} /></Card>
        </div>
      </Section>
      <Section title="Categories"><Card className="flex flex-wrap gap-2">{packCategories.map((c) => <CategoryPill key={c} category={c} plain />)}</Card></Section>
      <Note icon="lock">Prices, sessions and validity are set by the gym owner. You can view them but not change them.</Note>
    </Page>
  );
});

/** Single and Buddy packs with filters (Figma 306:41870 phone, 325:41562 tablet). */
export const PackOffers = portalScreen(function OffersScreen({ buddy }: { buddy: boolean }) {
  const { view } = usePortal();
  const [category, setCategory] = useState<PackCategory | "all">("all");
  const [duration, setDuration] = useState("all");
  const [filtering, setFiltering] = useState(false);
  const shown = view.offers.filter((o) => o.buddy === buddy && (category === "all" || o.category === category) && (duration === "all" || o.months === Number(duration)));
  const reset = () => { setCategory("all"); setDuration("all"); };
  const durations = [["all", "All"], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), `${i + 1} mo`] as const)] as const;
  const filtered = category !== "all" || duration !== "all";
  const dropdown = (label: string, value: string, on: boolean) => <button type="button" onClick={() => setFiltering(true)} className={cn("flex h-[54px] min-w-0 cursor-pointer items-center gap-2 rounded-full border bg-surface px-4 text-left backdrop-blur-[24px] hover:bg-surface-raised", on ? "border-accent bg-surface-glass" : "border-border-strong")}><span className="min-w-0 flex-1"><span className="block text-glass-caption text-fg-muted">{label}</span><span className="block truncate text-glass-label text-fg">{value}</span></span><Icon name="chevron-down" size={18} /></button>;
  return (
    <Page title="Personal training packs" back="/trainer/packages" wide>
      <Card className="flex items-center gap-3 p-3">
        <Avatar name={view.name} photo={photoOf(view)} size={64} className="rounded-[18px]" />
        <p className="min-w-0"><span className="block text-glass-body font-medium">{view.name}</span><span className="block text-glass-caption">@{view.profile.username} · {view.gym}</span><span className="block text-glass-caption text-fg-muted">{view.profile.specialisations.slice(0, 3).join(" · ")}</span></p>
      </Card>
      <nav aria-label="Pack type" className="flex gap-6 border-b border-divider px-1">
        {[["single", "Single packs"], ["buddy", "Buddy packs"]].map(([path, label]) => { const on = (path === "buddy") === buddy; return <Link key={path} href={`/trainer/packages/${path}`} aria-current={on ? "page" : undefined} className={cn("-mb-px flex min-h-11 items-center border-b-2 text-glass-chip uppercase", on ? "border-accent" : "border-transparent text-fg-subtle hover:text-fg")}>{label}</Link>; })}
      </nav>
      <div className="grid grid-cols-2 gap-2.5 md:hidden">{dropdown("Category", category === "all" ? "All categories" : categoryName[category], category !== "all")}{dropdown("Duration", duration === "all" ? "All durations" : months(Number(duration)), duration !== "all")}</div>
      <div className="hidden space-y-3 md:block">
        <Chips label="Category" value={category} onChange={setCategory} options={[["all", "All categories"], ...packCategories.map((c) => [c, categoryName[c]] as const)]} />
        <Chips label="Duration" value={duration} onChange={setDuration} options={durations} />
      </div>
      {buddy && <Note tone="info" icon="group">Buddy packs are for two members, each with their own account. The owner sets how sessions are shared: one shared pool. Both members see this rule before they request.</Note>}
      {filtered && <p role="status" className="text-glass-note text-fg-muted">{plural(shown.length, "pack")} match{shown.length === 1 && "es"}</p>}
      {shown.length ? <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{shown.map((o) => <li key={o.id}><OfferCard offer={o} /></li>)}</ul>
        : view.offers.length ? <StateCard icon="search" title="No packs match" actions={<Btn onClick={reset}>Reset filters</Btn>}><p>The gym doesn’t sell a {buddy ? "Buddy" : "Single"} pack with these filters.</p></StateCard>
        : <StateCard icon="library" title="No packages available to you yet"><p>The gym owner hasn’t assigned any training packages to you. Members can’t request training with you until they do.</p></StateCard>}
      <Note icon="lock">Prices, sessions and validity are set by the gym owner. You can view them but not change them. Demo prices for illustration.</Note>
      {filtering && (
        <Sheet title="Filter packages" onClose={() => setFiltering(false)}>
          <h3 className="text-glass-overline text-fg-overline uppercase">Category</h3>
          <Chips label="Category" value={category} onChange={setCategory} options={[["all", "All categories"], ...packCategories.map((c) => [c, categoryName[c]] as const)]} />
          <h3 className="text-glass-overline text-fg-overline uppercase">Duration</h3>
          <Chips label="Duration" value={duration} onChange={setDuration} options={durations} />
          <Btn onClick={() => setFiltering(false)}>Show {plural(shown.length, "package")}</Btn>
          <Btn look="ghost" onClick={reset}>Reset filters</Btn>
        </Sheet>
      )}
    </Page>
  );
});

const Count = ({ offer: o }: { offer: PackOffer }) => <span className={cn("flex min-w-[61px] flex-col items-center", categoryText[o.category])}><span className="text-glass-count">{o.sessions}</span><span className="text-glass-chip">SESSIONS</span></span>;
function Price({ offer: o }: { offer: PackOffer }) {
  if (o.price === null) return <span className="min-w-0 flex-1"><span className="block text-glass-body font-medium text-fg-muted">Price not configured</span><span className="block text-glass-caption text-fg-subtle">The gym owner hasn’t set a price yet</span></span>;
  const each = Math.round(o.price / o.sessions);
  return <span className="min-w-0 flex-1"><span className="block text-glass-stat">{rupees(o.price)}</span><span className="block text-glass-caption text-fg-muted">{rupees(each)} / session</span>{o.buddy && <span className="flex gap-1.5 text-glass-caption text-fg-muted"><Icon name="group" size={13} />2 members · {rupees(each / 2)} each / session</span>}</span>;
}

function OfferCard({ offer: o }: { offer: PackOffer }) {
  return (
    <Link href={`/trainer/packages/offers/${o.id}`} className="flex h-full flex-col justify-between gap-3 rounded-[24px] border border-border-strong bg-surface p-[18px] backdrop-blur-[24px] hover:bg-surface-raised">
      <span className="flex items-center gap-4"><Count offer={o} /><Price offer={o} /><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-fg"><Icon name="arrow-right" size={18} /></span></span>
      <span className="flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-3 text-glass-note"><span className="flex items-center gap-2 text-fg-muted"><Icon name="timer" size={16} />Valid for {months(o.months)}</span><CategoryPill category={o.category} /></span>
    </Link>
  );
}

export const OfferDetails = portalScreen(function OfferScreen() {
  const { view } = usePortal();
  const id = useParams<{ id: string }>().id;
  const o = view.offers.find((x) => x.id === id);
  if (!o) return <Page title="Package details" back="/trainer/packages"><StateCard icon="library" title="This package isn’t available" actions={<Btn href="/trainer/packages">See your packages</Btn>} /></Page>;
  const sold = view.packs.filter((p) => p.offerId === o.id && inGroup(p, "active", view));
  return (
    <Page title="Package details" back={`/trainer/packages/${o.buddy ? "buddy" : "single"}`}>
      <Card tone="strong" className="space-y-3"><div className="flex items-center gap-4"><Count offer={o} /><Price offer={o} /></div><div className="flex flex-wrap gap-2"><CategoryPill category={o.category} /><Pill>{o.buddy ? "Buddy · 2 members" : "Single · 1 member"}</Pill>{o.price !== null && <Pill tone="warning">Demo price</Pill>}</div></Card>
      <Card className="py-1"><dl className="divide-y divide-divider">
        <KV label="Sessions">{o.sessions}{o.buddy && ", shared"}</KV><KV label="Validity">{months(o.months)} from activation</KV><KV label="Activates">When reception records payment</KV><KV label="Payment">At the desk: cash, UPI or bank transfer</KV>
        <KV label="Price set by">Gym owner</KV><KV label="Cancel 12 h+ ahead">No session used</KV><KV label="Late cancel or no-show">1 session used</KV><KV label="Unused at expiry">Expire (owner setting)</KV><KV label="Renewal">Never automatic</KV>
      </dl></Card>
      <Note icon="lock">You can’t change this package’s price, sessions or validity. Members who already bought it keep the terms they bought.</Note>
      <Section title="Your clients on this package">
        {sold.length ? <List>{sold.map((p) => { const people = p.clientIds.map((c) => view.clients.find((x) => x.id === c)!); return <Row key={p.id} href={`/trainer/packages/clients/${p.id}`} lead={<Faces names={people.map((x) => x.name)} />} title={people.map((x) => x.name).join(" + ")} sub={`${p.id} · ${balanceOf(p, view).left} left · to ${dayMonth(p.expires)}`} />; })}</List> : <Card><p className="text-glass-note text-fg-muted">None of your clients has this package right now.</p></Card>}
      </Section>
    </Page>
  );
});

function PackPill({ pack, view }: { pack: ClientPack; view: TrainerView }) {
  const { state, left } = balanceOf(pack, view);
  if (state === "active") return <Pill tone="success">Active</Pill>;
  if (state === "expiring") return <Pill tone="warning">Expiring</Pill>;
  if (left > 0) return <Pill icon="clock">Expired</Pill>;
  return pack.expires >= dayOf(view.now) ? <Pill tone="danger">Used up</Pill> : <Pill icon="check">Completed</Pill>;
}

export const ClientPackages = portalScreen(function ClientPackagesScreen() {
  const { view } = usePortal();
  const [group, setGroup] = useState<PackGroup>("active");
  const list = view.packs.filter((p) => inGroup(p, group, view));
  return (
    <Page title="Client packages" back="/trainer/packages" wide>
      <Chips label="Show" value={group} onChange={setGroup} options={(["active", "expiring", "completed"] as const).map((g) => [g, `${g[0]!.toUpperCase()}${g.slice(1)} ${view.packs.filter((p) => inGroup(p, g, view)).length}`] as const)} />
      {group === "expiring" && <Note tone="warning" icon="clock">Expiring packages don’t renew on their own. You can remind the member; buying a new package happens at the desk.</Note>}
      {group === "completed" && <Note>Ended packages stay in history and are never deleted. Used up = all sessions used; Expired = validity ran out.</Note>}
      {list.length ? (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map((p) => {
          const people = p.clientIds.map((c) => view.clients.find((x) => x.id === c)!);
          const use = balanceOf(p, view);
          return (
            <li key={p.id}><Link href={`/trainer/packages/clients/${p.id}`} className="flex h-full items-center gap-3 rounded-[24px] border border-border-strong bg-surface p-4 backdrop-blur-[24px] hover:bg-surface-raised">
              <Faces names={people.map((x) => x.name)} />
              <span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{people.map((x) => x.name).join(" + ")}</span><span className="block text-glass-caption text-fg-muted">{people.map((x) => `@${x.username}`).join(" · ")}</span><span className="block text-glass-caption text-fg-muted">{packName(p)} · {p.id}</span><span className="block text-glass-caption text-fg-muted">{dayMonth(p.start)} – {fullDate(p.expires)}</span></span>
              <span className="flex flex-col items-end gap-1"><span className="text-glass-body font-medium">{use.state === "completed" ? `${use.used} of ${p.sessions}` : `${use.left} ${use.state === "expired" ? "unused" : "left"}`}</span><PackPill pack={p} view={view} /></span>
            </Link></li>
          );
        })}</ul>
      ) : <StateCard icon="library" title={`No ${group} packages`}><p>Packages appear here when reception records a client’s payment.</p></StateCard>}
    </Page>
  );
});

/** One client package: where its sessions are, and what uses one (Figma "PT-0142"). */
export const ClientPackage = portalScreen(function ClientPackageScreen() {
  const { view } = usePortal();
  const { go, busy, problem } = useRun();
  const id = useParams<{ id: string }>().id;
  const p = view.packs.find((x) => x.id === id);
  if (!p) return <Page title="Package" back="/trainer/packages/clients"><StateCard icon="library" title="This package isn’t one of your clients’" actions={<Btn href="/trainer/packages/clients">See client packages</Btn>} /></Page>;
  const use = balanceOf(p, view);
  const people = p.clientIds.map((c) => view.clients.find((x) => x.id === c)!);
  const count = (s: string) => view.bookings.filter((b) => b.packId === p.id && b.status === s).length;
  const parts = [[count("completed"), "bg-fg", "completed"], [count("cancelled_late"), "bg-warning", "late cancellations"], [count("no_show"), "bg-danger", "no-shows"], [use.booked, "bg-info-text", "booked"], [use.requested, "bg-border-strong", "requested"]] as const;
  const price = view.offers.find((o) => o.id === p.offerId)?.price;
  const names = people.map((x) => first(x.name)).join(" and ");
  return (
    <Page title={p.id} back="/trainer/packages/clients">
      <Card tone="strong" className="space-y-1.5">
        <div className="flex items-center gap-2 text-glass-body font-medium"><CategoryDot category={p.category} /><span className="flex-1">{packName(p)}</span><PackPill pack={p} view={view} /></div>
        <dl className="divide-y divide-divider">
          {people.map((c, i) => <KV key={c.id} label={people.length > 1 ? `Client ${i + 1}` : "Client"}><Link href={`/trainer/clients/${c.id}`} className="underline-offset-4 hover:underline">{c.name} · @{c.username}</Link></KV>)}
          <KV label="Trainer">{view.name} · @{view.profile.username}</KV><KV label="Started">{fullDate(p.start)}</KV><KV label="Valid until">{fullDate(p.expires)}</KV>
          <KV label={`${packSize(p)} price`} icon="lock">{price ? rupees(price) : "Not configured"}</KV>
        </dl>
      </Card>
      <Section title={`Where the ${p.sessions} sessions are`}>
        <Card className="space-y-2 p-[18px]">
          <div role="img" aria-label={parts.map(([n, , t]) => `${n} ${t}`).join(", ")} className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-track">{parts.map(([n, colour, t]) => n > 0 && <span key={t} className={colour} style={{ width: `${(n / p.sessions) * 100}%` }} />)}</div>
          <div className="divide-y divide-divider">
            <Row title="Used" sub={`Completed ${count("completed")} · late cancellation ${count("cancelled_late")} · no-show ${count("no_show")}`} end={<span className="text-glass-stat">{use.used}</span>} />
            <Row title={use.state === "expired" ? "Unused" : "Remaining"} sub={`Booked ${use.booked} · requested ${use.requested} · not yet booked ${Math.max(0, use.free - use.requested)}`} end={<span className="text-glass-stat">{use.left}</span>} />
          </div>
        </Card>
      </Section>
      <Section title="When a session is used">
        <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Completed session">1 used</KV><KV label="Late cancel (under 12 h)">1 used</KV><KV label="No-show">1 used</KV><KV label="Cancelled 12 h+ ahead">None used</KV><KV label="Cancelled by you">None used</KV></dl></Card>
      </Section>
      {(use.state === "expiring" || use.state === "completed") && (p.reminded ? <Note tone="info" icon="check">You reminded {names} {midDay(dayOf(p.reminded), view.now)}. Buying a new package happens at the desk.</Note> : <Btn look="glass" disabled={busy} onClick={() => void go({ type: "remind", packId: p.id }, `Reminder sent to ${names}`)}>Send renewal reminder</Btn>)}
      {problem && <Note tone="danger" live>{problem}</Note>}
    </Page>
  );
});
