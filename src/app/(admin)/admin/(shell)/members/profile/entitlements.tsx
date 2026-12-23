"use client";

import { usePackages } from "@/features/admin-coaching/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { MembershipView } from "@/types/domain/memberships";
import type { MemberId } from "@/types/primitives";
import { Meter } from "../../charts";
import { Card, Empty, Note, Pending, plural, Table } from "../../desk";
import { displayDate } from "../controls";

/**
 * Figma 71:4710, limited to what the product has: pause days from the plan snapshot and sessions
 * from paid PT packages. Group classes, trusted devices and manual usage entry aren't in the data
 * model or the permission list, so they aren't shown (ADMIN-IMPLEMENTATION-INVENTORY).
 */
export function Entitlements({ gate, member, term, staff }: { gate: Gate; member: MemberId; term?: MembershipView; staff: (id: string) => string }) {
  const query = usePackages(gate, member);
  if (query.status !== "ready") return <Pending query={query} title="Entitlements" />;
  const packages = query.data;
  const credits = packages.flatMap((p) => p.credits.map((c) => ({ ...c, terms: p.terms, coach: p.coachName })));
  const ledger = [
    ...(term?.adjustments ?? []).filter((a) => a.kind === "freeze" || a.kind === "freeze_end_early").map((a) => ({ id: a.id as string, on: a.createdAt as string, entry: a.kind === "freeze" ? "Pause" : "Resumed early", days: a.daysDelta + " days", by: a.createdBy as string, note: a.reason })),
    ...credits.map((c) => ({ id: c.purchase + c.at, on: c.at as string, entry: c.delta > 0 ? "PT package" : "PT session", days: (c.delta > 0 ? "+" : "") + plural(c.delta, "session"), by: c.by as string, note: c.terms.category + " · " + c.terms.type + " · with " + c.coach })),
  ].sort((a, b) => (a.on < b.on ? 1 : -1));
  const bought = credits.reduce((n, c) => n + Math.max(0, c.delta), 0);
  const left = credits.reduce((n, c) => n + c.delta, 0);
  return (
    <>
      {term ? <Note>Source: {term.planSnapshot.name}, as sold on {displayDate(term.createdAt)}. Term {displayDate(term.startDate)} – {displayDate(term.effectiveEndDate)}. Later plan edits don’t change it.</Note> : <Note>No current membership, so there is no pause allowance.</Note>}
      <div className="grid gap-4 md:grid-cols-2">
        {term && <Allowance name="Pause days" allowed={term.planSnapshot.maxFreezeDays} used={term.freezeDaysUsed} note={term.freezeCountUsed + " of " + term.planSnapshot.maxFreezeCount + " pauses used this term"} />}
        {packages.length ? (
          <Allowance name="PT sessions" allowed={bought} used={bought - left} note={"Use by " + displayDate(packages.map((p) => p.paid!.expires as string).sort().at(-1)!) + " · recorded by the trainer"} />
        ) : (
          <Card name="PT sessions"><Empty name="No PT package" text="PT packages are sold under Payments." /></Card>
        )}
      </div>
      <Card name="Usage ledger" subtitle="Entries can’t be edited or deleted. A mistake is fixed with a new entry and a reason.">
        <Table
          label="Usage ledger"
          rows={ledger}
          empty={<Empty name="Nothing used yet" text="Pauses and PT packages appear here." />}
          columns={[
            { name: "Date", cell: (r) => displayDate(r.on) },
            { name: "Entry", cell: (r) => r.entry },
            { name: "Quantity", cell: (r) => r.days },
            { name: "Recorded by", from: "md", cell: (r) => staff(r.by) },
            { name: "Note", from: "lg", cell: (r) => r.note },
          ]}
        />
      </Card>
    </>
  );
}

function Allowance({ name, allowed, used, note }: { name: string; allowed: number; used: number; note: string }) {
  return (
    <Card name={name}>
      <dl className="grid grid-cols-3 gap-3">
        {Object.entries({ Allowed: allowed, Used: used, Remaining: Math.max(0, allowed - used) }).map(([k, v]) => <div key={k}><dt className="text-xs text-fg-muted uppercase">{k}</dt><dd className={"mt-1 font-semibold " + (k === "Remaining" ? "text-2xl" : "text-lg")}>{v}</dd></div>)}
      </dl>
      <Meter label={name + " used"} value={used} max={allowed} />
      <p className="text-xs text-fg-muted">{note}</p>
    </Card>
  );
}
