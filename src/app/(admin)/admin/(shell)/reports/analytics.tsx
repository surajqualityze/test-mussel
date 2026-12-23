"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useHistory, useVisits } from "@/features/admin-desk/data";
import { useDirectory } from "@/features/admin-members/data";
import { useAttendanceReport, useOverview, usePeakHours, usePlanPerformance, useRetention, useRevenue } from "@/features/admin-reports/data";
import { addDays, daysBetween, isoWeekStart, monthStart } from "@/lib/iso-date";
import { paymentMethods } from "@/types/enums";
import type { IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { Bars, clockHour, Donut, heatStep, Line, PeakHours, type Point } from "../charts";
import { Card, Empty, Heading, link, Pending, Person, Pill, plural, profile, row, Segmented, stack, Stats, Table, Tabs, Workspace, type Desk, type Tone } from "../desk";
import { displayDate, inputStyle } from "../members/controls";
import { money } from "../members/profile/terms";
import { change } from "../overview";
import { before, monthName, rangeFor, RangePicker, spanText, type Range } from "../ranges";
import { net } from "../stats";
import { Export, type Sheet } from "./export";

const grains = ["Daily", "Weekly", "Monthly", "Yearly"] as const;
type Grain = (typeof grains)[number];
type View = Desk & { range: Range; grain: Grain; earlier: { from: IsoDate; to: IsoDate } | null };

export function Analytics() {
  return <Workspace>{(desk) => <Reports {...desk} />}</Workspace>;
}

function Reports(desk: Desk) {
  const { gate, today } = desk;
  const owner = gate.permissions.includes("reports.financial");
  const tabs = [...(owner ? ["Business overview"] : []), "Memberships & retention", "Attendance", ...(owner ? ["Payments"] : [])];
  const asked = useSearchParams().get("tab");
  const [tab, open] = useState(asked && tabs.includes(asked) ? asked : tabs[0]!);
  const [grain, setGrain] = useState<Grain>("Monthly");
  const [range, setRange] = useState(() => rangeFor("MTD", today));
  const [compare, setCompare] = useState(true);
  const view = { ...desk, range, grain, earlier: compare ? before(range) : null };
  return (
    <section className={stack}>
      <Heading name="Reports & Analytics" subtitle={displayDate(range.from) + (range.from === range.to ? "" : " – " + displayDate(range.to)) + (owner ? " · owner only" : " · operational reports")}>
        {owner && <Exports {...view} tab={tab} />}
      </Heading>
      <div className="flex flex-wrap items-center gap-2.5">
        <Segmented label="Group charts by" items={grains} selected={grain} choose={(g) => setGrain(g as Grain)} />
        <RangePicker range={range} today={today} change={setRange} />
        <select aria-label="Compare with" className={cn(inputStyle, "!mt-0 !w-auto rounded-full text-xs")} value={compare ? "previous" : "none"} onChange={(e) => setCompare(e.target.value === "previous")}>
          <option value="previous">Compare: previous period</option>
          <option value="none">No comparison</option>
        </select>
        <span className="ms-auto max-md:hidden">
          <Pill tone="warning" dot>Demo data · not real results</Pill>
        </span>
      </div>
      <Tabs items={tabs} selected={tab} choose={open} />
      {tab === "Business overview" && <Business {...view} open={open} />}
      {tab === "Memberships & retention" && <Memberships {...view} />}
      {tab === "Attendance" && <Attendance {...view} />}
      {tab === "Payments" && <Payments {...view} />}
      <p className="text-xs text-fg-muted md:hidden">Charts are simplified on phones; the full tables are on desktop.</p>
    </section>
  );
}

// Chart windows: each grain shows enough columns to read a trend, ending today -------------------

const windowFrom = (grain: Grain, today: IsoDate, range: Range): IsoDate => {
  if (grain === "Daily") return daysBetween(range.from, range.to) >= 6 ? range.from : addDays(today, -13);
  if (grain === "Weekly") return addDays(isoWeekStart(today), -77);
  if (grain === "Yearly") return ((Number(today.slice(0, 4)) - 4) + "-01-01") as IsoDate;
  return monthStart(addDays(monthStart(today), -335));
};
const bucketOf = (grain: Grain, date: IsoDate) => (grain === "Daily" ? date : grain === "Weekly" ? isoWeekStart(date) : grain === "Monthly" ? monthStart(date) : date.slice(0, 4));
const bucketLabel = (grain: Grain, key: string) =>
  grain === "Yearly" ? key : grain === "Monthly" ? monthName(key) : spanText({ from: key as IsoDate, to: key as IsoDate });
const perGrain = { Daily: "day", Weekly: "week", Monthly: "month", Yearly: "year" } as const;

/** Adds dated values up into the chart's columns, keeping their order. */
function grouped(grain: Grain, rows: readonly { date: IsoDate; value: number }[], text?: (n: number) => string): Point[] {
  const sums = new Map<string, number>();
  for (const r of rows) sums.set(bucketOf(grain, r.date), (sums.get(bucketOf(grain, r.date)) ?? 0) + r.value);
  return [...sums].map(([key, value]) => ({ label: bucketLabel(grain, key), value, ...(text && { text: text(value) }) }));
}
/** Four years without a single record are not a trend: drop empty years before the first one. */
const sinceFirst = (points: Point[]) => points.slice(Math.max(0, points.findIndex((p) => p.value)));
const short = (paise: number) => {
  const r = paise / 100;
  return r >= 1e5 ? "₹" + (r / 1e5).toFixed(1) + " L" : r >= 1e3 ? "₹" + (r / 1e3).toFixed(1) + "k" : "₹" + Math.round(r);
};
const points = (now: number | null, then: number | null | undefined, month: string): { note: string; tone: Tone } => {
  if (now === null || then === null || then === undefined) return { note: month, tone: "neutral" };
  const d = Math.round((now - then) * 100);
  return { note: (d > 0 ? "+" : "") + d + " pts · " + month, tone: d > 0 ? "success" : d < 0 ? "danger" : "neutral" };
};
const versus = (now: number, then: number, label: string): { note: string; tone: Tone } => {
  const d = now - then;
  return { note: (d > 0 ? "+" : "") + d + " vs " + label, tone: d > 0 ? "success" : d < 0 ? "danger" : "neutral" };
};

function useMoneyChart({ gate, today, range, grain }: View) {
  const from = windowFrom(grain, today, range);
  const unit = grain === "Daily" ? "day" : grain === "Weekly" ? "week" : "month";
  const year = (d: IsoDate) => ((Number(d.slice(0, 4)) - 1) + d.slice(4)).replace("-02-29", "-02-28") as IsoDate;
  const chart = useRevenue(gate, { from, to: today }, unit);
  const last = useRevenue(gate, { from: year(from), to: year(today) }, unit, grain === "Monthly");
  const read = (q: typeof chart) => (q.status === "ready" ? grouped(grain, q.data.buckets.map((b) => ({ date: b.periodStart, value: b.netRevenue })), money) : []);
  const previous = grain === "Monthly" ? read(last) : [];
  return { chart, points: grain === "Yearly" ? sinceFirst(read(chart)) : read(chart), previous: previous.some((p) => p.value) ? previous : undefined };
}

function Methods({ gate, range }: Pick<View, "gate" | "range">) {
  const query = useRevenue(gate, range, "month");
  if (query.status !== "ready") return <Pending query={query} title="Payment methods" tiles={false} />;
  const shares = paymentMethods.map((m) => {
    const value = query.data.buckets.reduce((n, b) => n + b.byMethod[m], 0);
    return { label: m === "upi" ? "UPI" : (m[0]!.toUpperCase() + m.slice(1)).replace("_", " "), value, text: money(value) };
  });
  return (
    <Card name="Payment methods" subtitle={spanText(range)}>
      {shares.some((s) => s.value > 0) ? <Donut caption="Share of net collections by method" points={shares} /> : <Empty name="No payments in this period" />}
    </Card>
  );
}

function Business(view: View & { open: (tab: string) => void }) {
  const { gate, today, range, earlier, grain } = view;
  const now = useRevenue(gate, range, "month");
  const then = useRevenue(gate, earlier ?? range, "month");
  const people = useDirectory(gate.session.gymId, gate.session.userId);
  const retention = useRetention(gate, today);
  const plans = usePlanPerformance(gate, { from: monthStart(addDays(monthStart(today), -335)), to: today });
  const revenue = useMoneyChart(view);
  const visits = useAttendanceReport(gate, { from: windowFrom(grain, today, range), to: today });
  const joined = (r: { from: IsoDate; to: IsoDate }) => (people.status === "ready" ? people.data.filter((p) => p.joinedOn >= r.from && p.joinedOn <= r.to).length : 0);
  const waiting = [now, then, people, retention].find((q) => q.status !== "ready");
  const growth = retention.status === "ready" ? retention.data.growth : [];
  const months = retention.status === "ready" ? retention.data.months.filter((m) => m.month < today.slice(0, 7) && m.renewalRate !== null) : [];
  const credits = visits.status === "ready" ? grouped(grain, visits.data.daily.map((d) => ({ date: d.date, value: d.credits }))) : [];
  return (
    <>
      {waiting || now.status !== "ready" || then.status !== "ready" ? (
        <Pending query={waiting ?? now} title="The business figures" />
      ) : (
        <Stats
          values={{
            ["Revenue · " + spanText(range)]: { value: money(now.data.netRevenue), icon: "Icon8", ...(earlier ? change(now.data.netRevenue, then.data.netRevenue, spanText(earlier)) : { note: "Net collections" }) },
            "New members": { value: joined(range), icon: "Icon2", ...(earlier ? versus(joined(range), joined(earlier), spanText(earlier)) : { note: spanText(range) }) },
            "Active members": { value: growth.at(-1)?.activeMembers ?? 0, icon: "Check", ...versus(growth.at(-1)?.netChange ?? 0, 0, "last month") },
            "Renewal rate": { value: months.length ? Math.round(months.at(-1)!.renewalRate! * 100) + "%" : "—", icon: "DeskRenew", ...points(months.at(-1)?.renewalRate ?? null, months.at(-2)?.renewalRate, months.length ? monthName(months.at(-1)!.month) : "No data yet") },
          }}
        />
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        {revenue.chart.status !== "ready" ? (
          <Pending query={revenue.chart} title="Revenue" tiles={false} />
        ) : (
          <Card name="Revenue" subtitle={"By " + perGrain[grain] + (revenue.previous ? " · dashed line is " + (Number(today.slice(0, 4)) - 1) : " · recorded payments, less refunds and reversals")}>
            {!revenue.points.some((p) => p.value) ? (
              <Empty name="Not enough data yet" text="The chart fills as payments are recorded." />
            ) : grain === "Yearly" ? (
              <Bars caption="Net collections by year" every height={150} points={revenue.points.map((p) => ({ ...p, text: short(p.value) }))} />
            ) : (
              <Line caption={"Net collections by " + perGrain[grain]} area height={180} points={revenue.points} compare={revenue.previous} />
            )}
          </Card>
        )}
        <Methods gate={gate} range={range} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {retention.status !== "ready" ? (
          <Pending query={retention} title="Member growth" tiles={false} />
        ) : (
          <Card name="Member growth" subtitle={"New members by month · " + plural(growth.slice(-6).reduce((n, g) => n + g.churnedMembers, 0), "member") + " lapsed in the same six months"}>
            <Bars caption="New members by month" every points={growth.slice(-6).map((g) => ({ label: monthName(g.month), value: g.newMembers }))} />
          </Card>
        )}
        {visits.status !== "ready" ? (
          <Pending query={visits} title="Attendance" tiles={false} />
        ) : (
          <Card name="Attendance" subtitle={"Visit credits per " + perGrain[grain]} action={<button type="button" className={link} onClick={() => view.open("Attendance")}>Attendance report →</button>}>
            {credits.some((c) => c.value) ? <Line caption={"Visit credits per " + perGrain[grain]} area height={160} points={grain === "Yearly" ? sinceFirst(credits) : credits} /> : <Empty name="Not enough data yet" />}
          </Card>
        )}
      </div>
      {plans.status !== "ready" ? (
        <Pending query={plans} title="Membership performance" tiles={false} />
      ) : (
        <Card name="Membership performance" subtitle="Sales and renewals by plan, last 12 months" action={<button type="button" className={link} onClick={() => view.open("Memberships & retention")}>Memberships & retention →</button>}>
          <Table
            label="Plans"
            columns={[
              { name: "Plan", cell: (p) => <strong className="font-medium">{p.planName}</strong> },
              { name: "Active", end: true, from: "md", cell: (p) => p.active },
              { name: "Sold", end: true, from: "md", cell: (p) => p.salesCount },
              { name: "Renewed", end: true, from: "lg", cell: (p) => p.renewed },
              { name: "Renewal rate", from: "md", cell: (p) => <Rate value={p.renewalRate} /> },
              { name: "Revenue", end: true, cell: (p) => <span className="text-adm-mono">{money(p.totalCollected)}</span> },
              { name: "Share", end: true, from: "lg", cell: (p) => (p.shareOfSales === null ? "—" : Math.round(p.shareOfSales * 100) + "%") },
            ]}
            rows={plans.data.plans.map((p) => ({ ...p, id: p.planId }))}
            empty={<Empty name="No sales yet" text="Plans appear here after the first sale." />}
          />
        </Card>
      )}
    </>
  );
}

const Rate = ({ value }: { value: number | null }) => (value === null ? <span className="text-fg-muted">—</span> : <Pill tone={value >= 0.6 ? "success" : value >= 0.5 ? "warning" : "danger"}>{Math.round(value * 100)}%</Pill>);

const cohortColumns = [["1 month", "k1"], ["3 months", "k3"], ["6 months", "k6"], ["12 months", "k12"]] as const;
const heat = ["bg-(--admin-heat-0)", "bg-(--admin-heat-1)", "bg-(--admin-heat-2)", "bg-(--admin-heat-2)", "bg-(--admin-heat-4) text-surface", "bg-(--admin-heat-5) text-surface"];

function Memberships({ gate, today }: View) {
  const query = useRetention(gate, today);
  const overview = useOverview(gate, today);
  if (query.status !== "ready") return <Pending query={query} title="Memberships & retention" />;
  if (overview.status !== "ready") return <Pending query={overview} title="Memberships & retention" />;
  const { months, cohorts, growth, avgMembershipMonths, winBacks, lapsedReasons } = query.data;
  const full = months.filter((m) => m.month < today.slice(0, 7) && m.renewalRate !== null);
  const lapsed = lapsedReasons.reduce((n, r) => n + r.count, 0);
  const shown = cohorts.filter((c) => c.joined).slice(-7);
  return (
    <>
      <Stats
        values={{
          "Renewal rate": { value: full.length ? Math.round(full.at(-1)!.renewalRate! * 100) + "%" : "—", icon: "DeskRenew", ...points(full.at(-1)?.renewalRate ?? null, full.at(-2)?.renewalRate, full.length ? monthName(full.at(-1)!.month) : "No data yet") },
          "Avg membership length": { value: avgMembershipMonths === null ? "—" : avgMembershipMonths.toFixed(1) + " months", icon: "Icon7", note: "Paid time per member" },
          "Lapsed this month": { value: growth.at(-1)?.churnedMembers ?? 0, icon: "Alert", note: overview.data.members.expired + " expired, not renewed", tone: "danger" },
          "Win-backs": { value: winBacks, icon: "Icon5", note: "Renewed after lapsing", tone: "success" },
        }}
      />
      <Card name="Retention by joining month" subtitle="Share of each month’s new members still active after 1, 3, 6 and 12 months">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-md border-separate border-spacing-1 text-xs">
            <thead className="text-fg-muted">
              <tr>
                <th scope="col" className="text-start font-normal">Joined</th>
                <th scope="col" className="font-normal">Members</th>
                {cohortColumns.map(([name]) => <th key={name} scope="col" className="font-normal">{name}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.cohortMonth}>
                  <th scope="row" className="py-1.5 text-start text-adm-body font-normal whitespace-nowrap">{monthName(c.cohortMonth)} {c.cohortMonth.slice(0, 4)}</th>
                  <td className="rounded-[6px] text-center tabular-nums">{c.joined}</td>
                  {cohortColumns.map(([name, k]) => {
                    const v = c.retained[k];
                    return <td key={name} className={cn("h-7 rounded-[6px] text-center tabular-nums", v === null ? "bg-bg-subtle" : heat[heatStep(v, 1)])}>{v === null ? <span className="sr-only">Not yet</span> : Math.round(v * 100) + "%"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <Empty name="Not enough data yet" text="Retention appears a month after the first members join." />}
      </Card>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card name="Expiring vs renewed" subtitle="Memberships that ended, last 6 months · renewed share below">
          <Bars caption="Memberships ending by month" every points={months.slice(-6).map((m) => ({ label: monthName(m.month), value: m.endingMemberships }))} />
          <ul className="flex gap-2 text-center text-xs text-fg-muted">
            {months.slice(-6).map((m) => <li key={m.month} className="min-w-0 flex-1"><strong className="block font-medium text-fg">{m.renewalRate === null ? "—" : Math.round(m.renewalRate * 100) + "%"}</strong>{m.pending && m.endingMemberships ? "open" : m.renewed + " renewed"}</li>)}
          </ul>
        </Card>
        <Card name="Why members didn’t renew" subtitle={"From staff notes · " + lapsed + " lapsed"}>
          <ul>
            {lapsedReasons.slice(0, 5).map((r) => <li key={r.reason ?? ""} className={cn(row, "min-h-11 flex-nowrap py-2")}><span className="min-w-0">{r.reason ?? "No reason recorded"}</span><strong className="font-medium tabular-nums">{r.count}</strong></li>)}
          </ul>
          {!lapsed && <Empty name="No one has lapsed" />}
        </Card>
      </div>
    </>
  );
}

function Attendance({ gate, today, range, earlier, grain }: View) {
  const now = useAttendanceReport(gate, range);
  const then = useAttendanceReport(gate, earlier ?? range);
  const peak = usePeakHours(gate, range);
  const people = useDirectory(gate.session.gymId, gate.session.userId);
  const chart = useAttendanceReport(gate, { from: windowFrom(grain, today, range), to: today });
  const waiting = [now, then, peak, people].find((q) => q.status !== "ready");
  if (waiting || now.status !== "ready" || then.status !== "ready" || peak.status !== "ready" || people.status !== "ready") return <Pending query={waiting ?? now} title="Attendance" />;
  const byHour = new Map<number, number>();
  for (const c of peak.data.cells) if (c.weekday <= 5) byHour.set(c.hour, (byHour.get(c.hour) ?? 0) + c.sessions);
  const busiest = [...byHour].sort((a, b) => b[1] - a[1])[0]?.[0];
  const { totals, avgVisitsPerActiveMember, atRiskMembers } = now.data;
  const daily = chart.status === "ready" ? grouped(grain, chart.data.daily.map((d) => ({ date: d.date, value: grain === "Daily" ? d.uniqueVisitors : d.credits }))) : [];
  const bars = grain === "Yearly" ? sinceFirst(daily) : daily;
  const byId = new Map(people.data.map((p) => [p.id, p]));
  return (
    <>
      <Stats
        values={{
          ["Unique visitors · " + spanText(range)]: { value: totals.uniqueVisitors, icon: "Icon2", ...(earlier ? change(totals.uniqueVisitors, then.data.totals.uniqueVisitors, spanText(earlier)) : { note: "Different members" }) },
          "Visits per active member": { value: avgVisitsPerActiveMember?.toFixed(1) ?? "—", icon: "Icon7", note: totals.credits + " visit credits", tone: "neutral" },
          "Busiest hour": { value: busiest === undefined ? "—" : clockHour(busiest).replace(/ .*/, "") + "–" + clockHour(busiest + 1), icon: "Clock", note: "Mon–Fri", tone: "neutral" },
          "Members not seen 14 days": { value: atRiskMembers.length, icon: "Alert", note: atRiskMembers.length ? "Worth a call" : "Everyone has visited", tone: atRiskMembers.length ? "danger" : "success", href: "/admin/members?filter=Active&visit=14" },
        }}
      />
      <Card name="Peak hours" subtitle={"Check-ins by hour and weekday, " + spanText(range)}>
        {peak.data.cells.length ? <div className="relative overflow-x-auto"><div className="min-w-120"><PeakHours cells={peak.data.cells} wide /></div></div> : <Empty name="No visits in this period" />}
      </Card>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {chart.status !== "ready" ? (
          <Pending query={chart} title="Visitors" tiles={false} />
        ) : (
          <Card name={grain === "Daily" ? "Daily unique visitors" : "Visits per " + perGrain[grain]} subtitle={grain === "Daily" ? undefined : "Visit credits: one per member per day"}>
            {bars.some((b) => b.value) ? <Bars caption={"Visits per " + perGrain[grain]} every={bars.length <= 8} points={bars} /> : <Empty name="Not enough data yet" />}
          </Card>
        )}
        <Card name="Not seen in 14+ days" subtitle="Active memberships only" action={<Link className={link} href="/admin/members?filter=Active&visit=14">View all {atRiskMembers.length} →</Link>}>
          <ul>
            {atRiskMembers.slice(0, 4).map((m) => {
              const member = byId.get(m.memberId);
              return (
                <li key={m.memberId} className={row}>
                  <Link href={profile({ id: m.memberId }, "Attendance")} className="min-w-0 hover:underline">
                    <Person name={m.fullName} note={(m.lastCreditOn ? "Last visit " + spanText({ from: m.lastCreditOn, to: m.lastCreditOn }) : "No visit yet") + (member?.validity.planName ? " · " + member.validity.planName : "")} />
                  </Link>
                </li>
              );
            })}
          </ul>
          {!atRiskMembers.length && <Empty name="Everyone has been in lately" />}
        </Card>
      </div>
      <Stats values={{ Sessions: { value: totals.sessions, note: "Including re-entries" }, "Average visit": { value: totals.avgCompletedVisitSeconds === null ? "—" : Math.round(totals.avgCompletedVisitSeconds / 60) + " min", note: "Completed visits only" }, "Auto-closed": { value: totals.autoClosedSessions, note: "No check-out recorded" } }} />
    </>
  );
}

function Payments(view: View) {
  const { gate, range, earlier, grain } = view;
  const now = useRevenue(gate, range, "month");
  const then = useRevenue(gate, earlier ?? range, "month");
  const revenue = useMoneyChart(view);
  if (now.status !== "ready" || then.status !== "ready") return <Pending query={now.status !== "ready" ? now : then} title="Payments" />;
  const r = now.data;
  return (
    <>
      <Stats
        values={{
          "Net collections": { value: money(r.netRevenue), icon: "Icon8", ...(earlier ? change(r.netRevenue, then.data.netRevenue, spanText(earlier)) : { note: spanText(range) }) },
          Refunds: { value: money(r.refunds), icon: "DeskRenew", note: "Out of " + money(r.collections) + " collected" },
          "Discounts given": { value: money(r.discountsGiven), icon: "Icon6", note: plural(r.membershipSales.count, "membership") + " sold" },
          Outstanding: { value: money(r.outstanding), icon: "Alert", note: "As of " + spanText({ from: range.to, to: range.to }), tone: r.outstanding ? "warning" : "success", href: "/admin/members?due=1" },
        }}
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        {revenue.chart.status !== "ready" ? (
          <Pending query={revenue.chart} title="Collections" tiles={false} />
        ) : (
          <Card name="Collections" subtitle={"By " + perGrain[grain] + " · less refunds and reversals"} action={<Link href="/admin/payments" className={link}>Payments →</Link>}>
            {revenue.points.some((p) => p.value) ? <Bars caption={"Net collections by " + perGrain[grain]} every={revenue.points.length <= 8} height={160} points={revenue.points.map((p) => ({ ...p, text: short(p.value) }))} /> : <Empty name="Not enough data yet" />}
          </Card>
        )}
        <Methods gate={gate} range={range} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card name="Membership sales" subtitle={spanText(range)}>
          <Lines rows={[["New memberships", plural(r.membershipSales.newCount, "sale"), r.membershipSales.newTotal], ["Renewals", plural(r.membershipSales.renewalCount, "sale"), r.membershipSales.renewalTotal], ["Total", plural(r.membershipSales.count, "sale"), r.membershipSales.total]]} />
        </Card>
        <Card name="Estimated profit" subtitle="Collections less recorded expenses" action={<Link href="/admin/expenses" className={link}>Expenses →</Link>}>
          <Lines rows={[["Net collections", "", r.netRevenue], ...r.expenses.byCategory.slice(0, 4).map((c): [string, string, number] => [c.name, "Expense", -c.amount]), ["Estimated profit", r.profitMargin === null ? "" : Math.round(r.profitMargin * 100) + "% margin", r.estimatedProfit]]} />
        </Card>
      </div>
    </>
  );
}

function Lines({ rows }: { rows: [string, string, number][] }) {
  return (
    <ul>
      {rows.map(([name, note, amount], i) => (
        <li key={name} className={cn(row, "min-h-12 flex-nowrap py-2", i === rows.length - 1 && "font-medium")}>
          <span>{name}{note && <span className="block text-xs font-normal text-fg-muted">{note}</span>}</span>
          <span className="text-adm-mono tabular-nums">{money(amount)}</span>
        </li>
      ))}
    </ul>
  );
}

/** The CSV for each report, from the same period as the page (Figma 261:22940). */
function Exports({ gate, range, tab }: View & { tab: string }) {
  const visits = useVisits(gate, range.from, range.to);
  const people = useDirectory(gate.session.gymId, gate.session.userId);
  const history = useHistory(gate);
  const revenue = useRevenue(gate, range, "day");
  if (visits.status !== "ready" || people.status !== "ready" || history.status !== "ready" || revenue.status !== "ready") return null;
  const paid = history.data.filter((p) => p.paidOn >= range.from && p.paidOn <= range.to);
  const real = visits.data.filter((v) => v.session.status !== "voided");
  const r = revenue.data;
  const period = [range.from, range.to];
  const sheets: Sheet[] = [
    {
      name: "Business overview",
      totals: [["From", "To", "Collections INR", "Refunds INR", "Net collections INR", "Expenses INR", "Estimated profit INR"], [...period, r.collections / 100, r.refunds / 100, r.netRevenue / 100, r.expenses.total / 100, r.estimatedProfit / 100]],
      rows: [["Date", "Collections INR", "Refunds INR", "Net collections INR"], ...r.buckets.map((b) => [b.periodStart, b.collections / 100, b.refunds / 100, b.netRevenue / 100])],
    },
    {
      name: "Memberships",
      personal: true,
      totals: [["Status", "Members"], ...[...new Set(people.data.map((p) => p.validity.status))].map((s) => [s, people.data.filter((p) => p.validity.status === s).length])],
      rows: [["Member", "Plan", "Status", "Ends"], ...people.data.map((p) => [p.memberCode, p.validity.planName, p.validity.status, p.validity.effectiveEndDate])],
    },
    {
      name: "Attendance",
      personal: true,
      totals: [["From", "To", "Sessions", "Unique visitors"], [...period, real.length, new Set(real.map((v) => v.session.memberId)).size]],
      rows: [["Gym date", "Member", "In", "Out", "Status"], ...real.map((v) => [v.session.gymDate, v.member.code, v.session.checkInAt, v.session.checkOutAt, v.session.status])],
    },
    {
      name: "Payments",
      totals: [["From", "To", "Payments", "Net collections INR"], [...period, paid.length, net(paid) / 100]],
      rows: [["Paid on", "Receipt", "Type", "Method", "Amount INR"], ...paid.map((p) => [p.paidOn, p.receiptNumber, p.kind, p.method, p.amount / 100])],
    },
  ];
  const first = sheets.findIndex((s) => s.name === tab || (s.name === "Memberships" && tab.startsWith("Memberships")));
  return <Export key={tab} gate={gate} sheets={[sheets[first]!, ...sheets.filter((_, i) => i !== first)]} period={spanText(range)} />;
}
