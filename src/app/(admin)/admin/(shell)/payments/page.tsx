"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useDirectory } from "@/features/admin-members/data";
import { checkPayments, useChecked } from "@/features/admin-reports/data";
import { useHistory, useRecordedByMe } from "@/features/admin-desk/data";
import type { DirectoryMember } from "@/services/contracts/members";
import type { LedgerPayment } from "@/types/domain/payments";
import type { PaymentId } from "@/types/primitives";
import { paymentKinds, paymentMethods } from "@/types/enums";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Back, Card, chip, Empty, Heading, link, matches, Note, Pending, Person, Pill, plural, profile, Search, Segmented, small, smallPrimary, stack, Stats, Table, time, Workspace, type Desk } from "../desk";
import { displayDate, primary, secondary } from "../members/controls";
import { methodName, Receipt } from "../members/profile/payments";
import { money } from "../members/profile/terms";
import { before, rangeFor, RangePicker, type Range } from "../ranges";
import { Export } from "../reports/export";
import { net } from "../stats";

type View = "overview" | "history" | "reconcile" | "due" | "record";
const views: View[] = ["overview", "history", "reconcile", "due", "record"];
const collect = (m: DirectoryMember) => profile(m, "Payments") + "&do=Record+payment";
const signed = (p: LedgerPayment) => (p.kind === "refund" || p.kind === "reversal" ? "−" : "") + money(p.amount);

export default function Payments() {
  return <Workspace>{(desk) => <Suspense><Ledger {...desk} /></Suspense>}</Workspace>;
}

function Ledger(desk: Desk) {
  const { gate, today } = desk;
  const owner = gate.permissions.includes("payments.view_all");
  const router = useRouter();
  const asked = useSearchParams().get("view") as View | null;
  const view = !owner ? "record" : asked && views.includes(asked) ? asked : "overview";
  const go = (next: View) => router.push("/admin/payments" + (next === "overview" ? "" : "?view=" + next));
  const history = useHistory(gate);
  const checked = useChecked(gate);
  const directory = useDirectory(gate.session.gymId, gate.session.userId);
  const [receipt, show] = useState<PaymentId>();
  const waiting = directory.status !== "ready" ? directory : owner && history.status !== "ready" ? history : owner && checked.status !== "ready" ? checked : null;
  if (waiting) return <><Heading name="Payments" /><Pending query={waiting} title="Payments" /></>;
  if (directory.status !== "ready") return null;
  const members = new Map(directory.data.map((m) => [m.id, m]));
  const payments = history.status === "ready" ? history.data : [];
  const matched = checked.status === "ready" ? checked.data : [];
  const pending = payments.filter((p) => p.kind === "payment" && p.method === "upi" && !p.reversedByPaymentId && !matched.includes(p.id));
  const due = directory.data.filter((m) => m.balanceDue).sort((a, b) => (b.outstanding ?? 0) - (a.outstanding ?? 0));
  const props = { ...desk, payments, members, go, show };
  return (
    <section className={stack}>
      {view !== "overview" && owner && (
        <Back href="/admin/payments">Payments</Back>
      )}
      {view === "overview" && <Today {...props} pending={pending.length} due={due} />}
      {view === "history" && <History {...props} />}
      {view === "reconcile" && <Reconcile {...props} rows={pending} />}
      {view === "due" && <Balances due={due} />}
      {view === "record" && <RecordDesk {...props} owner={owner} />}
      {receipt && <Receipt gym={gate.session.gymId} id={receipt} close={() => show(undefined)} />}
      {view === "overview" && <p className="text-xs text-fg-muted">Business date {displayDate(today)}. Totals use the date money was received.</p>}
    </section>
  );
}

type Props = Desk & { payments: LedgerPayment[]; members: Map<string, DirectoryMember>; go: (view: View) => void; show: (id: PaymentId) => void };

function Today({ today, payments, members, go, show, pending, due }: Props & { pending: number; due: DirectoryMember[] }) {
  const daily = payments.filter((p) => p.paidOn === today);
  const month = rangeFor("MTD", today);
  const last = before(month);
  const inside = (r: { from: string; to: string }) => net(payments.filter((p) => p.paidOn >= r.from && p.paidOn <= r.to));
  const now = inside(month);
  const then = inside(last);
  const growth = then > 0 ? Math.round(((now - then) / then) * 100) : null;
  const taken = daily.filter((p) => p.kind === "payment" && !p.reversedByPaymentId);
  const note = { cash: "count the drawer", upi: "check the UPI app", bank_transfer: "check the bank", other: "check the note" };
  return (
    <>
      <Heading name="Payments" subtitle="Offline only: cash, UPI and bank transfers received at the desk. No online gateway.">
        <Link className={secondary} href="/admin/payments/pt">PT payments</Link>
        <button className={secondary} onClick={() => go("history")}><NavIcon name="Icon14" /> History</button>
        <button className={primary} onClick={() => go("record")}><NavIcon name="Plus" /> Record payment</button>
      </Heading>
      <Stats
        values={{
          "Collected today": { value: money(net(daily)), icon: "Icon8", note: plural(taken.length, "payment"), tone: taken.length ? "success" : "neutral" },
          "This month": { value: money(now), icon: "Icon10", note: growth === null ? "No figure for last month" : (growth > 0 ? "+" : "") + growth + "% vs same days", tone: growth === null ? undefined : growth < 0 ? "danger" : "success", onClick: () => go("history") },
          "Balances due": { value: money(due.reduce((n, m) => n + (m.outstanding ?? 0), 0)), icon: "Alert", note: plural(due.length, "member"), tone: due.length ? "danger" : "success", onClick: () => go("due") },
          "To reconcile": { value: pending, icon: "Check", note: "UPI refs to check", tone: "neutral", onClick: () => go("reconcile") },
        }}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)] xl:gap-5">
        <section aria-label="Today’s close" className="rounded-[20px] border border-(--admin-hero-border) bg-(--admin-hero) p-6 text-(--admin-hero-fg) shadow-md">
          <h2 className="text-adm-section">Today’s close</h2>
          <p className="text-xs text-(--admin-hero-muted)">Match the drawer and bank app before you leave</p>
          <dl className="mt-3 divide-y divide-(--admin-hero-border)">
            {paymentMethods.map((method) => {
              const rows = daily.filter((p) => p.method === method);
              return (
                <div className="flex items-center justify-between gap-4 py-3.5" key={method}>
                  <dt>{methodName(method)}<span className="block text-xs text-(--admin-hero-muted)">{rows.length ? plural(rows.length, "entry").replace("entrys", "entries") + " · " + note[method] : "Nothing today"}</span></dt>
                  <dd className="text-2xl font-semibold tabular-nums">{money(net(rows))}</dd>
                </div>
              );
            })}
            <div className="flex items-center justify-between gap-4 pt-3.5"><dt>Total</dt><dd className="text-2xl font-semibold tabular-nums">{money(net(daily))}</dd></div>
          </dl>
          <button className={cn(secondary, "mt-4 w-full")} onClick={() => window.print()}>Print close summary</button>
        </section>
        <Card name="Recent payments" subtitle="Newest first" action={<button className={link} onClick={() => go("history")}>All payments →</button>}>
          <Table
            label="Recent payments"
            size={5}
            rows={payments.slice(0, 5)}
            open={(p) => (p.receiptNumber ? show(p.id) : go("history"))}
            openLabel={(p) => "Receipt " + (p.receiptNumber ?? p.kind)}
            empty={<Empty name="No payments yet" />}
            columns={[
              { name: "Member", cell: (p) => <Person name={members.get(p.memberId)?.fullName ?? "Former member"} note={[p.planName, p.method && methodName(p.method), displayDate(p.paidOn)].filter(Boolean).join(" · ")} /> },
              { name: "Amount", end: true, cell: (p) => <span className="text-adm-mono whitespace-nowrap">{signed(p)}</span> },
            ]}
          />
        </Card>
      </div>
      <Card name="Balances due" subtitle="Members who still owe money" action={due.length > 5 && <button className={link} onClick={() => go("due")}>View all {due.length} →</button>}>
        <DueTable due={due.slice(0, 5)} />
      </Card>
    </>
  );
}

function DueTable({ due, size = 5 }: { due: DirectoryMember[]; size?: number }) {
  return (
    <Table
      label="Balances due"
      size={size}
      rows={due}
      empty={<Empty name="Nothing to collect" text="Every membership is paid in full." />}
      columns={[
        { name: "Member", cell: (m) => <Person name={m.fullName} note={m.memberCode} /> },
        { name: "Membership", from: "md", cell: (m) => m.validity.planName ?? "—" },
        { name: "Ends", from: "lg", cell: (m) => (m.validity.effectiveEndDate ? displayDate(m.validity.effectiveEndDate) : "—") },
        { name: "Outstanding", end: true, cell: (m) => <span className="text-adm-mono whitespace-nowrap text-danger">{money(m.outstanding ?? 0)}</span> },
        { name: "Action", end: true, cell: (m) => <Link className={smallPrimary} href={collect(m)} aria-label={"Record payment for " + m.fullName}>Record<span className="max-md:hidden"> payment</span></Link> },
      ]}
    />
  );
}

function Balances({ due }: { due: DirectoryMember[] }) {
  const [term, search] = useState("");
  return (
    <>
      <Heading name="Balances due" subtitle={plural(due.length, "member") + " · " + money(due.reduce((n, m) => n + (m.outstanding ?? 0), 0)) + " to collect"} />
      <Card name="Members who owe" action={<Search label="Search payments" placeholder="Search member or MH- code" value={term} change={search} />}>
        <DueTable key={term} due={due.filter((m) => matches(m, term))} size={10} />
      </Card>
    </>
  );
}

function History({ gate, today, payments, members, go, show }: Props) {
  const [range, set] = useState<Range>(() => rangeFor("MTD", today));
  const [method, pick] = useState("All");
  const [kind, type] = useState("");
  const [by, author] = useState("");
  const [term, search] = useState("");
  const text = term.trim().toLowerCase();
  const rows = payments.filter(
    (p) =>
      p.paidOn >= range.from &&
      p.paidOn <= range.to &&
      (method === "All" || (p.method && methodName(p.method) === method)) &&
      (!kind || p.kind === kind) &&
      (!by || p.recordedByName === by) &&
      [p.receiptNumber, p.reference, members.get(p.memberId)?.fullName, members.get(p.memberId)?.memberCode].some((v) => v?.toLowerCase().includes(text)),
  );
  const authors = [...new Set(payments.map((p) => p.recordedByName))].sort();
  return (
    <>
      <Heading name="Payment history" subtitle="Every entry is permanent. Corrections are reversals with a reason, shown in red.">
        <Export
          gate={gate}
          label="Export CSV"
          period={displayDate(range.from) + " – " + displayDate(range.to)}
          sheets={[{ name: "Payments", personal: true, totals: [["Net collections INR", net(rows) / 100], ["Entries", rows.length]], rows: [["Date", "Receipt", "Member", "Method", "Kind", "Amount INR", "Reference", "Reversed", "Recorded by"], ...rows.map((p) => [p.paidOn, p.receiptNumber, members.get(p.memberId)?.fullName ?? null, p.method, p.kind, p.amount / 100, p.reference, p.reversedByPaymentId ? "Yes" : "No", p.recordedByName])] }]}
        />
        <button className={primary} onClick={() => go("record")}><NavIcon name="Plus" /> Record payment</button>
      </Heading>
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search label="Search payments" placeholder="Receipt, member, UTR" value={term} change={search} />
          <RangePicker range={range} today={today} change={set} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Method" items={["All", ...paymentMethods.map(methodName)]} selected={method} choose={pick} />
          <select aria-label="Kind" className={cn(chip, kind && "border-accent-text bg-(--admin-selected)")} value={kind} onChange={(e) => type(e.target.value)}>
            <option value="">Kind</option>
            {paymentKinds.map((k) => <option key={k} value={k}>{k[0]!.toUpperCase() + k.slice(1)}</option>)}
          </select>
          <select aria-label="Recorded by" className={cn(chip, by && "border-accent-text bg-(--admin-selected)")} value={by} onChange={(e) => author(e.target.value)}>
            <option value="">Recorded by</option>
            {authors.map((a) => <option key={a}>{a}</option>)}
          </select>
          <button type="button" className="min-h-9 px-3 text-xs font-medium hover:underline pointer-coarse:min-h-11" onClick={() => { set(rangeFor("MTD", today)); pick("All"); type(""); author(""); search(""); }}>Clear all</button>
        </div>
        <p className="text-fg-muted">Net collections <strong className="font-semibold text-fg">{money(net(rows))}</strong> · {plural(rows.length, "entry").replace("entrys", "entries")}</p>
        <Table
          key={[range.from, range.to, method, kind, by, term].join()}
          label="Payment history"
          rows={rows}
          empty={<Empty name="No matching payments" text="Try a wider period or clear the filters." />}
          columns={[
            { name: "Paid on", from: "md", cell: (p) => <span className="whitespace-nowrap">{displayDate(p.paidOn)}</span> },
            { name: "Receipt", from: "xl", cell: (p) => <span className="text-adm-mono">{p.receiptNumber ?? "—"}</span> },
            { name: "Member", cell: (p) => { const m = members.get(p.memberId); return <Person name={m?.fullName ?? "Former member"} note={<><span className="max-md:hidden">{m?.memberCode}</span><span className="md:hidden">{[p.method && methodName(p.method), displayDate(p.paidOn)].filter(Boolean).join(" · ")}</span></>} />; } },
            { name: "For", from: "lg", cell: (p) => (p.kind === "payment" && !p.reversedByPaymentId ? p.planName : <Pill tone={p.kind === "waiver" ? "warning" : "danger"} dot>{p.reversedByPaymentId ? "Reversed" : p.kind[0]!.toUpperCase() + p.kind.slice(1)}</Pill>) },
            { name: "Method", from: "lg", cell: (p) => (p.method ? methodName(p.method) : "—") },
            { name: "Amount", end: true, cell: (p) => <span className={cn("text-adm-mono whitespace-nowrap", (p.kind === "reversal" || p.kind === "refund") && "text-danger", p.reversedByPaymentId && "text-danger line-through")}>{signed(p)}</span> },
            { name: "By", from: "xl", cell: (p) => <span className="text-fg-muted">{p.recordedByName}</span> },
            { name: "Receipt copy", end: true, cell: (p) => { const m = members.get(p.memberId); return p.receiptNumber ? <button className={small} aria-label={"Receipt " + p.receiptNumber} onClick={() => show(p.id)}>Receipt</button> : m && <Link className={small} href={profile(m, "Payments")}>Open</Link>; } },
          ]}
        />
      </div>
    </>
  );
}

function Reconcile({ gate, members, rows, show }: Props & { rows: LedgerPayment[] }) {
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  async function mark(ids: PaymentId[]) {
    wait(true);
    const result = await checkPayments(gate, ids);
    report(result.ok ? "" : result.message);
    wait(false);
  }
  return (
    <>
      <Heading name="To reconcile" subtitle="UPI payments whose reference hasn’t been matched to the bank statement">
        {rows.length > 0 && <button className={secondary} disabled={busy} onClick={() => mark(rows.map((p) => p.id))}><NavIcon name="Check" /> Mark all checked</button>}
      </Heading>
      <Note>Payments count as paid as soon as they’re recorded. This list only helps you match each reference against the bank app.</Note>
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>}
      <Card name="UPI references to check">
        <Table
          label="UPI references to check"
          rows={rows}
          empty={<Empty name="Everything is matched" text="New UPI payments appear here until you check them." />}
          columns={[
            { name: "Paid on", from: "md", cell: (p) => <span className="whitespace-nowrap">{displayDate(p.paidOn)}</span> },
            { name: "Receipt", from: "lg", cell: (p) => <button className="text-adm-mono text-accent-text hover:underline" onClick={() => show(p.id)}>{p.receiptNumber}</button> },
            { name: "Member", cell: (p) => <Person name={members.get(p.memberId)?.fullName ?? "Former member"} note={<><span className="max-md:hidden">{members.get(p.memberId)?.memberCode}</span><span className="text-adm-mono md:hidden">{p.reference}</span></>} /> },
            { name: "Reference", from: "md", cell: (p) => <span className="text-adm-mono">{p.reference}</span> },
            { name: "Amount", end: true, cell: (p) => <span className="text-adm-mono whitespace-nowrap">{money(p.amount)}</span> },
            { name: "Action", end: true, cell: (p) => <button className={smallPrimary} disabled={busy} onClick={() => mark([p.id])}>Mark checked</button> },
          ]}
        />
      </Card>
    </>
  );
}

/** Figma 256:18178: find a member, see what they owe, record it. The receptionist's whole Payments page. */
function RecordDesk({ gate, today, members, show, owner }: Props & { owner: boolean }) {
  const [term, search] = useState("");
  const mine = useRecordedByMe(gate, today);
  const people = [...members.values()].filter((m) => matches(m, term)).slice(0, 10);
  return (
    <>
      <Heading name={owner ? "Record payment" : "Payments"} subtitle="Find the member, check what they owe, record what they paid.">
        <Link className={secondary} href="/admin/payments/pt">PT payments</Link>
      </Heading>
      {!owner && <Note>Receptionist view: totals across members, revenue and refunds are owner-only. You can record up to the amount a member owes.</Note>}
      <Card name="Find a member">
        <Search label="Search payments" placeholder="Search name, phone or MH- code" value={term} change={search} className="md:max-w-none" />
        {term.trim() ? (
          <Table
            key={term}
            label="Matching members"
            rows={people}
            empty={<Empty name="No matching members" text="Check the spelling, or search by phone or MH- code." />}
            columns={[
              { name: "Member", cell: (m) => <Person name={m.fullName} note={[m.memberCode, m.validity.planName, m.validity.effectiveEndDate && "until " + displayDate(m.validity.effectiveEndDate)].filter(Boolean).join(" · ")} /> },
              ...(owner ? [{ name: "Balance", from: "md" as const, end: true, cell: (m: DirectoryMember) => (m.outstanding ? <span className="text-danger">{money(m.outstanding)} due</span> : <span className="text-success">Nothing due</span>) }] : []),
              { name: "Action", end: true, cell: (m) => <Link className={smallPrimary} href={profile(m, "Payments")}>View payments</Link> },
            ]}
          />
        ) : (
          <Empty name="Search to start" text="The member’s Payments tab shows each balance and records the payment." />
        )}
      </Card>
      {mine.status !== "ready" ? (
        <Pending query={mine} title="Your entries" tiles={false} />
      ) : (
        <Card name="Recorded by you today" subtitle="Your own entries only, to help you check the drawer">
          <Table
            label="Recorded by you today"
            rows={mine.data}
            open={(p) => p.receiptNumber && show(p.id)}
            openLabel={(p) => "Receipt " + (p.receiptNumber ?? p.kind)}
            empty={<Empty name="Nothing recorded yet today" />}
            columns={[
              { name: "Entry", cell: (p) => <Person avatar={false} name={(members.get(p.memberId)?.fullName ?? "Former member") + " · " + signed(p)} note={[p.method && methodName(p.method), p.reference, time(p.createdAt)].filter(Boolean).join(" · ")} /> },
              { name: "Status", end: true, cell: (p) => <Pill tone={p.reversedByPaymentId ? "danger" : "success"} dot>{p.reversedByPaymentId ? "Reversed" : "Recorded"}</Pill> },
            ]}
          />
        </Card>
      )}
    </>
  );
}
