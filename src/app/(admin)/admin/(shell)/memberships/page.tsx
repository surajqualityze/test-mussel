"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useDirectory } from "@/features/admin-members/data";
import type { DirectoryMember } from "@/services/contracts/members";
import { addDays } from "@/lib/iso-date";
import type { IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { chip, Empty, Heading, matches, MemberPill, Note, Pending, Person, Pill, plural, profile, Search, small, smallPrimary, stack, Stats, Table, termPill, Workspace, type Desk } from "../desk";
import { displayDate, primary, secondary } from "../members/controls";
import { money } from "../members/profile/terms";
import { MembershipTabs, tabs } from "./tabs";

export default function Memberships() {
  return <Workspace>{(desk) => <Suspense><List {...desk} /></Suspense>}</Workspace>;
}

function remaining(m: DirectoryMember, today: IsoDate) {
  const v = m.validity;
  if (v.status === "none") return "—";
  if (v.status === "frozen") return "Paused until " + (v.frozenUntil ? displayDate(v.frozenUntil) : "resumed");
  if (v.status === "upcoming") return v.startsOn ? "Starts " + displayDate(v.startsOn) : "Queued";
  if (v.daysLeft > 0) return plural(v.daysLeft, "day");
  return v.effectiveEndDate === addDays(today, -1) ? "Ended yesterday" : "Ended " + displayDate(v.effectiveEndDate);
}

function List({ gate, today }: Desk) {
  const directory = useDirectory(gate.session.gymId, gate.session.userId);
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("filter") ?? "";
  const [tab, set] = useState(tabs.includes(asked) ? asked : "All");
  const [term, search] = useState("");
  const [plan, select] = useState("");
  const [ends, within] = useState("");
  const [due, owing] = useState(false);
  const [sell, assign] = useState(params.get("sell") === "1");
  if (directory.status !== "ready") return <><Heading name="Memberships" /><Pending query={directory} title="Memberships" /></>;
  const members = directory.data;
  const inTab = (m: DirectoryMember, t: string) => (t === "All" ? m.validity.status !== "none" : t === "Expiring" ? m.expiring : m.validity.status === t.toLowerCase());
  const count = (t: string) => members.filter((m) => inTab(m, t)).length;
  const plans = [...new Set(members.flatMap((m) => m.validity.planName ?? []))].sort();
  const results = members.filter(
    (m) =>
      matches(m, term) &&
      (sell
        ? m.status === "active"
        : inTab(m, tab) &&
          (!plan || m.validity.planName === plan) &&
          (!due || m.balanceDue) &&
          (!ends || (m.validity.effectiveEndDate !== null && m.validity.effectiveEndDate >= today && m.validity.effectiveEndDate <= addDays(today, Number(ends))))),
  );
  const balances = gate.permissions.includes("payments.view_all");
  const owner = gate.permissions.includes("plans.manage");
  const reset = () => {
    set("All");
    search("");
    select("");
    within("");
    owing(false);
  };
  return (
    <section className={stack}>
      <Heading name="Memberships" subtitle={sell ? "Choose the member this membership is for." : "Who holds which plan, for how long. Validity comes from dates, not payments."}>
        {owner && !sell && (
          <Link className={secondary} href="/admin/plans">
            <NavIcon name="Icon12" /> Plans catalogue
          </Link>
        )}
        <button
          className={sell ? secondary : primary}
          onClick={() => {
            assign(!sell);
            search("");
          }}
        >
          {!sell && <NavIcon name="Plus" />}
          {sell ? "Cancel" : "Sell membership"}
        </button>
      </Heading>
      {!sell && !owner && <Note>You can sell, renew and pause memberships. Plan setup is owner-only.</Note>}
      {!sell && (
        <Stats
          values={{
            Active: { value: count("Active"), icon: "Check", note: "Valid today", tone: "success", onClick: () => set("Active") },
            "Expiring soon": { value: count("Expiring"), icon: "Clock", note: "Call or renew this week", tone: "neutral", onClick: () => set("Expiring") },
            Frozen: { value: count("Frozen"), icon: "Lock", note: "Paused, dates extend", tone: "neutral", onClick: () => set("Frozen") },
            Upcoming: { value: count("Upcoming"), icon: "Icon7", note: "Start later", tone: "success", onClick: () => set("Upcoming") },
          }}
        />
      )}
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search label="Search memberships" placeholder="Search member or MH- code" value={term} change={search} />
          {!sell && <MembershipTabs gate={gate} selected={tab} choose={(t) => (t === "Requests" ? router.push("/admin/memberships/requests") : set(t))} counts={tabs.map(count)} />}
        </div>
        {!sell && (
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Plan" className={cn(chip, plan && "border-accent-text bg-(--admin-selected)")} value={plan} onChange={(e) => select(e.target.value)}>
              <option value="">Plan</option>
              {plans.map((p) => <option key={p}>{p}</option>)}
            </select>
            <select aria-label="Ends between" className={cn(chip, ends && "border-accent-text bg-(--admin-selected)")} value={ends} onChange={(e) => within(e.target.value)}>
              <option value="">Ends between</option>
              {[7, 30, 90].map((n) => <option key={n} value={n}>Next {n} days</option>)}
            </select>
            {balances && <button type="button" aria-pressed={due} className={chip} onClick={() => owing(!due)}>Balance due</button>}
            <button type="button" onClick={reset} className="min-h-9 px-3 text-xs font-medium hover:underline pointer-coarse:min-h-11">Clear all</button>
          </div>
        )}
        <Table
          key={[tab, term, plan, ends, due, sell].join()}
          label="Memberships"
          rows={results}
          empty={<Empty name="No matching memberships" text="Check the spelling or clear the filters."><button className={secondary} onClick={reset}>Reset filters</button></Empty>}
          columns={[
            { name: "Member", cell: (m) => <Person name={m.fullName} avatar note={<>{m.memberCode}<span className="md:hidden"> · {m.validity.planName ?? "No membership"}</span></>} /> },
            { name: "Plan", from: "md", cell: (m) => m.validity.planName ?? "—" },
            { name: "Term", from: "xl", cell: (m) => (m.startDate && m.validity.effectiveEndDate ? displayDate(m.startDate) + " – " + displayDate(m.validity.effectiveEndDate) : "—") },
            { name: "Remaining", from: "lg", cell: (m) => remaining(m, today) },
            { name: "Status", from: sell ? "md" : undefined, cell: (m) => (m.expiring ? <Pill tone="warning" dot>Expiring</Pill> : m.validity.status === "none" ? <MemberPill member={m} /> : <Pill tone={termPill[m.validity.status][1]} dot>{termPill[m.validity.status][0]}</Pill>) },
            ...(balances && !sell ? [{ name: "Balance", from: "xl" as const, end: true, cell: (m: DirectoryMember) => <span className={"text-adm-mono" + (m.outstanding ? " text-warning" : "")}>{money(m.outstanding ?? 0)}</span> }] : []),
            {
              name: "Action",
              end: true,
              cell: (m) =>
                sell ? (
                  <Link className={smallPrimary} href={profile(m, "Membership") + "&assign=1"} aria-label={"Assign membership to " + m.fullName}>Assign<span className="max-md:hidden"> membership</span></Link>
                ) : m.status === "active" && (m.expiring || m.validity.status === "expired" || m.validity.status === "grace") ? (
                  <Link className={smallPrimary} href={profile(m, "Membership") + "&do=Renew"} aria-label={"Renew " + m.fullName}>Renew</Link>
                ) : (
                  <Link className={small} href={profile(m, "Membership")} aria-label={"Manage " + m.fullName}>Manage</Link>
                ),
            },
          ]}
        />
      </div>
      {tab === "Expiring" && !sell && <Note>The member app reminds members 7 days before the end. Staff follow up by phone; MuscleHub doesn’t send SMS or WhatsApp in this phase.</Note>}
    </section>
  );
}
