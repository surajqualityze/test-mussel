"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deskAction, useDirectory } from "@/features/admin-members/data";
import { useGymSettings, useVisits } from "@/features/admin-desk/data";
import { useAttendanceReport, useRecentScans } from "@/features/admin-reports/data";
import { addDays, isoWeekday } from "@/lib/iso-date";
import type { DirectoryMember } from "@/services/contracts/members";
import type { AttendanceSession, ScanOutcome, SessionListRow } from "@/types/domain/attendance";
import type { IdempotencyKey, IsoDate, IsoInstant } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Bars, clockHour } from "../charts";
import { Avatar, Card, Details, Effect, Empty, Heading, matches, MemberPill, Note, Pending, Person, Pill, plural, profile, Saved, scanLabels, Search, Segmented, small, stack, Stats, Table, Tabs, termPill, time, Workspace, type Desk, type Tone } from "../desk";
import { displayDate, Field, Overlay, primary, secondary } from "../members/controls";
import { Credit, duration, sourceName } from "../members/profile/visits";
import { money } from "../members/profile/terms";
import { rangeFor, RangePicker, type Range } from "../ranges";
import { Export } from "../reports/export";
import { Simulator, type Shown } from "../scanner/simulator";

export function Attendance() {
  return <Workspace>{(desk) => <Visits {...desk} />}</Workspace>;
}
export function Scanner() {
  return <Workspace>{(desk) => <Reception {...desk} />}</Workspace>;
}

const status: Record<AttendanceSession["status"], [string, Tone]> = {
  open: ["Inside", "info"],
  completed: ["Completed", "success"],
  auto_closed: ["Auto-closed", "warning"],
  voided: ["Voided", "danger"],
};
const since = (from: string, now: string) => duration(Math.max(0, (Date.parse(now) - Date.parse(from)) / 1000));
const long = (day: string) => new Date(day).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });

function Visits({ gate, today, now }: Desk) {
  const { gymId, userId } = gate.session;
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get("view");
  const tab = asked === "history" ? "History" : asked === "today" ? "Today" : "Inside now";
  const visits = useVisits(gate, today, today);
  const yesterday = useVisits(gate, addDays(today, -7), addDays(today, -7));
  const directory = useDirectory(gymId, userId);
  const settings = useGymSettings(gate, today);
  const [manual, open] = useState(false);
  const [detail, show] = useState<SessionListRow>();
  const [message, notify] = useState("");
  const query = visits.status !== "ready" ? visits : directory;
  if (visits.status !== "ready" || directory.status !== "ready") return <><Heading name="Attendance" /><Pending query={query} title="Attendance" /></>;
  const people = new Map(directory.data.map((m) => [m.id, m]));
  const valid = visits.data.filter((x) => x.session.status !== "voided");
  const inside = valid.filter((x) => x.session.status === "open");
  const visitors = new Set(valid.map((x) => x.member.id)).size;
  const last = yesterday.status === "ready" ? new Set(yesterday.data.filter((x) => x.session.status !== "voided").map((x) => x.member.id)).size : null;
  const finished = valid.filter((x) => x.session.status === "completed" && x.session.durationSeconds);
  const closed = valid.filter((x) => x.session.status === "auto_closed").length;
  const hours = settings.status === "ready" ? settings.data.hours.find((h) => h.weekday === isoWeekday(today)) : undefined;
  const props = { gate, today, now, people, show };
  return (
    <section className={stack}>
      <Heading name="Attendance" subtitle={long(today) + " · gym-local day · live"}>
        <button className={secondary} onClick={() => { notify(""); open(true); }}>
          <NavIcon name="DeskEdit" /> Manual check-in
        </button>
        <Link className={primary} href="/admin/scanner">
          <NavIcon name="Icon" /> Open scanner
        </Link>
      </Heading>
      <Saved text={message} />
      <Stats
        values={{
          "Unique visitors": { value: visitors, icon: "Members", note: last === null ? "Today" : (visitors >= last ? "+" : "−") + Math.abs(visitors - last) + " vs last " + long(today).slice(0, 3), tone: last === null ? undefined : visitors >= last ? "success" : "neutral" },
          Sessions: { value: valid.length, icon: "Icon1", note: plural(valid.length - visitors, "repeat visit"), tone: "neutral" },
          "Inside now": { value: inside.length, icon: "Icon", note: "Live", tone: "info", onClick: () => router.push("/admin/attendance") },
          "Completed visits": { value: finished.length, icon: "Check", note: finished.length ? "Avg " + duration(finished.reduce((n, x) => n + x.session.durationSeconds!, 0) / finished.length) : "None yet", tone: "neutral" },
          "Auto-closed": { value: closed, icon: "Clock", note: closed ? "No check-out by close" : "None today", tone: closed ? "danger" : "neutral" },
        }}
      />
      <Tabs items={["Inside now", "Today", "History"]} selected={tab} choose={(name) => router.push("/admin/attendance" + (name === "Inside now" ? "" : "?view=" + name.toLowerCase()))} />
      {tab === "Inside now" && <Inside {...props} rows={inside} notify={notify} />}
      {tab === "Inside now" && (
        <Note>Members check out by scanning again or at the desk. Anyone still inside at closing time{hours && !hours.isClosed ? " (" + time(today + "T" + hours.closesAt.slice(0, 5) + ":00+05:30") + ")" : ""} is closed automatically and marked “Auto-closed”.</Note>
      )}
      {tab === "Today" && <Sessions {...props} rows={visits.data} />}
      {tab === "Today" && <Note>{gate.permissions.includes("attendance.correct_past") ? "Every correction needs a reason and is logged." : "Receptionists can correct today’s sessions only, with a reason. Earlier days are corrected by the owner. Every correction is logged."}</Note>}
      {tab === "History" && <History {...props} />}
      {manual && (
        <Overlay title="Manual check-in" subtitle="Use when the member can’t show their QR" close={() => open(false)}>
          <div className="p-6">
            <Manual gate={gate} now={now} members={directory.data} inside={inside} done={(text) => { open(false); notify(text); }} />
          </div>
        </Overlay>
      )}
      {detail && <SessionDetail gate={gate} today={today} detail={detail} member={people.get(detail.member.id)} close={(text) => { show(undefined); if (text) notify(text); }} />}
    </section>
  );
}

type ListProps = Desk & { people: Map<string, DirectoryMember>; show: (row: SessionListRow) => void };

function flags(m: DirectoryMember | undefined, session: AttendanceSession, now: string): [string, Tone][] {
  const list: [string, Tone][] = [];
  if (m?.outstanding) list.push([money(m.outstanding) + " due", "danger"]);
  if (m?.expiring && m.validity.status === "active") list.push(["Ends in " + plural(m.validity.daysLeft, "day"), "warning"]);
  if (Date.parse(now) - Date.parse(session.checkInAt) > 2 * 3600000) list.push(["Over 2 h", "info"]);
  if (session.admittedByOverride) list.push(["Override", "warning"]);
  return list;
}

function Inside({ gate, now, people, rows, show, notify }: ListProps & { rows: SessionListRow[]; notify: (text: string) => void }) {
  const [term, search] = useState("");
  const [filter, choose] = useState("All");
  const [busy, wait] = useState("");
  const [error, report] = useState("");
  const over = (x: SessionListRow) => Date.parse(now) - Date.parse(x.session.checkInAt) > 2 * 3600000;
  const owes = (x: SessionListRow) => !!people.get(x.member.id)?.balanceDue;
  const owner = gate.permissions.includes("payments.view_all");
  const items = owner ? ["All", "Over 2 h", "Balance due"] : ["All", "Over 2 h"];
  const list = rows
    .filter((x) => (filter === "All" || (filter === "Over 2 h" ? over(x) : owes(x))) && (x.member.name + " " + x.member.code).toLowerCase().includes(term.trim().toLowerCase()))
    .map((x) => ({ ...x, id: x.session.id }));
  async function leave(x: SessionListRow) {
    wait(x.session.id);
    const result = await deskAction((api) => api.attendance.checkOut(gate.session.gymId, { sessionId: x.session.id, source: "manual_staff" }));
    wait("");
    report(result.ok ? "" : result.message);
    if (result.ok) notify(x.member.name + " checked out.");
  }
  return (
    <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
      <div className="flex flex-wrap items-center gap-2.5">
        <Search label="Search attendance" placeholder="Search who’s inside" value={term} change={search} />
        <Segmented label="Show" items={items} counts={[rows.length, rows.filter(over).length, rows.filter(owes).length]} selected={filter} choose={choose} />
      </div>
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
      <Table
        key={term + filter}
        label="Inside now"
        rows={list}
        empty={<Empty name={rows.length ? "No visits to show" : "Nobody is inside"} text={rows.length ? "Clear the search or filter." : "Check-ins from the scanner appear here at once."} />}
        columns={[
          { name: "Member", cell: (x) => <button className="text-start focus-visible:outline-2 focus-visible:outline-ring" onClick={() => show(x)}><Person name={x.member.name} note={<>{x.member.code}<span className="lg:hidden"> · in {time(x.session.checkInAt)}</span></>} /></button> },
          { name: "Plan", from: "xl", cell: (x) => people.get(x.member.id)?.validity.planName ?? "—" },
          { name: "Checked in", from: "lg", cell: (x) => <span className="text-adm-mono">{time(x.session.checkInAt)}</span> },
          { name: "Inside for", from: "md", cell: (x) => since(x.session.checkInAt, now) },
          { name: "Source", from: "xl", cell: (x) => sourceName(x.session.checkInSource) },
          { name: "Flags", from: "md", cell: (x) => <span className="flex flex-wrap gap-1">{flags(people.get(x.member.id), x.session, now).map(([text, tone]) => <Pill key={text} tone={tone} dot>{text}</Pill>)}</span> },
          { name: "Action", end: true, cell: (x) => <button className={small} disabled={!!busy} aria-label={"Check out " + x.member.name} onClick={() => leave(x)}>{busy === x.session.id ? "Saving…" : "Check out"}</button> },
        ]}
      />
    </div>
  );
}

function Sessions({ rows, show, now, past = false }: Pick<ListProps, "show" | "now"> & { rows: SessionListRow[]; past?: boolean }) {
  const [term, search] = useState("");
  const [state, choose] = useState("All");
  const [source, pick] = useState("Any source");
  const states = { Inside: "open", Completed: "completed", "Auto-closed": "auto_closed", Voided: "voided" } as Record<string, string>;
  const all = rows.map((x) => x.session);
  const sources = { QR: "qr", Manual: "manual_search", Correction: "correction" } as Record<string, string>;
  const list = rows
    .filter((x) => (state === "All" || x.session.status === states[state]) && (source === "Any source" || x.session.checkInSource === sources[source]) && (x.member.name + " " + x.member.code).toLowerCase().includes(term.trim().toLowerCase()))
    .map((x) => ({ ...x, id: x.session.id }));
  return (
    <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
      <div className="flex flex-wrap items-center gap-2.5">
        <Search label="Search attendance" placeholder="Member or MH- code" value={term} change={search} />
        <Segmented label="Status" items={["All", ...Object.keys(states)]} selected={state} choose={choose} />
        <Segmented label="Source" items={["Any source", ...Object.keys(sources)]} selected={source} choose={pick} />
      </div>
      <Table
        key={term + state + source}
        label="Sessions"
        rows={list}
        open={show}
        openLabel={(x) => "View session of " + x.member.name}
        empty={<Empty name="No visits to show" text="Clear the search or filters." />}
        columns={[
          { name: "Member", cell: (x) => <Person name={x.member.name} note={<><span className={past ? "max-md:hidden" : ""}>{x.member.code}</span><span className="md:hidden">{past ? displayDate(x.session.gymDate).slice(0, -5) + ", " : " · "}{time(x.session.checkInAt)}</span></>} /> },
          ...(past ? [{ name: "Date", from: "md" as const, cell: (x: SessionListRow) => displayDate(x.session.gymDate) }] : []),
          { name: "In", from: "md", cell: (x) => <span className="text-adm-mono whitespace-nowrap">{time(x.session.checkInAt)}</span> },
          { name: "Out", from: "md", cell: (x) => <span className="text-adm-mono whitespace-nowrap">{x.session.checkOutAt ? time(x.session.checkOutAt) : "—"}</span> },
          { name: "Duration", from: "lg", cell: (x) => (x.session.durationSeconds ? duration(x.session.durationSeconds) : x.session.status === "open" ? since(x.session.checkInAt, now) : "—") },
          { name: "Source", from: "xl", cell: (x) => sourceName(x.session.checkInSource) },
          { name: "Credit", from: "xl", cell: (x) => <Credit session={x.session} all={all} /> },
          { name: "Status", cell: (x) => <Pill tone={status[x.session.status][1]} dot>{status[x.session.status][0]}</Pill> },
        ]}
      />
    </div>
  );
}

function History({ gate, today, now, show }: ListProps) {
  const [range, set] = useState<Range>(() => rangeFor("7D", today));
  const report = useAttendanceReport(gate, range);
  const visits = useVisits(gate, range.from, range.to);
  const failed = [report, visits].find((q) => q.status === "error") ?? [report, visits].find((q) => q.status !== "ready");
  const rows = visits.status === "ready" ? visits.data : [];
  const days = report.status === "ready" ? report.data.daily.map((d) => daily(d, rows)) : [];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <RangePicker range={range} today={today} change={set} />
        {report.status === "ready" && <Export gate={gate} label="Export CSV" period={displayDate(range.from) + " – " + displayDate(range.to)} sheets={[{ name: "Attendance", rows: [["Date", "Unique visitors", "Sessions", "Auto-closed"], ...days.map((d) => [d.date, d.uniqueVisitors, d.sessions, d.autoClosed])] }]} />}
      </div>
      {failed || visits.status !== "ready" ? (
        <Pending query={failed ?? visits} title="Attendance history" tiles={false} />
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-5">
            <Card name="Unique visitors per day" subtitle={displayDate(range.from) + " – " + displayDate(range.to)}>
              <Bars caption="Unique visitors per day" every={days.length <= 10} points={days.map((d) => ({ label: days.length <= 10 ? long(d.date).slice(0, 3) + " " + Number(d.date.slice(8)) : long(d.date).slice(5, 11), value: d.uniqueVisitors }))} />
            </Card>
            <Card name="Average stay" subtitle="Completed visits in this period">
              <Average visits={visits.data} />
            </Card>
          </div>
          <Card name="By day">
            <Table
              key={range.from + range.to}
              label="By day"
              rows={[...days].reverse()}
              columns={[
                { name: "Date", cell: (d) => long(d.date).slice(0, -5) },
                { name: "Unique", end: true, cell: (d) => d.uniqueVisitors },
                { name: "Sessions", end: true, cell: (d) => d.sessions },
                { name: "Avg stay", from: "md", end: true, cell: (d) => (d.stay ? duration(d.stay) : "—") },
                { name: "Peak", from: "md", end: true, cell: (d) => (d.peak === null ? "—" : clockHour(d.peak)) },
                { name: "Auto-closed", from: "md", end: true, cell: (d) => d.autoClosed },
                { name: "Corrections", from: "lg", end: true, cell: (d) => d.corrections },
              ]}
            />
          </Card>
          <Sessions rows={visits.data} show={show} now={now} past />
        </>
      )}
    </>
  );
}

/** One line of "By day": the report's counts, plus what only the sessions themselves tell. */
function daily(d: { date: IsoDate; uniqueVisitors: number; sessions: number }, rows: SessionListRow[]) {
  const own = rows.filter((x) => x.session.gymDate === d.date).map((x) => x.session);
  const done = own.filter((s) => s.status === "completed" && s.durationSeconds);
  const hours = new Map<number, number>();
  for (const s of own) if (s.status !== "voided") {
    const hour = new Date(Date.parse(s.checkInAt) + 330 * 60000).getUTCHours();
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }
  return {
    ...d,
    id: d.date,
    stay: done.length ? done.reduce((n, s) => n + s.durationSeconds!, 0) / done.length : null,
    peak: [...hours].sort((a, c) => c[1] - a[1] || a[0] - c[0])[0]?.[0] ?? null,
    autoClosed: own.filter((s) => s.status === "auto_closed").length,
    corrections: own.filter((s) => s.checkInSource === "correction" || s.checkOutSource === "correction" || s.status === "voided").length,
  };
}

function Average({ visits }: { visits: SessionListRow[] }) {
  const done = visits.filter((x) => x.session.status === "completed" && x.session.durationSeconds).map((x) => x.session.durationSeconds!);
  const part = (test: (s: number) => boolean) => (done.length ? Math.round((done.filter(test).length / done.length) * 100) + "%" : "—");
  return (
    <>
      <p className="text-adm-display">{done.length ? duration(done.reduce((n, s) => n + s, 0) / done.length) : "—"}</p>
      <Effect values={{ "Under 45 min": part((s) => s < 2700), "45–90 min": part((s) => s >= 2700 && s <= 5400), "Over 90 min": part((s) => s > 5400) }} />
    </>
  );
}

/** Find a member by hand, confirm who they are, then run the same check-in rules as a scan. */
function Manual({ gate, now, members, inside, code = "", done, field = "Manual check-in" }: { gate: Desk["gate"]; now: string; members: DirectoryMember[]; inside: SessionListRow[]; code?: string; done: (text: string) => void; field?: string }) {
  const [term, lookup] = useState(code);
  const [picked, pick] = useState<DirectoryMember>();
  const [outcome, result] = useState<ScanOutcome>();
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const candidates = members.filter((m) => matches(m, term)).slice(0, 6);
  const session = inside.find((x) => x.member.id === picked?.id)?.session;
  const gymId = gate.session.gymId;
  function clear() {
    pick(undefined);
    result(undefined);
    report("");
    lookup("");
  }
  async function admit(overrideReason: string | null) {
    if (!picked) return;
    wait(true);
    const res = await deskAction((api) => api.attendance.checkIn(gymId, { memberId: picked.id, deviceId: null, requestId: crypto.randomUUID() as IdempotencyKey, overrideReason }));
    wait(false);
    if (!res.ok) return report(res.message);
    report("");
    result(res.data);
  }
  async function leave() {
    if (!session || !picked) return;
    wait(true);
    const res = await deskAction((api) => api.attendance.checkOut(gymId, { sessionId: session.id, source: "manual_staff" }));
    wait(false);
    if (!res.ok) return report(res.message);
    const name = picked.fullName;
    clear();
    done(name + " checked out.");
  }
  return (
    <div className="space-y-3">
      <Field title={field} type="search" placeholder="Search name, phone (last 4) or MH- code" value={term} onChange={(e) => lookup(e.target.value)} autoComplete="off" />
      {term.trim() &&
        (candidates.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-[14px] border border-border bg-surface">
            {candidates.map((m) => (
              <li key={m.id}>
                <button className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" onClick={() => { pick(m); result(undefined); report(""); }}>
                  <Person name={m.fullName} note={m.memberCode + " · " + (m.validity.planName ?? "No membership")} />
                  <MemberPill member={m} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty name="No matching members" text="Check the spelling, or search by the last 4 digits of the phone." />
        ))}
      {picked && (
        <Overlay title={outcome ? scanLabels[outcome.result][0] : session ? "Already inside" : "Confirm identity"} subtitle={picked.memberCode} close={busy ? undefined : clear}>
          <div className="space-y-4 p-6">
            <Who member={picked} />
            {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
            {outcome ? (
              <>
                <Outcome outcome={outcome} />
                {outcome.canOverride && (
                  <form
                    className="space-y-4 border-t border-border pt-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void admit(String(new FormData(e.currentTarget).get("reason")));
                    }}
                  >
                    <Field title="Override reason" required minLength={5} name="reason" suggestions={["Paying today", "Renewal in progress", "Owner approved"]} hint="Audited and listed with this month’s overrides." />
                    <button className={secondary} disabled={busy}><NavIcon name="Lock" /> Override and check in</button>
                  </form>
                )}
                <footer className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
                  {(outcome.result === "membership_expired" || outcome.result === "no_membership") && <Link className={secondary} href={profile(picked, "Membership") + "&do=Renew"}>{outcome.result === "no_membership" ? "Assign membership" : "Renew"}</Link>}
                  <button className={primary} disabled={busy} onClick={() => { const text = outcome.result === "checked_in" ? picked.fullName + " checked in." : ""; clear(); done(text); }}>Done</button>
                </footer>
              </>
            ) : session ? (
              <>
                <Effect values={{ "Checked in": time(session.checkInAt), "Inside for": since(session.checkInAt, now) }} />
                <footer className="flex justify-end gap-2.5 border-t border-border pt-4">
                  <button className={secondary} disabled={busy} onClick={clear}>Cancel</button>
                  <button className={primary} disabled={busy} onClick={leave}>Confirm check out</button>
                </footer>
              </>
            ) : (
              <>
                <Note>{picked.photoPath ? "Check the member’s face against the registered photo" : "No registered photo: ask for photo ID and check the details"} before letting them in. The visit is logged as manual with your name.</Note>
                <footer className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
                  <button className={secondary} disabled={busy} onClick={() => { clear(); done("Identity not confirmed. No visit recorded."); }}>Not a match</button>
                  <button className={primary} disabled={busy} onClick={() => admit(null)}><NavIcon name="Confirm" /> Confirm and check in</button>
                </footer>
              </>
            )}
          </div>
        </Overlay>
      )}
    </div>
  );
}

function Who({ member }: { member: DirectoryMember }) {
  const v = member.validity;
  return (
    <div className="flex items-center gap-4">
      <Avatar name={member.fullName} photo={member.photoPath} large />
      <div className="min-w-0 space-y-1">
        <h3 className="text-xl font-semibold">{member.fullName}</h3>
        <p className="text-xs text-fg-muted"><span className="text-adm-mono">{member.memberCode}</span> · {v.planName ?? "No membership"}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          <Pill tone={member.status === "inactive" ? "neutral" : v.status === "none" ? "neutral" : termPill[v.status][1]} dot>{member.status === "inactive" ? "Inactive" : v.status === "none" ? "No membership" : termPill[v.status][0]}</Pill>
          {v.effectiveEndDate && (v.daysLeft > 0 ? "Valid until " : "Ended ") + displayDate(v.effectiveEndDate)}
        </p>
      </div>
    </div>
  );
}

const advice: Partial<Record<ScanOutcome["result"], string>> = {
  membership_expired: "The membership has ended. Renew it, or override with a reason.",
  no_membership: "There is no membership on this account yet.",
  membership_frozen: "The membership is paused. Resume it to allow entry.",
  membership_upcoming: "The membership hasn’t started yet.",
  outside_hours: "The gym is outside its opening hours.",
  gym_closed: "The gym is closed today.",
  member_inactive: "The account is deactivated. An override isn’t possible; the owner must reactivate it first.",
  duplicate_ignored: "This was a repeat of the last scan. Nothing changed.",
};

function Outcome({ outcome }: { outcome: ScanOutcome }) {
  const [text, tone] = scanLabels[outcome.result];
  const box = { success: "bg-success-bg text-success", danger: "bg-danger-bg text-danger", warning: "bg-warning-bg text-warning", info: "bg-info-bg text-info", neutral: "bg-bg-subtle text-fg" }[tone];
  return (
    <>
      <p role="status" className={cn("rounded-[12px] p-3.5 font-medium", box)}>{text}{advice[outcome.result] && ". " + advice[outcome.result]}</p>
      {outcome.membership?.graceUntil && <p className="rounded-[12px] bg-warning-bg p-3.5 text-warning">In grace period until {displayDate(outcome.membership.graceUntil)}</p>}
      {outcome.paymentWarning && <p className="rounded-[12px] bg-warning-bg p-3.5 text-warning">Balance due {money(outcome.paymentWarning.outstanding)}</p>}
      {outcome.session && <Effect values={{ "Checked in": time(outcome.session.checkInAt), Credit: outcome.creditCreated ? "Counted for today" : "Same day, already counted" }} />}
    </>
  );
}

function SessionDetail({ gate, today, detail, member, close }: { gate: Desk["gate"]; today: IsoDate; detail: SessionListRow; member?: DirectoryMember; close: (text?: string) => void }) {
  const { session } = detail;
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [correcting, correct] = useState(false);
  const day = useVisits(gate, session.gymDate, session.gymDate, session.memberId);
  const gymId = gate.session.gymId;
  const local = (s: string) => new Date(Date.parse(s) + 330 * 60000).toISOString().slice(11, 19);
  const editable = session.status !== "voided" && session.gymDate > addDays(today, -90) && (session.gymDate === today || gate.permissions.includes("attendance.correct_past"));
  async function leave() {
    wait(true);
    const res = await deskAction((api) => api.attendance.checkOut(gymId, { sessionId: session.id, source: "manual_staff" }));
    wait(false);
    if (!res.ok) return report(res.message);
    close(detail.member.name + " checked out.");
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const instant = (key: string) => new Date(session.gymDate + "T" + form.get(key) + "+05:30").toISOString() as IsoInstant;
    wait(true);
    const res = await deskAction((api) =>
      api.attendance.correct(gymId, {
        reason: String(form.get("reason")),
        change: form.get("action") === "void" ? { kind: "void", sessionId: session.id } : { kind: "edit_times", sessionId: session.id, checkInAt: instant("in"), checkOutAt: form.get("out") ? instant("out") : null },
      }),
    );
    wait(false);
    if (!res.ok) return report(Object.values(res.fieldErrors ?? {}).join(" ") || res.message);
    close("Session corrected.");
  }
  const steps = [
    [time(session.checkInAt), "Checked in · " + sourceName(session.checkInSource)],
    ...(session.overrideReason ? [["", "Admitted by override: “" + session.overrideReason + "”"]] : []),
    session.checkOutAt ? [time(session.checkOutAt), "Checked out · " + sourceName(session.checkOutSource ?? "")] : ["", "Waiting for check-out"],
    ...(session.voidReason ? [["", "Voided: “" + session.voidReason + "”"]] : []),
  ];
  return (
    <Overlay title={correcting ? "Correct session" : "Session detail"} subtitle={detail.member.name + " · " + detail.member.code} drawer={!correcting} close={busy ? undefined : () => close()}>
      <div className="flex-1 space-y-5 p-6">
        {correcting ? (
          <form className="space-y-4" onSubmit={save}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field title="Check-in" required name="in" type="time" step="1" defaultValue={local(session.checkInAt)} />
              <Field title="Check-out" name="out" type="time" step="1" defaultValue={session.checkOutAt ? local(session.checkOutAt) : ""} hint={session.status === "auto_closed" ? "Was closed automatically at closing time" : undefined} />
            </div>
            <Field title="Reason" name="reason" required minLength={5} maxLength={300} suggestions={["Forgot to scan out", "Scanned the wrong person", "Clock was wrong"]} />
            <label className="flex min-h-10 items-center gap-2.5"><input type="checkbox" name="action" value="void" className="size-4.5 accent-accent" /> Void this session instead</label>
            <Note>The original record is kept, and the change shows as a correction in history.</Note>
            {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
            <footer className="flex justify-end gap-2.5 border-t border-border pt-4">
              <button type="button" className={secondary} disabled={busy} onClick={() => correct(false)}>Cancel</button>
              <button className={primary} disabled={busy}>{busy ? "Saving…" : "Save correction"}</button>
            </footer>
          </form>
        ) : (
          <>
            {member && <Who member={member} />}
            <Details
              values={{
                Date: displayDate(session.gymDate),
                Status: <Pill tone={status[session.status][1]} dot>{status[session.status][0]}</Pill>,
                Duration: session.durationSeconds ? duration(session.durationSeconds) : "—",
                Credit: day.status === "ready" ? <Credit session={session} all={day.data.map((x) => x.session)} /> : "—",
              }}
            />
            <ol className="space-y-4 border-s border-border ps-5">
              {steps.map(([at, text], i) => (
                <li key={i} className="relative before:absolute before:top-1.5 before:-start-[25px] before:size-2.5 before:rounded-full before:bg-accent-text">
                  {text}
                  {at && <span className="block text-xs text-fg-muted">{at}</span>}
                </li>
              ))}
            </ol>
            {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
            <footer className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
              {member && <Link className={secondary} href={profile(member, "Attendance")}>Open member</Link>}
              {editable && <button className={secondary} disabled={busy} onClick={() => correct(true)}>Correct session</button>}
              {session.status === "open" && <button className={primary} disabled={busy} onClick={leave}>Confirm check out</button>}
            </footer>
          </>
        )}
      </div>
    </Overlay>
  );
}

/** Figma 55:3287: the viewport on the left, search and the last result on the right. */
function Reception({ gate, today, now }: Desk) {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const visits = useVisits(gate, today, today);
  const directory = useDirectory(gate.session.gymId, gate.session.userId);
  const scans = useRecentScans(gate, today, 6);
  const [shown, display] = useState<Shown>();
  const [message, notify] = useState("");
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (shown) panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [shown]);
  if (visits.status !== "ready" || directory.status !== "ready") return <><Heading name="Reception scanner" label="Scanner" /><Pending query={visits.status !== "ready" ? visits : directory} title="Scanner" tiles={false} /></>;
  const inside = visits.data.filter((x) => x.session.status === "open");
  const member = directory.data.find((m) => m.id === shown?.memberId);
  const head = { success: "bg-success-bg text-success", danger: "bg-danger-bg text-danger", warning: "bg-warning-bg text-warning", info: "bg-info-bg text-info", neutral: "bg-bg-subtle text-fg" }[shown?.tone ?? "neutral"];
  return (
    <section className={stack}>
      <Heading name="Reception scanner" label="Scanner" subtitle={plural(inside.length, "person", "people") + " inside now"}>
        <Link className={secondary} href="/admin/attendance">Attendance</Link>
      </Heading>
      <Saved text={message} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Simulator gate={gate} members={directory.data} show={(next) => { notify(""); display(next); }} />
        <div className="min-w-0 space-y-4">
          <Manual key={code} code={code} gate={gate} now={now} members={directory.data} inside={inside} done={(text) => { notify(text); display(undefined); }} />
          <section ref={panel} aria-live="polite" aria-label="Scan result" className="scroll-mt-24 overflow-hidden rounded-[20px] border border-border bg-surface shadow-md">
            <h2 className={cn("flex items-center gap-3 px-6 py-4 text-adm-section", head)}>
              <NavIcon name={shown ? (shown.tone === "success" ? "Confirm" : shown.tone === "danger" || shown.tone === "warning" ? "Alert" : "AdminIconInfo") : "Icon"} />
              {shown?.title ?? "Ready to scan"}
            </h2>
            <div className="space-y-4 p-6">
              {!shown ? (
                <>
                  <p className="text-fg-muted">Ask the member to open their pass in the MuscleHub app. Codes refresh every 20 seconds; a photo or screenshot older than 30 seconds is refused.</p>
                  <Note>Always check the person in front of you before confirming.</Note>
                </>
              ) : (
                <>
                  {member ? <Who member={member} /> : shown.name && <h3 className="text-xl font-semibold">{shown.name}</h3>}
                  {shown.text && <p className="text-fg-muted">{shown.text}</p>}
                  {shown.outcome && <Outcome outcome={shown.outcome} />}
                  {shown.actions}
                  {member && shown.outcome?.canOverride && <p className="text-xs text-fg-muted">To override, find the member in the search above and check them in by hand with a reason.</p>}
                  {!shown.actions && (
                    <div className="flex flex-wrap gap-2.5">
                      {member && (shown.outcome?.result === "membership_expired" || shown.outcome?.result === "no_membership") && <Link className={secondary} href={profile(member, "Membership") + "&do=Renew"}>{shown.outcome.result === "no_membership" ? "Assign membership" : "Renew"}</Link>}
                      {member && <Link className={secondary} href={profile(member, "Overview")}>Open member</Link>}
                      <button className={primary} onClick={() => display(undefined)}>Scan next</button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
      <section aria-label="Recent scans" className="space-y-3">
        <h2 className="text-xs font-medium text-fg-muted uppercase">Recent scans</h2>
        {scans.status !== "ready" ? <Pending query={scans} title="Recent scans" tiles={false} /> : scans.data.length ? (
          <ul className="flex flex-wrap gap-2">
            {scans.data.map((s, i) => (
              <li key={i} className="flex items-center gap-2.5 rounded-full border border-border bg-surface py-1.5 ps-4 pe-2 shadow-xs">
                <span className="text-adm-mono text-fg-muted">{time(s.at)}</span>
                <span className="font-medium">{s.member?.name ?? "Unknown"}</span>
                <Pill tone={scanLabels[s.result][1]}>{scanLabels[s.result][0]}</Pill>
              </li>
            ))}
          </ul>
        ) : <p className="text-fg-muted">No scans yet today.</p>}
      </section>
    </section>
  );
}
