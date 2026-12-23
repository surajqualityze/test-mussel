"use client";

import Link from "next/link";
import { useState } from "react";
import { useLeads, useVisits } from "@/features/admin-desk/data";
import { useManagement } from "@/features/admin-coaching/data";
import { useDirectory } from "@/features/admin-members/data";
import { useAttendanceReport, useOverview, usePeakHours, useRecentScans, useRetention, useRevenue } from "@/features/admin-reports/data";
import { addDays, isoWeekStart, monthStart } from "@/lib/iso-date";
import { EXPIRING_SOON_DAYS } from "@/features/member/home-model";
import type { IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { Bars, clockHour, DotNumber, HourPairs, Line, PeakHours } from "./charts";
import { Card, Empty, Heading, link, Note, Pending, Person, Pill, plural, profile, row, scanLabels, small, smallPrimary, stack, Stats, time, Workspace, type Desk, type Stat } from "./desk";
import { primary, secondary } from "./members/controls";
import { money } from "./members/profile/terms";
import { before, monthName, rangeFor, RangePicker, spanText } from "./ranges";


const istHour = (s: string) => new Date(Date.parse(s) + 330 * 60000).getUTCHours();
const shortDay = (d: string) => new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
/** "+8% vs 1–8 Nov"; null when there is nothing to compare with. */
export function change(now: number, then: number, label: string): Pick<Stat, "note" | "tone"> {
  if (then <= 0) return { note: "No figure for " + label };
  const percent = Math.round(((now - then) / then) * 100);
  return { note: (percent > 0 ? "+" : "") + percent + "% vs " + label, tone: percent > 0 ? "success" : percent < 0 ? "danger" : "neutral" };
}

export function Overview() {
  return <Workspace>{(desk) => <Page {...desk} />}</Workspace>;
}

function Group({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section aria-label={name} className="space-y-3">
      <h2 className="text-xs font-medium text-fg-muted uppercase">{name}</h2>
      {children}
    </section>
  );
}

function Page(desk: Desk) {
  const { gate, today, now } = desk;
  const [range, setRange] = useState(() => rangeFor("MTD", today));
  const owner = gate.permissions.includes("dashboard.financial");
  const hour = istHour(now);
  const greeting = "Good " + (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening") + ", " + (gate.session.fullName ?? "team").split(" ")[0];
  const overview = useOverview(gate, today);
  const directory = useDirectory(gate.session.gymId, gate.session.userId);
  const report = useAttendanceReport(gate, range);
  const fresh = overview.status === "ready" && overview.data.members.total === 0;
  const label = range.preset === "Custom" ? spanText(range) : range.preset;

  const m = overview.status === "ready" ? overview.data : null;
  const people = directory.status === "ready" ? directory.data : [];
  const joined = people.filter((p) => p.joinedOn >= range.from && p.joinedOn <= range.to);
  const retired = people.filter((p) => p.status !== "active").length;
  const list = (filter: string) => "/admin/members?filter=" + encodeURIComponent(filter);

  return (
    <section className={stack}>
      <Heading
        name={greeting}
        label="Overview"
        subtitle={new Date(today).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " · " + time(now)}
      >
        <RangePicker range={range} today={today} change={setRange} />
      </Heading>
      {!owner && <FrontDesk {...desk} inside={m?.today.insideNow ?? 0} />}
      {fresh && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-accent-subtle p-6">
          <div>
            <h2 className="text-adm-section">Welcome to MuscleHub</h2>
            <p className="text-fg-muted">Add your first member and a plan. Figures appear here as the gym is used.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/admin/members/add" className={primary}>Add member</Link>
            {owner && <Link href="/admin/plans" className={secondary}>Create your first plan</Link>}
          </div>
        </div>
      )}
      <Hero {...desk} inside={m?.today.insideNow ?? 0} />

      <Group name="Members">
        {!m ? (
          <Pending query={overview} title="Member figures" />
        ) : (
          <Stats
            values={{
              "Total members": { value: m.members.total, note: retired ? "All plans · " + retired + " deactivated not counted" : "All plans and statuses", href: list("All") },
              "Active members": { value: m.members.active, note: "Includes frozen and grace", tone: "success", href: list("Active") },
              "New members": { value: joined.length, note: label + " · " + spanText(range), tone: "success", href: "/admin/members?from=" + range.from + "&to=" + range.to },
              "Expiring soon": { value: m.members.expiringSoon, note: "Next " + EXPIRING_SOON_DAYS + " days", tone: "warning", href: list("Expiring soon") },
              Expired: { value: m.members.expired, note: "Not renewed", tone: "danger", href: list("Expired") },
              Frozen: { value: m.members.frozen, note: "Paused memberships", tone: "neutral", href: list("Frozen") },
            }}
          />
        )}
      </Group>

      <Group name="Attendance">
        {!m || report.status !== "ready" ? (
          <Pending query={!m ? overview : report} title="Attendance" />
        ) : (
          <Stats
            values={{
              [range.preset === "MTD" ? "Monthly attendance" : "Attendance"]: { value: report.data.totals.credits.toLocaleString("en-IN"), note: "Visit credits · " + label, href: "/admin/attendance?view=history" },
              "Avg visits per member": { value: report.data.avgVisitsPerActiveMember?.toFixed(1) ?? "—", note: label + " · active members", href: "/admin/reports?tab=Attendance" },
              "Sessions today": { value: m.today.sessions, note: plural(m.today.uniqueVisitors, "unique visitor"), href: "/admin/attendance" },
            }}
          />
        )}
      </Group>

      {owner && gate.permissions.includes("staff.manage") && <PersonalTraining {...desk} />}
      {owner && <Money gate={gate} range={range} label={label} due={people.filter((p) => p.balanceDue).length} outstanding={m?.financial?.outstanding ?? null} />}
      <Charts {...desk} owner={owner} />

      <div className="grid gap-4 xl:grid-cols-2">
        {directory.status !== "ready" ? (
          <Pending query={directory} title="Member lists" tiles={false} />
        ) : (
          <>
            <Card
              name="Expiring this week"
              subtitle={plural(people.filter((p) => p.expiring).length, "membership") + " end in the next " + EXPIRING_SOON_DAYS + " days"}
              action={<Link className={link} href={list("Expiring soon")}>View all {people.filter((p) => p.expiring).length} →</Link>}
            >
              <ul>
                {people
                  .filter((p) => p.expiring)
                  .sort((a, b) => (a.validity.effectiveEndDate! < b.validity.effectiveEndDate! ? -1 : 1))
                  .slice(0, 4)
                  .map((p) => (
                    <li key={p.id} className={cn(row, "flex-nowrap")}>
                      <Link href={profile(p, "Overview")} className="min-w-0 hover:underline">
                        <Person name={p.fullName} note={p.validity.planName + " · ends " + shortDay(p.validity.effectiveEndDate!)} />
                      </Link>
                      <span className="flex shrink-0 gap-1.5">
                        {p.phone && <a className={small} href={"tel:" + p.phone} aria-label={"Call " + p.fullName}>Call</a>}
                        <Link className={smallPrimary} href={profile(p, "Membership") + "&do=Renew"} aria-label={"Renew " + p.fullName}>Renew</Link>
                      </span>
                    </li>
                  ))}
              </ul>
              {!people.some((p) => p.expiring) && <Empty name="Nothing ends this week" text="Memberships close to their end date appear here." />}
            </Card>
            {owner && (
              <Card
                name="Balances due"
                subtitle={plural(people.filter((p) => p.balanceDue).length, "member") + " · " + money(people.reduce((n, p) => n + (p.outstanding ?? 0), 0)) + " outstanding"}
                action={<Link className={link} href="/admin/members?due=1">View all →</Link>}
              >
                <ul>
                  {people
                    .filter((p) => p.balanceDue)
                    .sort((a, b) => b.outstanding! - a.outstanding!)
                    .slice(0, 4)
                    .map((p) => (
                      <li key={p.id} className={cn(row, "flex-nowrap")}>
                        <Link href={profile(p, "Payments")} className="min-w-0 hover:underline">
                          <Person name={p.fullName} note={p.validity.planName ?? p.memberCode} />
                        </Link>
                        <span className="flex shrink-0 items-center gap-3">
                          <span className="text-adm-mono tabular-nums">{money(p.outstanding!)}</span>
                          <Link className={small} href={profile(p, "Payments") + "&do=Record+payment"} aria-label={"Record payment for " + p.fullName}>
                            <span>Record<span className="max-md:hidden"> payment</span></span>
                          </Link>
                        </span>
                      </li>
                    ))}
                </ul>
                {!people.some((p) => p.balanceDue) && <Empty name="No balances due" text="Every membership is paid in full." />}
              </Card>
            )}
          </>
        )}
        {gate.permissions.includes("leads.view") && <FollowUps {...desk} />}
        <Scans {...desk} />
      </div>
      {!owner && <Note>Money tiles, revenue and profit are visible to the owner only. Receptionists see operational reports.</Note>}
    </section>
  );
}

function FrontDesk({ gate, now, today, inside }: Desk & { inside: number }) {
  const scans = useRecentScans(gate, today, 1);
  const last = scans.status === "ready" ? scans.data[0] : undefined;
  const hour = istHour(now);
  return (
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-[20px] border border-(--admin-hero-border) bg-(--admin-hero) p-6 text-(--admin-hero-fg) shadow-md">
      <div>
        <p className="text-xs text-(--admin-hero-muted)">Front desk</p>
        <h2 className="text-adm-title">Ready for the {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"} rush</h2>
        <p className="text-(--admin-hero-muted)">
          {plural(inside, "member")} inside{last && " · last scan " + time(last.at)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/admin/members/add" className={cn(secondary, "border-(--admin-hero-dim) bg-transparent text-(--admin-hero-fg) hover:bg-(--admin-hero-pill)")}>New member</Link>
        <Link href="/admin/scanner" className={cn(secondary, "border-transparent bg-(--admin-hero-fg) text-(--admin-hero) hover:bg-(--admin-hero-fg)")}>Open scanner</Link>
      </div>
    </div>
  );
}

function Hero({ gate, today, now, inside }: Desk & { inside: number }) {
  const visits = useVisits(gate, today, today);
  // The 28 days before today hold exactly four of each weekday.
  const usual = usePeakHours(gate, { from: addDays(today, -28), to: addDays(today, -1) });
  const failed = visits.status === "error" ? visits : usual.status === "error" ? usual : null;
  if (failed) return <Pending query={failed} title="Today’s visitors" />;
  const sessions = visits.status === "ready" ? visits.data.map((v) => v.session).filter((s) => s.status !== "voided") : [];
  const hours = Array.from({ length: 17 }, (_, i) => i + 6);
  const average = hours.map((h) => (usual.status === "ready" ? usual.data.cells.filter((c) => c.weekday <= 5 && c.hour === h).reduce((n, c) => n + c.sessions, 0) / 20 : 0));
  const loading = visits.status !== "ready" || usual.status !== "ready";
  return (
    <section aria-label="Today’s unique visitors" aria-busy={loading} className="grid gap-8 rounded-[20px] border border-(--admin-hero-border) bg-(--admin-hero) p-5 text-(--admin-hero-fg) shadow-md md:p-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
      {loading ? (
        <p role="status" className="grid min-h-44 place-items-center text-(--admin-hero-muted) lg:col-span-2">Loading today’s figures…</p>
      ) : (
        <>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>Today’s unique visitors</h2>
              <span className="rounded-full bg-(--admin-hero-inset) px-2.5 py-1 text-xs text-(--admin-hero-muted)">As of {time(now)}</span>
            </div>
            <DotNumber value={new Set(sessions.map((s) => s.memberId)).size} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href="/admin/attendance" className="inline-flex min-h-8 items-center gap-2 rounded-full bg-(--admin-hero-pill) px-3 font-medium text-(--admin-hero-link) hover:underline pointer-coarse:min-h-11">
                <span aria-hidden className="size-1.5 rounded-full bg-(--admin-hero-fg)" />
                {inside} inside now
              </Link>
              <span className="text-(--admin-hero-muted)">
                {sessions.length ? plural(sessions.length, "session") + " today, including re-entries" : "No check-ins yet today"}
              </span>
              {!sessions.length && <Link href="/admin/scanner" className="font-medium text-(--admin-hero-link) hover:underline">Open scanner →</Link>}
            </div>
          </div>
          <HourPairs today={hours.map((h) => sessions.filter((s) => istHour(s.checkInAt) === h).length)} average={average} />
        </>
      )}
    </section>
  );
}

function PersonalTraining({ gate, today, now }: Desk) {
  const query = useManagement(gate);
  if (query.status !== "ready") return <Group name="Personal training"><Pending query={query} title="Personal training" /></Group>;
  const { coaches, links, shifts = [], requests, credits } = query.data;
  const active = coaches.filter((c) => c.status === "active");
  const ids = new Set<string>(active.map((c) => c.id));
  const waiting = coaches.filter((c) => c.status === "pending_approval").length;
  const live = links.filter((l) => !l.ended);
  const stranded = live.filter((l) => !ids.has(l.coachId)).length;
  const ist = (s: string) => new Date(Date.parse(s) + 330 * 60000).toISOString().slice(0, 10);
  const onShift = new Set(shifts.filter((s) => ids.has(s.coach) && ist(s.start) === today).map((s) => s.coach)).size;
  const week = isoWeekStart(today);
  const done = credits.filter((c) => c.delta < 0 && ist(c.at) >= week && c.at <= now).reduce((n, c) => n - c.delta, 0);
  const ending = requests.filter((r) => r.paid && r.paid.expires >= today && r.paid.expires <= addDays(today, 14)).length;
  return (
    <Group name="Personal training">
      <Stats
        values={{
          "Active trainers": { value: active.length, note: active.filter((c) => c.offersPt).length + " offer PT" + (waiting ? " · " + waiting + " awaiting approval" : ""), href: "/admin/trainers", action: "Trainers" },
          "Trainers checked in today": { value: onShift + " of " + active.length, note: onShift === active.length && active.length ? "All on shift" : active.length - onShift + " not in yet", tone: onShift === active.length && active.length ? "success" : "neutral", href: "/admin/trainers" },
          "Clients with a trainer": { value: new Set(live.map((l) => l.memberId)).size, note: stranded ? stranded + " need a new trainer" : live.length ? "All have an active trainer" : "No one assigned yet", tone: stranded ? "danger" : live.length ? "success" : "neutral", href: "/admin/trainers", action: stranded ? "Reassign" : "View" },
          "PT sessions done this week": { value: done, note: "Since Monday", href: "/admin/trainers" },
          "PT packages ending soon": { value: ending, note: "Next 14 days", tone: ending ? "warning" : "neutral", href: "/admin/pt-packages" },
        }}
      />
    </Group>
  );
}

function Money({ gate, range, label, due, outstanding }: Pick<Desk, "gate"> & { range: ReturnType<typeof rangeFor>; label: string; due: number; outstanding: number | null }) {
  const earlier = before(range);
  const now = useRevenue(gate, range, "day");
  const then = useRevenue(gate, earlier, "day");
  if (now.status !== "ready" || then.status !== "ready") return <Group name="Money · owner only"><Pending query={now.status !== "ready" ? now : then} title="Money" /></Group>;
  const spent = now.data.expenses;
  return (
    <Group name="Money · owner only">
      <Stats
        values={{
          ["Collections " + label]: { value: money(now.data.netRevenue), ...change(now.data.netRevenue, then.data.netRevenue, spanText(earlier)), href: "/admin/payments" },
          ["Expenses " + label]: { value: money(spent.total), note: spent.byCategory.slice(0, 3).map((c) => c.name).join(", ") || "None recorded", href: "/admin/expenses" },
          ["Estimated profit " + label]: { value: money(now.data.estimatedProfit), note: "Collections − expenses", href: "/admin/reports" },
          "Outstanding balances": { value: outstanding === null ? "—" : money(outstanding), note: plural(due, "member"), tone: due ? "warning" : "success", href: "/admin/members?due=1" },
        }}
      />
    </Group>
  );
}

function Charts({ gate, today, owner }: Desk & { owner: boolean }) {
  const first = monthStart(addDays(monthStart(today), -335));
  const revenue = useRevenue(gate, { from: first, to: today }, "month", owner);
  const retention = useRetention(gate, today);
  const peak = usePeakHours(gate, { from: addDays(today, -29), to: today });
  const months = retention.status === "ready" ? retention.data.months : [];
  const full = months.filter((m) => m.month < today.slice(0, 7) && m.renewalRate !== null).at(-1);
  const closed = months.filter((m) => m.churnRate !== null).at(-1);
  const growth = retention.status === "ready" ? retention.data.growth : [];
  const buckets = revenue.status === "ready" ? revenue.data.buckets : [];
  const best = buckets.reduce<(typeof buckets)[number] | null>((top, b) => (b.netRevenue > (top?.netRevenue ?? 0) ? b : top), null);
  const cells = peak.status === "ready" ? peak.data.cells : [];
  const weekdayHours = new Map<number, number>();
  for (const c of cells) if (c.weekday <= 5) weekdayHours.set(c.hour, (weekdayHours.get(c.hour) ?? 0) + c.sessions);
  const busiest = [...weekdayHours].sort((a, b) => b[1] - a[1])[0]?.[0];
  const early = <Empty name="Not enough data yet" text="Charts appear after the first week." />;
  return (
    <>
      <Group name="Retention">
        {retention.status !== "ready" ? (
          <Pending query={retention} title="Retention" />
        ) : (
          <Stats
            values={{
              "Renewal rate": { value: full ? Math.round(full.renewalRate! * 100) + "%" : "—", note: full ? monthName(full.month, true) + " (last full month)" + (full.pending ? " · still open" : "") : "No data yet", href: "/admin/reports?tab=" + encodeURIComponent("Memberships & retention") },
              Churn: { value: closed ? Math.round(closed.churnRate! * 100) + "%" : "Pending", note: closed ? monthName(closed.month, true) : "The renewal window is still open", tone: "neutral", href: "/admin/reports?tab=" + encodeURIComponent("Memberships & retention") },
            }}
          />
        )}
      </Group>
      <div className={cn("grid gap-4 md:grid-cols-2", owner ? "xl:grid-cols-3" : "")}>
        {owner &&
          (revenue.status !== "ready" ? (
            <Pending query={revenue} title="Revenue" tiles={false} />
          ) : (
            <Card name="Revenue by month" subtitle="Net collections, last 12 months" action={<Link className={link} href="/admin/reports">Reports →</Link>}>
              {best ? <Bars caption="Net collections by month" points={buckets.map((b) => ({ label: monthName(b.periodStart), value: b.netRevenue, text: money(b.netRevenue) }))} /> : early}
              {best && (
                <p className="text-xs text-fg-muted">
                  <strong className="text-adm-body font-medium text-fg">{money(best.netRevenue)}</strong> {monthName(best.periodStart, true)} · best month
                </p>
              )}
            </Card>
          ))}
        {retention.status !== "ready" ? (
          <Pending query={retention} title="Active members" tiles={false} />
        ) : (
          <Card name="Active members" subtitle="End of month, last 12 months">
            {growth.some((g) => g.activeMembers) ? (
              <>
                <Line caption="Active members at each month's end" points={growth.map((g) => ({ label: monthName(g.month), value: g.activeMembers }))} />
                <p className="flex items-center gap-2">
                  <strong className="font-medium">{growth.at(-1)!.activeMembers}</strong>
                  <Pill tone={growth.at(-1)!.netChange < 0 ? "danger" : "success"}>
                    {(growth.at(-1)!.netChange >= 0 ? "+" : "") + growth.at(-1)!.netChange} this month
                  </Pill>
                </p>
              </>
            ) : early}
          </Card>
        )}
        {peak.status !== "ready" ? (
          <Pending query={peak} title="Peak hours" tiles={false} />
        ) : (
          <Card name="Peak hours" subtitle="Check-ins by hour, last 30 days" className={owner ? "md:max-xl:col-span-2" : ""}>
            {cells.length ? <PeakHours cells={cells} /> : early}
            {busiest !== undefined && <p className="text-xs text-fg-muted">Busiest: weekdays {clockHour(busiest)} – {clockHour(busiest + 1)}</p>}
          </Card>
        )}
      </div>
    </>
  );
}

function FollowUps({ gate, today }: Desk) {
  const query = useLeads(gate);
  if (query.status !== "ready") return <Pending query={query} title="Follow-ups" tiles={false} />;
  const due = query.data.filter((l) => l.followUpOn && l.followUpOn <= today && l.status !== "converted" && l.status !== "lost").sort((a, b) => (a.followUpOn! < b.followUpOn! ? -1 : 1));
  return (
    <Card name="Follow-ups due" subtitle={plural(due.length, "lead") + " to contact today"} action={<Link className={link} href="/admin/leads?view=due">Leads →</Link>}>
      <ul>
        {due.slice(0, 4).map((l) => (
          <li key={l.id} className={cn(row, "flex-nowrap")}>
            <Link href={"/admin/leads?lead=" + l.id} className="min-w-0 hover:underline">
              <Person name={l.fullName} note={l.type.replaceAll("_", " ") + " · " + (l.followUpOn! < today ? "due " + shortDay(l.followUpOn!) : "due today")} />
            </Link>
            <Link className={small} href={"/admin/leads?lead=" + l.id + "&do=log"} aria-label={"Log call with " + l.fullName}>Log call</Link>
          </li>
        ))}
      </ul>
      {!due.length && <Empty name="No follow-ups due" text="Leads with a follow-up date appear here on the day." />}
    </Card>
  );
}

function Scans({ gate, today }: { gate: Desk["gate"]; today: IsoDate }) {
  const query = useRecentScans(gate, today);
  if (query.status !== "ready") return <Pending query={query} title="Recent scans" tiles={false} />;
  return (
    <Card name="Recent scans" subtitle="Front desk · live" action={<Link className={link} href="/admin/scanner">Open scanner →</Link>}>
      <ul>
        {query.data.map((s, i) => {
          const [text, tone] = scanLabels[s.result];
          return (
            <li key={i} className={cn(row, "min-h-12 flex-nowrap py-2")}>
              <span className="flex min-w-0 items-center gap-5">
                <time className="w-16 shrink-0 text-adm-mono text-fg-muted" dateTime={s.at}>{time(s.at)}</time>
                <span className="truncate">{s.member?.name ?? "—"}</span>
              </span>
              <Pill tone={s.overridden ? "warning" : tone}>{s.overridden ? "Let in by override" : text}</Pill>
            </li>
          );
        })}
      </ul>
      {!query.data.length && <Empty name="No scans yet today" text="Check-ins, refusals and check-outs appear here as they happen." />}
    </Card>
  );
}
