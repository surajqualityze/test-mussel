"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { useDirectory } from "@/features/admin-members/data";
import { coachingAction, useManagement, useSubmission } from "@/features/admin-coaching/data";
import type { Coach, Coaching, TrainerSubmission } from "@/services/contracts/coaching";
import { addDays, daysBetween } from "@/lib/iso-date";
import type { MemberId, UserId } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Bars, Meter } from "../charts";
import { Avatar, Back, Card, danger, Details, Empty, Heading, link, Note, Pending, Person, Pill, plural, profile, Saved, Search, Segmented, small, smallPrimary, stack, Stats, Table, Tabs, time, Workspace, type Desk, type Tone } from "../desk";
import { Actions, displayDate, Field, Overlay, primary, secondary, Select, Toggle } from "../members/controls";
import { money } from "../members/profile/terms";

export default function TrainersPage() {
  return <Workspace>{(desk) => <Suspense><Trainers {...desk} /></Suspense>}</Workspace>;
}

type Task = "Add trainer" | "Edit trainer" | "Approve" | "Suspend" | "Deactivate" | "Reactivate" | "Resend invite" | "Revoke invite" | "Assign member" | "Reassign client" | "Reassign clients";
type Member = { id: MemberId; fullName: string; memberCode: string };
type Data = Coaching & { members: Member[]; today: Desk["today"]; now: string };
type Submission = ReturnType<typeof useSubmission>;

const states: Record<Coach["status"], [string, Tone, string]> = {
  invited: ["Invited", "info", "The trainer hasn’t opened an account yet."],
  setup_incomplete: ["Setting up", "info", "They set a password and are confirming their username. You can approve them once they finish."],
  pending_approval: ["Pending approval", "warning", "Set-up is finished. They can’t see clients or be booked until you approve."],
  active: ["Active", "success", "Signed in to the Trainer Portal with full access."],
  suspended: ["Suspended", "danger", "They can sign in only to see that the account is paused."],
  inactive: ["Inactive", "neutral", "Left the gym. Their history is kept."],
};
const State = ({ coach }: { coach: Coach }) => <Pill tone={states[coach.status][1]} dot>{states[coach.status][0]}</Pill>;
const first = (c: Coach) => c.fullName.split(" ")[0]!;
const clock = (t: string) => time("2026-01-01T" + t.slice(0, 5) + ":00+05:30");
const shift = (c: Coach) => clock(c.shiftStart) + " – " + clock(c.shiftEnd);
const clientsOf = (d: Coaching, id: UserId) => d.links.filter((l) => l.coachId === id && !l.ended);
const paidOf = (d: Coaching, id: UserId) => d.requests.filter((r) => r.coachId === id && r.paid && !r.cancelledAt);
const left = (d: Coaching, purchase: string) => d.credits.filter((c) => c.purchase === purchase).reduce((n, c) => n + c.delta, 0);

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const dates = (from: string, to: string) => (from === to ? displayDate(from) : displayDate(from) + " – " + displayDate(to));
const waitingLeave = (s: TrainerSubmission | null) => (s?.timeOff ?? []).filter((t) => t.status === "waiting");
/** Certificates are the trainer's own entry. Nobody has checked them here. */
const certificates = (s: TrainerSubmission) => (s.profile.certifications.length ? s.profile.certifications.map((c) => c.name + " (" + c.issuer + ")").join(", ") + " · not verified" : "None added");

/** "Valid until 24 Dec, 10:30 am", "Expired", "Revoked". */
function invitation(c: Coach, now: string): [string, Tone] {
  if (!c.invite) return ["Link revoked", "danger"];
  return now >= c.invite.expiresAt ? ["Link expired", "danger"] : ["Link valid until " + displayDate(c.invite.expiresAt).slice(0, -5) + ", " + time(c.invite.expiresAt), "info"];
}

function Trainers({ gate, today, now }: Desk) {
  const { gymId, userId } = gate.session;
  const router = useRouter();
  const params = useSearchParams();
  const query = useManagement(gate);
  const directory = useDirectory(gymId, userId);
  const selected = params.get("trainer");
  const submission = useSubmission(gate, query.status === "ready" ? query.data.coaches.find((c) => c.id === selected)?.id : undefined);
  const [term, search] = useState("");
  const [filter, choose] = useState("All");
  const [task, open] = useState<Task>();
  const [client, pick] = useState<MemberId>();
  const [message, notify] = useState("");
  if (query.status !== "ready" || directory.status !== "ready") return <><Heading name="Trainers" /><Pending query={query.status !== "ready" ? query : directory} title="Trainers" /></>;
  const data: Data = { ...query.data, members: directory.data.filter((m) => m.status === "active"), today, now };
  const { coaches } = data;
  const coach = coaches.find((c) => c.id === selected);
  const start = (next: Task, member?: MemberId) => {
    notify("");
    pick(member);
    open(next);
  };
  const groups: Record<string, Coach["status"][]> = { Active: ["active"], Pending: ["pending_approval"], Invited: ["invited", "setup_incomplete"], Suspended: ["suspended"], Inactive: ["inactive"] };
  const rows = coaches.filter((c) => (filter === "All" || groups[filter]!.includes(c.status)) && (c.fullName + " @" + c.username + " " + c.email).toLowerCase().includes(term.trim().toLowerCase()));
  const stuck = coaches.filter((c) => ["suspended", "inactive"].includes(c.status) && clientsOf(data, c.id).length);
  const waiting = stuck.reduce((n, c) => n + clientsOf(data, c.id).length, 0);
  const active = coaches.filter((c) => c.status === "active");
  const pending = coaches.filter((c) => c.status === "pending_approval");
  const onShift = (id: UserId) => data.shifts?.find((s) => s.coach === id && !s.end);
  const present = active.filter((c) => data.shifts?.some((s) => s.coach === c.id && displayDate(s.start) === displayDate(today))).length;
  return (
    <section className={stack}>
      {coach ? (
        <Profile key={coach.id} coach={coach} data={data} submission={submission} start={start} message={message} names={new Map(directory.data.map((m) => [m.id, m.fullName]))} />
      ) : (
        <>
          <Heading name="Trainers" subtitle="Who trains at MuscleHub, who offers personal training, and how busy each trainer is.">
            <Link className={secondary} href="/admin/pt-packages"><NavIcon name="Icon7" /> PT packages</Link>
            <button className={primary} onClick={() => start("Add trainer")}><NavIcon name="Plus" /> Add trainer</button>
          </Heading>
          <Saved text={message} />
          <Stats
            values={{
              "Active trainers": { value: active.length, icon: "Icon5", note: active.filter((c) => c.offersPt).length + " offer PT", tone: "neutral" },
              "Checked in today": { value: present + " of " + active.length, icon: "Clock", note: active.some((c) => onShift(c.id)) ? active.filter((c) => onShift(c.id)).length + " on shift" : "Nobody on shift", tone: "neutral", href: "/admin/scanner" },
              "Waiting for approval": { value: pending.length, icon: "AdminIconShield", note: pending[0]?.fullName ?? "None", tone: pending.length ? "warning" : "neutral", onClick: () => choose("Pending") },
              "Clients to reassign": { value: waiting, icon: "Alert", note: waiting ? plural(stuck.length, "trainer") : "None", tone: waiting ? "danger" : "neutral" },
            }}
          />
          <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
            <div className="flex flex-wrap items-center gap-2.5">
              <Search label="Search trainers" placeholder="Name or @username" value={term} change={search} />
              <Segmented label="Status" items={["All", ...Object.keys(groups)]} counts={[coaches.length, ...Object.values(groups).map((g) => coaches.filter((c) => g.includes(c.status)).length)]} selected={filter} choose={choose} />
            </div>
            <Table
              key={term + filter}
              label="Trainers"
              rows={rows}
              open={(c) => { notify(""); router.push("/admin/trainers?trainer=" + c.id); }}
              openLabel="View trainer"
              empty={<Empty name="No matching trainers" text="Try another status, or add a trainer." />}
              columns={[
                { name: "Trainer", cell: (c) => <Person name={c.fullName} note={<span className="font-mono">@{c.username}</span>} /> },
                { name: "Status", cell: (c) => <State coach={c} /> },
                { name: "Training", from: "lg", cell: (c) => <Pill tone={c.offersPt ? "info" : "neutral"}>{c.offersPt ? "Offers PT" : "Floor only"}</Pill> },
                { name: "Assigned", from: "lg", end: true, cell: (c) => clientsOf(data, c.id).length + " of " + c.capacity },
                { name: "Active PT", from: "xl", end: true, cell: (c) => paidOf(data, c.id).filter((p) => p.paid!.expires >= today).length },
                { name: "Floor shift", from: "xl", cell: (c) => <span className="text-fg-muted">{shift(c)}</span> },
                { name: "Attendance", from: "md", cell: (c) => { const s = onShift(c.id); return c.status === "invited" ? <span className="text-xs text-fg-muted">{invitation(c, now)[0]}</span> : <Pill tone={s ? "success" : "neutral"} dot={!!s}>{s ? "In · " + time(s.start) : "Not in"}</Pill>; } },
              ]}
            />
            {waiting > 0 && <Note tone="warning">{stuck.map((c) => c.fullName).join(" and ")} still {stuck.length > 1 ? "have" : "has"} {plural(waiting, "client")}. Session history is kept; reassign the clients to keep training going.</Note>}
          </div>
        </>
      )}
      {task && (
        <Editor
          key={task + (client ?? "")}
          gym={gymId}
          task={task}
          coach={task === "Add trainer" ? undefined : coach}
          client={client}
          data={data}
          submission={submission}
          close={(text) => { open(undefined); if (text) notify(text); }}
          reassign={() => { open("Reassign clients"); }}
        />
      )}
    </section>
  );
}

function Profile({ coach, data, submission, names, start, message }: { coach: Coach; data: Data; submission: Submission; names: Map<MemberId, string>; start: (task: Task, member?: MemberId) => void; message: string }) {
  const [tab, set] = useState("Overview");
  const { today, now } = data;
  const written = submission.status === "ready" ? submission.data : null;
  const clients = clientsOf(data, coach.id);
  const paid = paidOf(data, coach.id).sort((a, b) => b.paid!.on.localeCompare(a.paid!.on));
  const live = paid.filter((p) => p.paid!.expires >= today);
  const shifts = (data.shifts ?? []).filter((s) => s.coach === coach.id).sort((a, b) => b.start.localeCompare(a.start));
  const offers = data.offers.filter((o) => o.coaches.includes(coach.id));
  const name = (id: MemberId) => names.get(id) ?? "Former member";
  const month = displayDate(today).slice(-8);
  const monthly = shifts.filter((s) => displayDate(s.start).endsWith(month));
  const hours = monthly.reduce((n, s) => n + (s.end ? Date.parse(s.end) - Date.parse(s.start) : 0), 0) / 3600000;
  const invited = coach.status === "invited";
  const attention: { text: string; note: string; action?: ReactNode }[] = [
    ...(coach.status === "pending_approval" ? [{ text: "Waiting for your approval", note: "Set-up is finished", action: <button className={smallPrimary} onClick={() => start("Approve")}>Review</button> }] : []),
    ...(["suspended", "inactive"].includes(coach.status) && clients.length ? [{ text: plural(clients.length, "client") + " still assigned", note: "Choose a new trainer for each", action: <button className={smallPrimary} onClick={() => start("Reassign clients")}>Reassign</button> }] : []),
    ...waitingLeave(written).map((t) => ({ text: "Time off · " + dates(t.from, t.to), note: t.reason, action: <button className={small} onClick={() => set("Schedule")}>View</button> })),
    ...live.filter((p) => p.paid!.expires <= addDays(today, 14) || left(data, p.id) <= 2).map((p) => ({ text: name(p.memberId) + " · " + p.terms.category + " " + p.terms.sessions, note: plural(left(data, p.id), "session") + " left · ends " + displayDate(p.paid!.expires) })),
  ];
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(today, -7 * (5 - i)));
  const perWeek = weeks.map((end) => ({
    label: displayDate(addDays(end, -6)).slice(0, -5),
    value: data.credits.filter((c) => c.delta < 0 && paid.some((p) => p.id === c.purchase) && daysBetween(c.at.slice(0, 10) as typeof end, end) >= 0 && daysBetween(c.at.slice(0, 10) as typeof end, end) < 7).length,
  }));
  return (
    <>
      <Back href="/admin/trainers">All trainers</Back>
      <header className="flex flex-wrap items-center gap-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6">
        <Avatar name={coach.fullName} photo={written?.profile.photo} large />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2.5"><h1 className="text-adm-display">{coach.fullName}</h1><State coach={coach} />{coach.offersPt && <Pill tone="info">Offers PT</Pill>}</div>
          <p className="mt-1.5 text-fg-muted wrap-anywhere">@{coach.username} · {coach.email} · Floor shift {shift(coach)} (set by you)</p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-md:w-full max-md:*:grow">
          {coach.status === "active" && <button className={secondary} onClick={() => start("Suspend")}>Suspend</button>}
          {invited && coach.invite && <button className={secondary} onClick={() => start("Revoke invite")}>Revoke invite</button>}
          {invited && <button className={secondary} onClick={() => start("Resend invite")}>{coach.invite ? "Resend invite" : "Send new invite"}</button>}
          {coach.status !== "inactive" && <button className={coach.status === "pending_approval" ? secondary : primary} onClick={() => start("Edit trainer")}><NavIcon name="DeskEdit" /> Edit trainer</button>}
          {coach.status === "pending_approval" && <button className={primary} onClick={() => start("Approve")}><NavIcon name="Check" /> Approve</button>}
          {["suspended", "inactive"].includes(coach.status) && <button className={primary} onClick={() => start("Reactivate")}>Reactivate</button>}
        </div>
      </header>
      <Saved text={message} />
      {coach.status !== "active" && <Note tone={coach.status === "pending_approval" ? "warning" : undefined}>{states[coach.status][2]}{invited && " " + invitation(coach, now)[0] + "."}</Note>}
      <Tabs items={["Overview", "Clients", "Schedule", "Packages", "Attendance", "Performance"]} selected={tab} choose={set} />
      {tab === "Overview" && (
        <>
          <Stats
            values={{
              "Assigned clients": { value: clients.length, icon: "Members", note: "Capacity " + coach.capacity, tone: "neutral", onClick: () => set("Clients") },
              "Active PT clients": { value: new Set(live.flatMap((p) => [p.memberId, p.buddyId].filter(Boolean))).size, icon: "Icon6", note: live.filter((p) => p.paid!.expires <= addDays(today, 14)).length + " ending soon", tone: "neutral" },
              "Sessions left": { value: live.reduce((n, p) => n + left(data, p.id), 0), icon: "Icon7", note: "Across active packages", tone: "neutral" },
              "PT collections": { value: money(paid.reduce((n, p) => n + p.paid!.amount, 0)), icon: "Icon8", note: plural(paid.length, "package"), tone: "neutral" },
            }}
          />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
            <Card name="Profile" subtitle="Who can change what">
              <h3 className="flex items-center gap-2 font-medium">Controlled by you <Pill tone="info">Owner only</Pill></h3>
              <Details values={{ "Account status": states[coach.status][0], "Personal training": coach.offersPt ? "Offered · " + plural(offers.length, "package") : "Floor training only", "Client capacity": coach.capacity, "Floor shift": shift(coach), Username: "@" + coach.username, Email: coach.email }} />
              <h3 className="flex items-center gap-2 font-medium">Edited by {first(coach)} <Pill>Trainer</Pill></h3>
              <Written submission={submission} />
              {!["invited", "inactive"].includes(coach.status) && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><span><span className="font-medium">Left the gym?</span><span className="block text-xs text-fg-muted">Access stops; history stays under their name.</span></span><button className={small} onClick={() => start("Deactivate")}>Deactivate</button></div>}
            </Card>
            <Card name="Needs attention" subtitle={plural(attention.length, "item")}>
              {attention.length ? (
                <ul className="divide-y divide-border">
                  {attention.map((a) => <li key={a.text} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><span className="min-w-0 font-medium">{a.text}<span className="block text-xs font-normal text-fg-muted">{a.note}</span></span>{a.action}</li>)}
                </ul>
              ) : <Empty name="Nothing needs you" />}
            </Card>
          </div>
        </>
      )}
      {tab === "Clients" && (
        <div className="space-y-4 rounded-[20px] border border-border bg-surface p-4 shadow-md md:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1 basis-60 space-y-2"><p className="font-medium">{clients.length} of {coach.capacity} places used · {live.length} with an active PT package</p><Meter label="Places used" value={clients.length} max={coach.capacity} /></div>
            {clients.length > 1 && <button className={cn(secondary, "max-md:grow")} onClick={() => start("Reassign clients")}><NavIcon name="DeskRenew" /> Reassign clients</button>}
            {coach.status === "active" && <button className={cn(primary, "max-md:grow")} onClick={() => start("Assign member")}><NavIcon name="Plus" /> Assign member</button>}
          </div>
          <Table
            label="Clients"
            rows={clients.map((l) => ({ ...l, id: l.memberId, pack: live.find((p) => p.memberId === l.memberId || p.buddyId === l.memberId) }))}
            empty={<Empty name="No assigned clients" text={coach.status === "active" ? "Assign a member to start." : "Only active trainers can take clients."} />}
            columns={[
              { name: "Client", cell: (l) => <Person name={name(l.memberId)} note={<span className="md:hidden">{l.pack ? left(data, l.pack.id) + " of " + l.pack.terms.sessions + " left" : "No package"}</span>} /> },
              { name: "Package", from: "md", cell: (l) => (l.pack ? l.pack.terms.category + " · " + l.pack.terms.type + " " + l.pack.terms.sessions : "—") },
              { name: "Sessions used", from: "lg", cell: (l) => (l.pack ? l.pack.terms.sessions - left(data, l.pack.id) + " of " + l.pack.terms.sessions : "—") },
              { name: "Valid until", from: "lg", cell: (l) => (l.pack ? displayDate(l.pack.paid!.expires) : "—") },
              { name: "Since", from: "xl", cell: (l) => <span className="text-fg-muted">{displayDate(l.started)}</span> },
              { name: "Actions", end: true, cell: (l) => <span className="inline-flex gap-2"><Link className={cn(small, "max-md:hidden")} href={profile({ id: l.memberId }, "Overview")}>Profile</Link><button className={small} aria-label={"Reassign " + name(l.memberId)} onClick={() => start("Reassign client", l.memberId)}>Reassign</button></span> },
            ]}
          />
          <Note>Reassigning keeps each package’s price, validity and sessions. Past sessions stay with {first(coach)} in history.</Note>
        </div>
      )}
      {tab === "Schedule" && (
        <div className="grid items-start gap-4 lg:grid-cols-2 xl:gap-5">
          <Card name="Floor shift" subtitle="Set by you" action={coach.status !== "inactive" && <button className={small} onClick={() => start("Edit trainer")}>Change shift</button>}>
            <Details values={{ Starts: clock(coach.shiftStart), Ends: clock(coach.shiftEnd), Days: "Every open day" }} />
          </Card>
          <Card name="Weekly PT hours" subtitle={"Entered by " + first(coach) + " in the Trainer Portal"}>
            {!written ? <Written submission={submission} /> : written.week.some((d) => d.length) ? (
              <Details values={Object.fromEntries(weekdays.map((day, i) => [day, written.week[i]!.length ? written.week[i]!.map((r) => <span key={r.from} className="ml-3 inline-block whitespace-nowrap">{clock(r.from)} – {clock(r.to)}</span>) : "Day off"]))} />
            ) : <Empty name="No PT hours yet" text={first(coach) + " hasn’t entered any."} />}
            <Note>Hours apply as soon as {first(coach)} saves them. Approving changes here isn’t available yet.</Note>
          </Card>
          <Card name="Time off" subtitle={"Asked for by " + first(coach)}>
            {written?.timeOff.length ? (
              <Table label="Time off" rows={written.timeOff} columns={[
                { name: "Dates", cell: (t) => <span className="font-medium">{dates(t.from, t.to)}<span className="block text-xs font-normal text-fg-muted">{t.reason}</span></span> },
                { name: "Status", end: true, cell: (t) => <Pill tone={t.status === "waiting" ? "warning" : t.status === "approved" ? "success" : "neutral"} dot>{t.status === "waiting" ? "Waiting" : t.status === "approved" ? "Approved" : "Withdrawn"}</Pill> },
              ]} />
            ) : <Empty name="No time off" />}
            {waitingLeave(written).length > 0 && <Note>Approving or declining here isn’t available yet. Answer {first(coach)} in person.</Note>}
          </Card>
        </div>
      )}
      {tab === "Packages" && (
        <>
          <Card name={"Packages " + first(coach) + " can deliver"} subtitle="Prices and validity come from the PT catalogue" action={<Link className={small} href="/admin/pt-packages">Open PT catalogue</Link>}>
            <Table label="Packages" rows={offers} empty={<Empty name="No packages yet" text="Choose this trainer on a package in the PT catalogue." />} columns={[
              { name: "Package", cell: (o) => <span className="font-medium">{o.category} · {o.type} {o.sessions}</span> },
              { name: "Validity", from: "md", cell: (o) => plural(o.months, "month") },
              { name: "Price", end: true, cell: (o) => (o.price ? <span className="text-adm-mono">{money(o.price)}</span> : "Not set") },
              { name: "Catalogue", from: "md", cell: (o) => <Pill tone={!o.price ? "warning" : o.active ? "success" : "neutral"} dot>{!o.price ? "Price not set" : o.active ? "On sale" : "Not sold"}</Pill> },
            ]} />
          </Card>
          <Card name="Sold packages" subtitle="Paid at the desk">
            <Table label="Sold packages" rows={paid} empty={<Empty name="No paid packages" />} columns={[
              { name: "Client", cell: (p) => <Person name={name(p.memberId) + (p.buddyId ? " + " + name(p.buddyId) : "")} note={p.terms.category + " · " + p.terms.type + " " + p.terms.sessions} /> },
              { name: "Paid on", from: "md", cell: (p) => displayDate(p.paid!.on) },
              { name: "Expires", from: "md", cell: (p) => displayDate(p.paid!.expires) },
              { name: "Sessions left", end: true, cell: (p) => left(data, p.id) + " of " + p.terms.sessions },
            ]} />
          </Card>
        </>
      )}
      {tab === "Attendance" && (
        <>
          <Stats
            values={{
              ["Shifts in " + month.slice(0, 3)]: { value: monthly.length, icon: "Icon7", note: "From the front-desk scanner", tone: "neutral" },
              "Hours on shift": { value: Math.round(hours) + " h", icon: "Clock", note: "Finished shifts", tone: "neutral" },
              "Auto-closed": { value: monthly.filter((s) => s.auto).length, icon: "DeskEdit", note: "No check-out scan", tone: "neutral" },
              Today: { value: shifts[0] && !shifts[0].end ? "On shift" : "Not in", icon: "Check", note: shifts[0] && !shifts[0].end ? "In " + time(shifts[0].start) : "—", tone: "neutral" },
            }}
          />
          <Card name="Trainer attendance" subtitle="From the scanner at the front desk. Separate from member attendance.">
            <Table label="Shifts" rows={shifts} empty={<Empty name="No shifts recorded" text="A shift starts when the trainer’s pass is scanned at the desk." />} columns={[
              { name: "Date", cell: (s) => <span className="font-medium">{displayDate(s.start)}</span> },
              { name: "Check-in", cell: (s) => time(s.start) },
              { name: "Check-out", cell: (s) => (s.end ? time(s.end) : "—") },
              { name: "Duration", from: "md", cell: (s) => { if (!s.end) return "—"; const m = Math.round((Date.parse(s.end) - Date.parse(s.start)) / 60000); return Math.floor(m / 60) + " h " + (m % 60) + " m"; } },
              { name: "Status", from: "md", cell: (s) => <Pill tone={!s.end ? "success" : s.auto ? "warning" : "neutral"} dot>{!s.end ? "On shift" : s.auto ? "Auto-closed" : "Complete"}</Pill> },
            ]} />
          </Card>
          {!!written?.corrections.length && (
            <Card name="Correction requests" subtitle={"Sent by " + first(coach) + ". Correcting a trainer’s shift here isn’t available yet."}>
              <Table label="Correction requests" rows={written.corrections} columns={[
                { name: "Date", cell: (c) => <span className="font-medium">{displayDate(c.date)}</span> },
                { name: "Problem", cell: (c) => <>{c.kind}{c.note && <span className="block text-xs text-fg-muted">{c.note}</span>}</> },
                { name: "Right time", end: true, cell: (c) => clock(c.time) },
              ]} />
            </Card>
          )}
        </>
      )}
      {tab === "Performance" && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
          <Card name="Completed sessions per week" subtitle="Last 6 weeks · from session credits">
            {perWeek.some((w) => w.value) ? <Bars every caption="Completed sessions per week" points={perWeek} /> : <Empty name="No completed sessions yet" text="Sessions marked in the Trainer Portal aren’t counted here yet." />}
          </Card>
          <div className="space-y-4 xl:space-y-5">
            <Card name="Package sales">
              <Details values={{ "Packages sold": paid.length, "Sessions sold": paid.reduce((n, p) => n + p.terms.sessions, 0), Collected: money(paid.reduce((n, p) => n + p.paid!.amount, 0)), "Clients with a package": live.length + " of " + clients.length }} />
            </Card>
            <Card name="Compensation" subtitle="Not configured"><p className="text-fg-muted">MuscleHub hasn’t set up trainer pay rules. Nothing about pay or commission is calculated or shown, here or in the Trainer Portal.</p></Card>
          </div>
        </div>
      )}
    </>
  );
}

/** The part of the profile only the trainer edits. */
function Written({ submission }: { submission: Submission }) {
  if (submission.status !== "ready") return <Pending query={submission} title="Trainer’s own details" />;
  const s = submission.data;
  if (!s?.profile.bio) return <Empty name="Nothing yet" text="Their own details appear here once they finish set-up." />;
  return (
    <>
      <Details values={{ Specialisations: s.profile.specialisations.join(", "), Languages: s.profile.languages.join(", "), "Coaching experience": s.profile.experience + " (self-reported)", Certifications: certificates(s) }} />
      <p className="text-fg-muted">{s.profile.bio}</p>
    </>
  );
}

const done: Record<Task, string> = {
  "Add trainer": "Invite recorded in the demo outbox. No email was sent. The link works for 24 hours.",
  "Edit trainer": "Trainer details updated.",
  Approve: "Trainer approved. The Trainer Portal is open to them now.",
  Suspend: "Trainer suspended.",
  Deactivate: "Trainer deactivated.",
  Reactivate: "Trainer reactivated.",
  "Resend invite": "New invite recorded. Every earlier link has stopped working.",
  "Revoke invite": "Invite revoked. The link no longer works.",
  "Assign member": "Member assigned.",
  "Reassign client": "Client reassigned.",
  "Reassign clients": "Clients reassigned.",
};

function Editor({ gym, task, coach, client, data, submission, close, reassign }: { gym: Desk["gate"]["session"]["gymId"]; task: Task; coach?: Coach; client?: MemberId; data: Data; submission: Submission; close: (text?: string) => void; reassign: () => void }) {
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [fields, mark] = useState<Record<string, string>>({});
  const [term, search] = useState("");
  const [member, choose] = useState<MemberId>();
  const [target, pick] = useState<string>();
  const [email, write] = useState(coach?.email ?? "");
  const id = coach?.id;
  const clients = id ? clientsOf(data, id) : [];
  const name = (key?: MemberId) => data.members.find((m) => m.id === key)?.fullName ?? "Member";
  const profileForm = task === "Add trainer" || task === "Edit trainer";
  const room = (c: Coach) => clientsOf(data, c.id).length;
  const others = data.coaches.filter((c) => c.id !== id && c.status !== "invited");
  const usable = (c: Coach) => c.status === "active" && room(c) < c.capacity;
  const found = data.members.filter((m) => !clients.some((l) => l.memberId === m.id) && (m.fullName + " " + m.memberCode).toLowerCase().includes(term.trim().toLowerCase()));

  async function submit(form: FormData) {
    const reason = String(form.get("reason") ?? "");
    const { coachInput } = await import("@/services/contracts/coaching");
    const input = coachInput.safeParse({ ...Object.fromEntries(form), offersPt: form.has("offersPt"), capacity: Number(form.get("capacity")) });
    mark({});
    if (profileForm && !input.success) {
      mark(Object.fromEntries(input.error.issues.map((i) => [String(i.path[0] ?? "shiftEnd"), i.message])));
      return report("Check the highlighted fields.");
    }
    if (task === "Assign member" && !member) return report("Choose a member first.");
    if (task === "Reassign client" && !target) return report("Choose a new trainer.");
    const moves = clients.map((l) => [l.memberId, String(form.get(l.memberId) ?? "")] as const).filter(([, to]) => to);
    if (task === "Reassign clients" && !moves.length) return report("Choose a trainer for at least one client.");
    wait(true);
    const res = await coachingAction(async (api) => {
      if (profileForm) await api.trainer(gym, input.data!, id);
      else if (!id) return;
      else if (task === "Assign member") await api.assign(gym, member!, id);
      else if (task === "Reassign client") await api.assign(gym, client!, target === "none" ? null : (target as UserId), id);
      else if (task === "Reassign clients") for (const [who, to] of moves) await api.assign(gym, who, to === "none" ? null : (to as UserId), id);
      else if (task === "Resend invite") await api.resendInvite(gym, id);
      else if (task === "Revoke invite") await api.revokeInvite(gym, id, reason);
      else await api.status(gym, id, task === "Suspend" ? "suspended" : task === "Deactivate" ? "inactive" : "active", reason);
    });
    wait(false);
    if (!res.ok) {
      mark(res.fieldErrors ?? {});
      return report(Object.values(res.fieldErrors ?? {}).join(" ") || res.message);
    }
    close(task === "Edit trainer" && email !== coach?.email ? "Email corrected. A new invite was recorded and the old link stopped working." : done[task]);
  }

  const who = coach?.fullName ?? "";
  const heading: Partial<Record<Task, [string, string]>> = {
    "Add trainer": ["Add trainer", "They get a link to set their own password"],
    "Edit trainer": ["Edit " + who, coach && first(coach) + " edits their own bio, photo and languages"] as [string, string],
    Approve: ["Approve " + who + "?", "@" + coach?.username + " · set-up finished"],
    Suspend: ["Suspend " + who + "?", "For a short pause, like an investigation"],
    Deactivate: ["Deactivate " + who + "?", "For trainers who have left. You can reactivate later."],
    Reactivate: ["Reactivate " + who + "?", states[coach?.status ?? "inactive"][0]],
    "Resend invite": [coach?.invite ? "Resend the invite?" : "Send a new invite?", coach?.email ?? ""],
    "Revoke invite": ["Revoke the invite?", who],
    "Assign member": ["Assign a member to " + (coach ? first(coach) : "a trainer"), "Assigning doesn’t sell a package"],
    "Reassign client": ["Reassign " + name(client), "Now with " + who],
    "Reassign clients": ["Clients to reassign", plural(clients.length, "client") + " with " + who],
  };
  const button: Record<Task, string> = {
    "Add trainer": "Send invite", "Edit trainer": "Save changes", Approve: "Approve", Suspend: "Suspend", Deactivate: "Deactivate trainer", Reactivate: "Reactivate",
    "Resend invite": "Send new link", "Revoke invite": "Revoke invite", "Assign member": "Assign to " + (coach ? first(coach) : "trainer"), "Reassign client": "Reassign", "Reassign clients": "Reassign clients",
  };
  const choice = "flex w-full items-center justify-between gap-3 rounded-[14px] border border-border p-3 text-start focus-visible:outline-2 focus-visible:outline-ring enabled:hover:bg-bg-subtle disabled:opacity-60 aria-pressed:border-accent aria-pressed:bg-(--admin-selected)";
  const why = (c: Coach) => (c.status !== "active" ? <Pill tone={states[c.status][1]}>{states[c.status][0]}</Pill> : <span className="text-xs text-fg-muted">{room(c)} of {c.capacity}{c.offersPt ? " · offers PT" : " · floor only"}</span>);
  const live = id ? paidOf(data, id).filter((p) => p.paid!.expires >= data.today) : [];
  const locked = !!coach && coach.status !== "invited";
  return (
    <Overlay title={heading[task]![0]} subtitle={heading[task]![1]} drawer={profileForm || task === "Reassign clients"} close={busy ? undefined : () => close()}>
      <form className="flex-1 space-y-4 p-6" noValidate={profileForm} onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
        {profileForm && (
          <>
            <Field title="Full name" name="fullName" required defaultValue={coach?.fullName} error={fields.fullName} autoComplete="off" />
            <Field title="Email" name="email" type="email" required readOnly={locked} value={email} onChange={(e) => write(e.target.value)} error={fields.email} autoComplete="off"
              hint={locked ? "Locked: this is now their sign-in. It can only change through a verified email change." : coach ? "Correcting it stops the old link and sends a new one" : "The invite link is sent here"} />
            <Field title="Username" name="username" required readOnly={coach?.status === "setup_incomplete"} defaultValue={coach?.username} error={fields.username} autoComplete="off"
              hint={coach?.status === "setup_incomplete" ? "The trainer is choosing it now" : locked ? "Members find trainers by this" : "Your suggestion. The trainer can confirm it or change it once"} />
            <Toggle title="Can offer personal training" hint="Off means floor training only" name="offersPt" defaultChecked={coach?.offersPt} />
            <Field title="Client capacity" name="capacity" type="number" required defaultValue={coach?.capacity ?? 18} min={1} max={200} error={fields.capacity} hint={coach ? room(coach) + " assigned now" : "Most clients this trainer can hold"} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field title="Shift starts" name="shiftStart" type="time" step={900} required defaultValue={coach?.shiftStart ?? "07:00"} error={fields.shiftStart} />
              <Field title="Shift ends" name="shiftEnd" type="time" step={900} required defaultValue={coach?.shiftEnd ?? "15:00"} error={fields.shiftEnd} />
            </div>
            {!coach && <Note>The link works once, for 24 hours. The trainer sets a password and confirms the username, then waits for your approval. Members can’t see or book them until then.</Note>}
          </>
        )}
        {task === "Resend invite" && <p>{who} gets a new link for 24 hours. Every earlier link stops working at once.</p>}
        {task === "Revoke invite" && <p>The current link stops working. {who} stays on the list as invited, and you can send a new link later.</p>}
        {task === "Approve" && (
          <>
            <Details values={{ Email: coach!.email, "Personal training": coach!.offersPt ? "Allowed" : "Floor only", "Client capacity": coach!.capacity, "Floor shift": shift(coach!) }} />
            <h3 className="font-medium">Written by {first(coach!)}</h3>
            <Written submission={submission} />
            <Note>Approving opens the full Trainer Portal and lets you assign clients. Check their ID and certificates in person first; nothing is verified automatically.</Note>
          </>
        )}
        {(task === "Suspend" || task === "Deactivate") && (
          <>
            <p>{task === "Suspend" ? first(coach!) + " can’t open clients or packages or scan in, and members can’t be assigned to them. Everything they recorded stays in history." : first(coach!) + " loses access to the portal. Sessions and attendance stay in history under their name; nothing is deleted."}</p>
            <Details values={{ [task === "Suspend" ? "Assigned clients" : "Clients to reassign"]: clients.length + (task === "Suspend" ? " · keep their packages" : ""), "Active PT packages": live.length + " · price and validity unchanged" }} />
            {task === "Deactivate" && clients.length > 0 && <Note tone="warning">Reassign the clients first. <button type="button" className={link} onClick={reassign}>Reassign clients</button></Note>}
          </>
        )}
        {task === "Reactivate" && <p>{first(coach!)} gets the full Trainer Portal back and can be given clients again.</p>}
        {["Approve", "Suspend", "Deactivate", "Reactivate", "Revoke invite"].includes(task) && <Field title="Reason" name="reason" required minLength={5} maxLength={300} defaultValue={task === "Approve" ? "Checked in person" : ""} hint="Only you see this, in Audit history" />}
        {task === "Assign member" && (
          <>
            <Search label="Search members" placeholder="Name or member ID" value={term} change={(v) => { search(v); choose(undefined); }} />
            <ul className="space-y-2">
              {found.slice(0, 5).map((m) => (
                <li key={m.id}><button type="button" className={choice} aria-pressed={member === m.id} onClick={() => choose(m.id)}><Person name={m.fullName} note={<span className="font-mono">{m.memberCode}</span>} /></button></li>
              ))}
            </ul>
            <p className="text-xs text-fg-muted">{found.length > 5 ? "Showing 5 of " + found.length + ". Search to narrow the list." : found.length ? "" : "No members match."}</p>
            <Note>{first(coach!)} has {room(coach!)} of {coach!.capacity} places used. A package starts once reception records its payment.</Note>
          </>
        )}
        {task === "Reassign client" && (
          <>
            <div role="group" aria-label="New trainer" className="space-y-2">
              {others.map((c) => <button key={c.id} type="button" disabled={!usable(c)} className={choice} aria-pressed={target === c.id} onClick={() => pick(c.id)}><Person name={c.fullName} note={<span className="font-mono">@{c.username}</span>} />{why(c)}</button>)}
              <button type="button" className={choice} aria-pressed={target === "none"} onClick={() => pick("none")}><span className="font-medium">End assignment<span className="block text-xs font-normal text-fg-muted">No trainer for now; their package keeps running</span></span></button>
            </div>
            <Details values={{ Package: "Price and validity unchanged", History: "Stays with " + first(coach!) }} />
          </>
        )}
        {task === "Reassign clients" && (
          <>
            <Note>Leave a client on “Choose later” to keep them here. Packages keep their price, validity and sessions.</Note>
            {clients.map((l) => (
              <Select key={l.memberId} title={name(l.memberId)} name={l.memberId}>
                <option value="">Choose later</option>
                {others.filter(usable).map((c) => <option key={c.id} value={c.id}>{c.fullName} · {room(c)} of {c.capacity}</option>)}
                <option value="none">End assignment</option>
              </Select>
            ))}
          </>
        )}
        <Actions error={error} busy={busy} cancel={() => close()}>
          <button disabled={busy} className={["Suspend", "Deactivate", "Revoke invite"].includes(task) ? danger : primary}>{busy ? "Saving…" : button[task]}</button>
        </Actions>
      </form>
    </Overlay>
  );
}
