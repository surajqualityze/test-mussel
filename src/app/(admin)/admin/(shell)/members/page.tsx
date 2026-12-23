"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAccount, useDirectory } from "@/features/admin-members/data";
import { addDays, daysBetween } from "@/lib/iso-date";
import type { DirectoryMember } from "@/services/contracts/members";
import type { IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Meter } from "../charts";
import { Avatar, chip, Details, Empty, Heading, isActive, MemberPill, Note, Pending, Pill, plural, profile, Search, Segmented, small, smallPrimary, stack, Stats, Table, time, Workspace, type Desk } from "../desk";
import { Export } from "../reports/export";
import { displayDate, Overlay, primary, secondary } from "./controls";

const filters = ["All", "Active", "Expiring soon", "Expired", "Inactive"] as const;
type Filter = (typeof filters)[number] | "Frozen";
/** Same rules as the Overview tiles, so a tile and the list it opens always agree. */
const inFilter = (m: DirectoryMember, filter: string) =>
  filter === "All" ? true
  : filter === "Inactive" ? m.status === "inactive"
  : m.status !== "active" ? false
  : filter === "Active" ? isActive(m)
  : filter === "Expiring soon" ? m.expiring
  : m.validity.status === filter.toLowerCase();

export default function MembersPage() {
  return <Workspace>{(desk) => (desk.gate.permissions.includes("members.view") ? <Suspense><Directory {...desk} key={desk.gate.session.userId} /></Suspense> : null)}</Workspace>;
}

const blank = { filter: "All" as Filter, search: "", plan: "", due: false, visit: "", from: "", to: "", account: "" };

function Directory({ gate, today, now }: Desk) {
  const query = useDirectory(gate.session.gymId, gate.session.userId);
  const params = useSearchParams();
  const asked = params.get("filter") as Filter | null;
  const [view, set] = useState({
    ...blank,
    ...(asked && [...filters, "Frozen"].includes(asked) && { filter: asked }),
    due: params.get("due") === "1" && gate.permissions.includes("payments.view_all"),
    visit: params.get("visit") ?? "",
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
  });
  const [selected, select] = useState<DirectoryMember["id"]>();
  const input = useRef<HTMLInputElement>(null);
  const focus = params.has("search");
  useEffect(() => {
    if (focus) input.current?.focus();
    function shortcut(event: KeyboardEvent) {
      if (!selected && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [selected, query.status, focus]);

  if (query.status !== "ready") return <><Heading name="Members" /><Pending query={query} title="Members" /></>;
  const members = query.data;
  const change = (next: Partial<typeof view>) => set({ ...view, ...next });
  const counts = filters.map((f) => members.filter((m) => inFilter(m, f)).length);
  const plans = [...new Set(members.flatMap((m) => m.validity.planName ?? []))].sort();
  const waiting = (state: string) => members.filter((m) => m.status === "active" && m.account.state === state).length;
  const term = view.search.trim().toLowerCase();
  const rows = members.filter(
    (m) =>
      inFilter(m, view.filter) &&
      (!view.plan || m.validity.planName === view.plan) &&
      (!view.due || m.balanceDue) &&
      (!view.account || (m.status === "active" && m.account.state === view.account)) &&
      (!view.visit || (view.visit === "never" ? !m.lastVisit : !m.lastVisit || daysBetween(m.lastVisit, today) >= Number(view.visit))) &&
      (!view.from || m.joinedOn >= view.from) &&
      (!view.to || m.joinedOn <= view.to) &&
      [m.fullName, m.phone, m.email, m.memberCode].some((v) => v?.toLowerCase().includes(term)),
  );
  const month = today.slice(0, 7);
  const member = members.find((m) => m.id === selected);
  const seen = (d: IsoDate | null) => (!d ? "—" : d === today ? "Today" : d === addDays(today, -1) ? "Yesterday" : displayDate(d));
  const joined = view.from === month + "-01" && !view.to ? "month" : view.from === month.slice(0, 4) + "-01-01" && !view.to ? "year" : view.from || view.to ? "range" : "";
  const expiring = view.filter === "Expiring soon";

  return (
    <section className={stack}>
      <Heading name="Members" subtitle={expiring ? plural(counts[2]!, "membership") + " end in the next 7 days" : plural(counts[0]!, "member") + " · " + counts[1] + " active · updated " + time(now)}>
        <Export
          gate={gate}
          label="Export CSV"
          sheets={[{ name: "Members", personal: true, rows: [["Member", "Code", "Phone", "Email", "Plan", "Status", "Joined", "Expires", "Last visit"], ...rows.map((m) => [m.fullName, m.memberCode, m.phone, m.email, m.validity.planName, m.status === "inactive" ? "inactive" : m.validity.status, m.joinedOn, m.validity.effectiveEndDate, m.lastVisit])] }]}
        />
        {gate.permissions.includes("members.create") && (
          <Link href="/admin/members/add" className={primary}>
            <NavIcon name="Plus" /> Add member
          </Link>
        )}
      </Heading>
      {!gate.session.staffRoles.includes("owner") && <Note>Receptionist view: export, deactivation and balances across members are owner-only.</Note>}
      <Stats
        values={{
          "Total members": { value: counts[0], icon: "Members", note: "+" + members.filter((m) => m.joinedOn.startsWith(month)).length + " this month", tone: "success", onClick: () => set(blank) },
          Active: { value: counts[1], icon: "Check", note: "Includes frozen and grace", tone: "success", onClick: () => set({ ...blank, filter: "Active" }) },
          "Expiring soon": { value: counts[2], icon: "Clock", note: "Next 7 days", tone: "neutral", onClick: () => set({ ...blank, filter: "Expiring soon" }) },
          Expired: { value: counts[3], icon: "Alert", note: "Not renewed", tone: "danger", onClick: () => set({ ...blank, filter: "Expired" }) },
        }}
      />
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search ref={input} label="Search members" placeholder="Search name, phone, MH- code, email" value={view.search} change={(search) => change({ search })} />
          <Segmented label="Status" items={view.filter === "Frozen" ? [...filters, "Frozen"] : filters} counts={view.filter === "Frozen" ? [...counts, members.filter((m) => inFilter(m, "Frozen")).length] : counts} selected={view.filter} choose={(f) => change({ filter: f as Filter })} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Plan" value={view.plan} onChange={(e) => change({ plan: e.target.value })} className={cn(chip, view.plan && "border-accent-text bg-(--admin-selected)")}>
            <option value="">Plan</option>
            {plans.map((name) => <option key={name}>{name}</option>)}
          </select>
          {gate.permissions.includes("payments.view_all") && (
            <button type="button" aria-pressed={view.due} onClick={() => change({ due: !view.due })} className={chip}>Balance due</button>
          )}
          <select aria-label="Last visit" value={view.visit} onChange={(e) => change({ visit: e.target.value })} className={cn(chip, view.visit && "border-accent-text bg-(--admin-selected)")}>
            <option value="">Last visit</option>
            <option value="7">Not in 7 days</option>
            <option value="14">Not in 14 days</option>
            <option value="30">Not in 30 days</option>
            <option value="never">Never visited</option>
          </select>
          <select
            aria-label="Joined"
            value={joined}
            onChange={(e) => change({ from: e.target.value === "month" ? month + "-01" : e.target.value === "year" ? month.slice(0, 4) + "-01-01" : "", to: "" })}
            className={cn(chip, joined && "border-accent-text bg-(--admin-selected)")}
          >
            <option value="">Joined</option>
            <option value="month">This month</option>
            <option value="year">This year</option>
            {joined === "range" && <option value="range">{[view.from, view.to].filter(Boolean).map((d) => displayDate(d)).join(" – ")}</option>}
          </select>
          {([["issued", "Awaiting first sign-in"], ["expired", "Temporary password expired"]] as const).map(
            ([state, name]) =>
              (waiting(state) > 0 || view.account === state) && (
                <button key={state} type="button" aria-pressed={view.account === state} onClick={() => change({ account: view.account === state ? "" : state })} className={chip}>
                  {name} · {waiting(state)}
                </button>
              ),
          )}
          <button type="button" onClick={() => set(blank)} className="min-h-9 px-3 text-xs font-medium hover:underline pointer-coarse:min-h-11">Clear all</button>
        </div>
        <Table
          key={JSON.stringify(view)}
          label="Members"
          rows={rows}
          open={(m) => select(m.id)}
          openLabel={(m) => "Quick view of " + m.fullName}
          empty={
            <Empty name={members.length ? "No members found" : "No members yet"} text={members.length ? (term ? "Nothing matches “" + view.search.trim() + "”. " : "") + "Check the spelling, search by phone or MH- code, or clear the filters." : "Add the first member at the desk."}>
              {members.length > 0 && <button type="button" className={secondary} onClick={() => set(blank)}>Reset filters</button>}
              {gate.permissions.includes("members.create") && <Link href="/admin/members/add" className={secondary}>Add member</Link>}
            </Empty>
          }
          columns={[
            {
              name: "Member",
              cell: (m) => (
                <span className="flex items-center gap-3">
                  <Avatar name={m.fullName} photo={m.photoPath} />
                  <span className="min-w-0">
                    <span className="block font-medium">{m.fullName}</span>
                    <span className="block text-xs text-fg-muted">{m.memberCode}<span className="md:hidden"> · {m.validity.planName ?? "No membership yet"}</span></span>
                  </span>
                </span>
              ),
            },
            { name: "Contact", from: "xl", cell: (m) => <span className={cn("block max-w-44 truncate", m.phone && "text-adm-mono")}>{m.phone ?? m.email ?? "—"}</span> },
            { name: "Plan", from: "md", cell: (m) => m.validity.planName ?? "—" },
            {
              name: "Status",
              cell: (m) => (
                <span className="flex flex-col items-start gap-1 max-md:items-end">
                  <MemberPill member={m} />
                  {m.status === "active" && m.account.state === "issued" && <Pill tone="info" dot>Awaiting first sign-in</Pill>}
                  {m.status === "active" && (m.account.state === "expired" || m.account.state === "revoked") && <Pill tone="warning" dot>Temp. password {m.account.state}</Pill>}
                </span>
              ),
            },
            { name: "Joined", from: "xl", cell: (m) => <span className="text-fg-muted">{displayDate(m.joinedOn)}</span> },
            { name: "Expires", from: "md", cell: (m) => (m.validity.effectiveEndDate ? displayDate(m.validity.effectiveEndDate) : "—") },
            { name: "Last visit", from: "xl", cell: (m) => <span className="text-fg-muted">{seen(m.lastVisit)}</span> },
            ...(expiring
              ? [{
                  name: "Follow up",
                  from: "lg" as const,
                  cell: (m: DirectoryMember) => (
                    <span className="flex gap-1.5">
                      {m.phone && <a className={small} href={"tel:" + m.phone} onClick={(e) => e.stopPropagation()} aria-label={"Call " + m.fullName}>Call</a>}
                      <Link className={smallPrimary} href={profile(m, "Membership") + "&do=Renew"} onClick={(e) => e.stopPropagation()} aria-label={"Renew " + m.fullName}>Renew</Link>
                    </span>
                  ),
                }]
              : []),
          ]}
        />
      </div>
      {member && <QuickView gate={gate} today={today} now={now} member={member} close={() => select(undefined)} />}
    </section>
  );
}

/** Figma 287:39372: the drawer behind every row. */
function QuickView({ gate, today, member, close }: Desk & { member: DirectoryMember; close: () => void }) {
  const query = useAccount(gate.session.gymId, gate.session.userId, member.id);
  const { validity } = member;
  const term = query.status === "ready" ? query.data.terms.find((t) => t.id === validity.membershipId) : undefined;
  const owed = query.status === "ready" ? query.data.ledger.balances.reduce((n, b) => n + b.outstanding, 0) : null;
  const total = term ? daysBetween(term.startDate, term.effectiveEndDate) + 1 : 0;
  const used = term ? Math.min(total, Math.max(0, daysBetween(term.startDate, today) + 1)) : 0;
  return (
    <Overlay drawer title={member.fullName} subtitle={member.memberCode + " · " + (validity.planName ?? "No membership")} close={close}>
      <div className="flex-1 space-y-4 p-6">
        <div className="flex items-center gap-4">
          <Avatar name={member.fullName} photo={member.photoPath} large />
          <div className="space-y-2">
            <span className="flex flex-wrap gap-1.5">
              <MemberPill member={member} />
              {owed !== null && !(member.balanceDue && owed) && <Pill tone={owed ? "warning" : "neutral"}>{owed ? "Balance due" : "Balance clear"}</Pill>}
            </span>
            {validity.effectiveEndDate && (
              <p className="text-fg-muted">
                {validity.daysLeft > 0 ? "Valid until " : "Ended "}{displayDate(validity.effectiveEndDate)}{validity.daysLeft > 0 && " · " + plural(validity.daysLeft, "day") + " left"}
              </p>
            )}
          </div>
        </div>
        {term && total > 0 && (
          <div className="space-y-2.5 rounded-[16px] border border-border p-4">
            <p className="text-xs">{used} of {total} days used</p>
            <Meter label="Membership days used" value={used} max={total} />
          </div>
        )}
        <Details values={{ Phone: member.phone, Email: member.email, "Last visit": member.lastVisit && displayDate(member.lastVisit), "Visits this month": member.visitsThisMonth }} />
        {query.status !== "ready" && <Pending query={query} title="Membership details" tiles={false} />}
        {query.status === "ready" && query.data.detail.staffNotes && (
          <div className="rounded-[16px] border border-border p-4">
            <p className="mb-2 text-xs text-fg-muted">Staff note · not visible to the member</p>
            <p className="whitespace-pre-wrap wrap-anywhere">{query.data.detail.staffNotes}</p>
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border px-6 py-4">
        <Link className="me-auto inline-flex min-h-11 items-center font-medium hover:underline" href={profile(member, "Overview")}>Open full profile</Link>
        {!!owed && <Link className={secondary} href={profile(member, "Payments") + "&do=Record+payment"}>Record payment</Link>}
        {member.status === "active" && <Link className={primary} href={profile(member, "Membership") + "&do=Renew"}>{term ? "Renew" : "Assign membership"}</Link>}
      </footer>
    </Overlay>
  );
}

