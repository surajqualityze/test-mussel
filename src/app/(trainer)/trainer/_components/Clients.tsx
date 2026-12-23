"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { balanceOf, dayMonth, first, handle, nextBooking, packName, packOf, plural, weekOf, when } from "@/features/trainer/format";
import { onDay } from "@/features/trainer/agenda";
import { clientState, dayOf, type ClientState } from "@/lib/trainer/rules";
import { cn } from "@/lib/utils";
import type { TrainerClient, TrainerView } from "@/services/contracts/trainer";
import { ClientProfile } from "./ClientProfile";
import { portalScreen, usePortal } from "./portal";
import { ClientPill, meterTone } from "./rows";
import { Avatar, Btn, Card, Icon, IconDisc, Meter, Note, RoundButton, Row, Skeleton, StateCard, Title } from "./ui/base";
import { Chips, RadioCards, SearchField } from "./ui/forms";
import { Page } from "./ui/layout";
import { Sheet } from "./ui/overlay";

type Filter = "all" | ClientState;
type Sort = "next" | "name" | "left" | "expiry";
const sorts: readonly { value: Sort; label: string; sub: string }[] = [
  { value: "next", label: "Next session", sub: "Soonest first" }, { value: "name", label: "Name", sub: "A to Z" },
  { value: "left", label: "Sessions remaining", sub: "Fewest first" }, { value: "expiry", label: "Expiry date", sub: "Soonest first" },
];

/** The client list, with the profile beside it from 1024 px (Figma 325:41239). */
export const Clients = portalScreen(function ClientsScreen() {
  const { view } = usePortal();
  const id = useParams<{ id?: string }>().id;
  const chosen = view.clients.find((c) => c.id === id);
  if (id && !chosen) return <NotFound />;
  if (!view.clients.length) return <div className="max-w-[640px] space-y-4"><Head view={view} /><NoClients /></div>;
  const shown = chosen ?? view.clients[0]!;
  return (
    <div className="lg:grid lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-11">
      <div className={cn("min-w-0 space-y-4", id && "max-lg:hidden")}><Head view={view} /><ClientList view={view} selected={shown.id} /></div>
      <div className={cn("min-w-0", !id && "max-lg:hidden")}>
        <div className="mb-4 lg:hidden"><Page title="Client" back="/trainer/clients" wide>{null}</Page></div>
        <ClientProfile key={shown.id} client={shown} />
      </div>
    </div>
  );
}, <Skeleton heights={[48, 36, 120, 148, 148, 148]} />);

const Head = ({ view }: { view: TrainerView }) => (
  <div className="flex items-end justify-between gap-3">
    <div><p className="px-0.5 text-glass-caption text-fg-muted">{view.name} · @{view.profile.username}</p><Title light="Your" bold="clients" /></div>
    <RoundButton icon="library" label="Training packages" href="/trainer/packages" />
  </div>
);

const NotFound = () => <Page title="Client" back="/trainer/clients"><StateCard icon="search" title="This client isn’t yours" actions={<Btn href="/trainer/clients">See your clients</Btn>}><p>Only clients the gym assigned to you open here.</p></StateCard></Page>;

function NoClients() {
  return (
    <>
      <StateCard icon="group" title="No clients yet" actions={<Btn href="/trainer/packages">View your packages</Btn>}><p>The gym owner assigns clients to you. When a member’s request for one of your packages is paid at the desk, they appear here.</p></StateCard>
      <Note>You can’t add clients yourself. Ask the owner if someone is missing.</Note>
    </>
  );
}

function ClientList({ view, selected }: { view: TrainerView; selected: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("next");
  const [sorting, setSorting] = useState(false);
  const today = dayOf(view.now);
  const rows = view.clients.map((client) => {
    const pack = packOf(client, view);
    const next = nextBooking(pack, view);
    return { client, state: clientState(client, view, today), left: pack ? balanceOf(pack, view).left : -1, next: next?.start ?? "9", expires: pack?.expires ?? "9" };
  });
  // "Active" counts everyone with sessions to use, so an expiring package is in both.
  const has = (r: (typeof rows)[number], f: Filter) => f === "all" || r.state === f || (f === "active" && r.state === "expiring");
  const count = (f: Filter) => rows.filter((r) => has(r, f)).length;
  const q = query.trim().toLowerCase().replace(/^@/, "");
  const found = rows.filter((r) => has(r, filter) && (r.client.name.toLowerCase().includes(q) || handle(r.client).toLowerCase().includes(q)));
  found.sort((a, b) => ({ next: a.next.localeCompare(b.next), name: 0, left: a.left - b.left, expiry: (a.expires < today ? 1 : 0) - (b.expires < today ? 1 : 0) || a.expires.localeCompare(b.expires) })[sort] || a.client.name.localeCompare(b.client.name));
  const week = weekOf(today).flatMap((d) => onDay(d, view)).length;
  const clear = () => { setQuery(""); setFilter("all"); };

  return (
    <>
      <SearchField label="Search name or @username" value={query} onChange={setQuery} />
      <Chips label="Show" value={filter} onChange={(f) => { setFilter(f); if (f === "expiring") setSort("expiry"); }} options={(["all", "active", "expiring", "completed", "inactive"] as const).map((f) => [f, `${f[0]!.toUpperCase()}${f.slice(1)} ${count(f)}`] as const)} />
      {filter === "all" && !q && (
        <>
          <Card className="space-y-3 lg:hidden">
            <dl className="grid grid-cols-4 gap-2">
              {[[count("active"), "active clients"], [view.packs.filter((p) => ["active", "expiring"].includes(balanceOf(p, view).state)).length, "active packages"], [rows.filter((r) => r.left > 0 && r.state !== "inactive").length, "with sessions left"], [count("expiring"), "expiring soon"]].map(([n, label], i) => <div key={label} className="flex flex-col"><dt className="order-2 text-glass-caption text-fg-muted">{label}</dt><dd className={cn("text-glass-stat", i === 3 && "text-warning-text")}>{n}</dd></div>)}
            </dl>
            <p className="flex items-center gap-2 border-t border-divider pt-3 text-glass-note"><Icon name="attendance" size={16} />{plural(week, "client session")} this week · {onDay(today, view).length} today</p>
          </Card>
          <Card className="py-1 lg:hidden"><Row href="/trainer/packages" lead={<IconDisc name="library" />} title="Training packages" sub="Single and Buddy packs available to you" /></Card>
        </>
      )}
      {filter === "expiring" && <Note tone="warning" icon="clock">Expiring = package ends within 14 days, or 3 or fewer sessions left. The owner can change this rule.</Note>}
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="px-0.5 text-glass-note text-fg-muted">{q ? `${plural(found.length, "result")} for “${query.trim()}”` : plural(found.length, "client")}</p>
        <button type="button" onClick={() => setSorting(true)} className="relative flex h-[34px] cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3 text-glass-chip before:absolute before:-inset-1.5 hover:bg-surface-raised"><Icon name="swap" size={14} />Sort: {sorts.find((s) => s.value === sort)!.label}</button>
      </div>
      {found.length ? <ul className="space-y-3">{found.map((r) => <li key={r.client.id}><ClientCard client={r.client} view={view} selected={r.client.id === selected} /></li>)}</ul> : (
        <StateCard icon="search" title={q ? `No clients match “${query.trim()}”` : "Nobody here right now"} actions={<Btn onClick={clear}>{q ? "Clear search" : "Show all clients"}</Btn>}><p>{q ? "Search by name or @username. Only clients assigned to you appear here." : "Clients move between these groups as their packages are used."}</p></StateCard>
      )}
      {sorting && <Sheet title="Sort clients" onClose={() => setSorting(false)}><RadioCards label="Sort clients" value={sort} onChange={setSort} options={sorts} /><Btn onClick={() => setSorting(false)}>Done</Btn></Sheet>}
    </>
  );
}

function ClientCard({ client, view, selected }: { client: TrainerClient; view: TrainerView; selected: boolean }) {
  const pack = packOf(client, view); // none yet when the owner assigned them without a sale
  const use = pack && balanceOf(pack, view);
  const next = nextBooking(pack, view);
  const buddy = pack?.clientIds.find((x) => x !== client.id);
  return (
    <Link href={`/trainer/clients/${client.id}`} className={cn("block space-y-2.5 rounded-[24px] border bg-surface p-4 backdrop-blur-[24px] transition-colors hover:bg-surface-raised", selected ? "border-border-strong lg:border-accent lg:outline lg:outline-accent" : "border-border-strong")}>
      <span className="flex items-center gap-3">
        <Avatar name={client.name} size={44} />
        <span className="min-w-0 flex-1"><span className="block text-glass-body font-medium">{client.name}</span><span className="block text-glass-caption text-fg-muted">{handle(client)}</span><span className="block text-glass-caption text-fg-subtle">{pack ? packName(pack) : "No package yet"}{buddy && ` with ${first(view.clients.find((c) => c.id === buddy)!.name)}`}</span></span>
        <ClientPill client={client} view={view} />
      </span>
      {pack && use && <><Meter label={`${client.name}: sessions used`} value={use.used / pack.sessions} tone={meterTone(use.state, use.left)} />
      <span className="flex justify-between gap-3 text-glass-note"><span>{use.used} of {pack.sessions} used · {use.left} left</span><span className="text-glass-caption text-fg-muted">{pack.expires < dayOf(view.now) ? "ended" : "to"} {dayMonth(pack.expires)}</span></span></>}
      <span className="flex items-center gap-2 border-t border-divider pt-2.5 text-glass-note text-fg-muted"><Icon name="clock" size={16} /><span className="flex-1">{next ? `Next · ${when(next.start, view.now)}${next.status === "pending" ? " (pending)" : ""}` : "No upcoming session"}</span><Icon name="chevron-right" size={16} className="text-fg-subtle" /></span>
    </Link>
  );
}
