"use client";

import Link from "next/link";
import { useState } from "react";
import { useAudit } from "@/features/admin-activity/data";
import type { AdminActivity } from "@/services/contracts/admin-activity";
import { cn } from "@/lib/utils";
import { chip, Details, Empty, Heading, Note, Pending, Person, Pill, Search, Segmented, stack, Table, time, Workspace, type Desk, type Tone } from "../desk";
import { displayDate, Overlay, secondary } from "../members/controls";
import { money } from "../members/profile/terms";
import { rangeFor, RangePicker, type Range } from "../ranges";

export default function AuditPage() {
  return <Workspace>{(desk) => <History {...desk} />}</Workspace>;
}

const tones: Record<string, Tone> = { Payments: "info", Memberships: "info", Attendance: "warning" };
const pages: Record<string, [string, string]> = {
  Payments: ["Open payment history", "/admin/payments?view=history"],
  Memberships: ["Open memberships", "/admin/memberships"],
  Requests: ["Open requests", "/admin/memberships/requests"],
  Attendance: ["Open attendance", "/admin/attendance?view=history"],
  Members: ["Open members", "/admin/members"],
  Staff: ["Open staff", "/admin/staff"],
  Settings: ["Open settings", "/admin/settings"],
  Expenses: ["Open expense history", "/admin/expenses?view=history"],
  Reports: ["Open reports", "/admin/reports"],
  "Personal training": ["Open trainers", "/admin/trainers"],
};
/** Records store short verbs; this is how they read on screen. */
const actions: Record<string, string> = {
  payment: "Payment recorded", refund: "Refund recorded", reversal: "Payment reversed", waiver: "Balance waived",
  issued: "Account created", freeze: "Membership frozen", unfreeze: "Membership resumed", extension: "Membership extended", shift: "Next term moved", plan_change: "Plan changed",
  Assigned: "Membership assigned", Renewed: "Membership renewed", Recorded: "Expense recorded", Updated: "Expense updated", Voided: "Expense voided",
};
const words = (s: string) => actions[s.replaceAll(" ", "_")] ?? actions[s] ?? s[0]!.toUpperCase() + s.slice(1);
const role = (e: AdminActivity) => (e.role ? e.role[0]!.toUpperCase() + e.role.slice(1) : e.actor === "System" ? "Automatic" : "Member");

function History({ gate, today }: Desk) {
  const query = useAudit(gate);
  const [range, set] = useState<Range>(() => rangeFor("30D", today));
  const [group, choose] = useState("All");
  const [actor, filter] = useState("");
  const [term, search] = useState("");
  const [entry, open] = useState<AdminActivity>();
  const heading = <Heading name="Audit history" subtitle="Who changed what. Owner only · demo records from this browser." />;
  if (query.status !== "ready") return <>{heading}<Pending query={query} title="Audit history" tiles={false} /></>;
  const text = term.trim().toLowerCase();
  const rows = query.data
    .filter((e) => {
      const day = new Date(Date.parse(e.at) + 330 * 60000).toISOString().slice(0, 10);
      return (group === "All" || e.group === group) && (!actor || e.actor === actor) && day >= range.from && day <= range.to && [e.record, e.action, words(e.action), e.group, e.actor, e.reason].some((s) => s?.toLowerCase().includes(text));
    })
    .map((e) => ({ ...e, id: e.key }));
  const value = (field: string, v: string | number | null | undefined) => (field === "amount" && typeof v === "number" ? money(v) : (v ?? "—"));
  const changed = entry?.after ? Object.keys(entry.after).filter((k) => entry.before?.[k] !== entry.after?.[k]) : [];
  return (
    <section className={stack}>
      {heading}
      <div className="flex flex-wrap items-center gap-2.5">
        <Search label="Search audit history" placeholder="Search member, receipt, action or reason" value={term} change={search} />
        <RangePicker range={range} today={today} change={set} />
        <select className={cn(chip, actor && "border-accent-text bg-(--admin-selected)")} aria-label="Performed by" value={actor} onChange={(e) => filter(e.target.value)}>
          <option value="">Staff: Anyone</option>
          {[...new Set(query.data.map((e) => e.actor))].sort().map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      <Segmented label="Record type" items={["All", ...new Set(query.data.map((e) => e.group))]} selected={group} choose={choose} />
      <div className="md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <Table
          key={[range.from, range.to, group, actor, term].join()}
          label="Audit history"
          rows={rows}
          open={open}
          openLabel={(e) => "View " + words(e.action) + ", " + e.record}
          empty={<Empty name="No entries match" text="Try a wider period or clear the filters." />}
          columns={[
            { name: "When", from: "md", cell: (e) => <span className="whitespace-nowrap">{displayDate(e.at).slice(0, -5)}, {time(e.at)}</span> },
            { name: "Action", cell: (e) => <Person avatar={false} name={words(e.action)} note={<span className="md:hidden">{e.record} · {displayDate(e.at).slice(0, -5)}, {time(e.at)}</span>} /> },
            { name: "Category", from: "xl", cell: (e) => <Pill tone={tones[e.group]}>{e.group}</Pill> },
            { name: "Performed by", from: "lg", cell: (e) => <Person name={e.actor} note={role(e)} /> },
            { name: "Record", from: "md", cell: (e) => e.record },
            { name: "Details", from: "xl", cell: (e) => <span className="line-clamp-2 text-fg-muted">{e.reason ? "Reason: " + e.reason : typeof e.after?.amount === "number" && e.after.amount ? money(e.after.amount) : "—"}</span> },
          ]}
        />
      </div>
      <Note>Entries can’t be edited or deleted. In the finished product the server writes them when an action succeeds; here they are labelled demo records.</Note>
      {entry && (
        <Overlay title={words(entry.action)} subtitle={entry.record} drawer close={() => open(undefined)}>
          <div className="flex flex-1 flex-col gap-4 p-6">
            <p className="flex flex-wrap gap-2"><Pill tone={tones[entry.group]}>{entry.group}</Pill><Pill>{role(entry)} action</Pill></p>
            <Details values={{ "Performed by": entry.actor, When: displayDate(entry.at) + ", " + time(entry.at), Record: entry.record, Reason: entry.reason ?? "—" }} />
            {changed.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-fg-muted">Change</h3>
                <div className="overflow-hidden rounded-[14px] border border-border">
                  <table className="w-full table-fixed text-start">
                    <thead><tr className="h-9 bg-bg-subtle text-xs text-fg-muted uppercase">{["Field", "Before", "After"].map((h) => <th key={h} scope="col" className="px-3 text-start font-medium">{h}</th>)}</tr></thead>
                    <tbody>{changed.map((k) => <tr key={k} className="border-t border-border"><td className="px-3 py-2.5 capitalize">{k}</td><td className="px-3 py-2.5">{value(k, entry.before?.[k])}</td><td className="px-3 py-2.5 font-medium">{value(k, entry.after?.[k])}</td></tr>)}</tbody>
                  </table>
                </div>
              </div>
            )}
            <footer className="mt-auto flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-4">
              <span className="text-xs text-fg-muted">Read-only. Demo record.</span>
              {pages[entry.group] && <Link className={secondary} href={pages[entry.group]![1]}>{pages[entry.group]![0]}</Link>}
            </footer>
          </div>
        </Overlay>
      )}
    </section>
  );
}
