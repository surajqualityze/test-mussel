"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useLead, useLeads, useLeadTeam } from "@/features/admin-desk/data";
import { deskAction, useDirectory, usePlans } from "@/features/admin-members/data";
import { addDays, daysBetween } from "@/lib/iso-date";
import type { Lead, LeadDetail } from "@/types/domain/leads";
import type { LeadId } from "@/types/primitives";
import { leadSources, leadStatuses, leadTypes, preferredTimes, type LeadStatus } from "@/types/enums";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Avatar, Back, Card, chip, danger, Details, Empty, Heading, Pending, Person, Pill, plural, Saved, Search, Segmented, small, stack, Stats, Table, time, Workspace, type Desk, type Tone } from "../desk";
import { Actions, Area, displayDate, Field, Overlay, primary, secondary, Select } from "../members/controls";

const pill: Record<LeadStatus, [string, Tone]> = {
  new: ["New", "info"],
  contacted: ["Contacted", "neutral"],
  trial_scheduled: ["Trial scheduled", "info"],
  trial_done: ["Trial done", "warning"],
  converted: ["Converted", "success"],
  lost: ["Lost", "danger"],
};
const Status = ({ status }: { status: LeadStatus }) => <Pill tone={pill[status][1]} dot>{pill[status][0]}</Pill>;
const words = (s: string) => s === "whatsapp" ? "WhatsApp" : (s[0]!.toUpperCase() + s.slice(1)).replaceAll("_", " ");
const open = (l: Lead) => l.status !== "lost" && l.status !== "converted";
const reasons = ["Price", "Timing", "Location", "Joined another gym", "No response", "Other"];
const contacts = ["Call", "Visit", "Message", "Other"];
const outcomes = ["Interested", "Asked for a call back", "Trial booked", "No answer", "Not interested"];

export default function Leads() {
  return <Workspace>{(desk) => <Suspense><Pipeline {...desk} /></Suspense>}</Workspace>;
}

/** "Today", "2 days overdue", "Thu 10 Dec". */
function due(l: Lead, today: string): [string, Tone] | null {
  if (!l.followUpOn || !open(l)) return null;
  const days = daysBetween(today as Lead["followUpOn"] & string, l.followUpOn);
  return days < 0 ? [plural(-days, "day") + " overdue", "danger"] : days === 0 ? ["Today", "info"] : [displayDate(l.followUpOn).slice(0, -5), "neutral"];
}

function Pipeline(desk: Desk) {
  const params = useSearchParams();
  const router = useRouter();
  const query = useLeads(desk.gate);
  const team = useLeadTeam(desk.gate);
  const [adding, add] = useState(false);
  const id = params.get("lead") as LeadId | null;
  if (query.status !== "ready" || team.status !== "ready") return <><Heading name="Leads" /><Pending query={query.status !== "ready" ? query : team} title="Leads" /></>;
  if (id) return <Detail key={id} {...desk} id={id} team={team.data} start={params.get("do") === "log" ? "log" : undefined} />;
  const leads = query.data;
  const props = { ...desk, leads, team: team.data, add: () => add(true) };
  return (
    <section className={stack}>
      {params.get("view") === "due" ? <FollowUps {...props} /> : <List {...props} />}
      {adding && <Create {...desk} leads={leads} close={() => add(false)} saved={(next) => { add(false); router.push("/admin/leads?lead=" + next); }} />}
    </section>
  );
}

type Team = { id: string; name: string; active: boolean }[];
type ListProps = Desk & { leads: Lead[]; team: Team; add: () => void };
const nameOf = (team: Team, id: string | null) => team.find((t) => t.id === id)?.name;

function List({ leads, today, team, add }: ListProps) {
  const router = useRouter();
  const [status, set] = useState("Open");
  const [source, from] = useState("");
  const [owner, assign] = useState("");
  const [when, plan] = useState("");
  const [term, search] = useState("");
  const active = leads.filter(open);
  const waiting = active.filter((l) => l.followUpOn && l.followUpOn <= today);
  const late = waiting.filter((l) => l.followUpOn! < today).length;
  const week = addDays(today, -6);
  const recent = leads.filter((l) => l.createdAt.slice(0, 10) >= addDays(today, -29));
  const won = recent.filter((l) => l.status === "converted").length;
  const fresh = active.filter((l) => l.createdAt.slice(0, 10) >= week).length;
  const stage = leadStatuses.find((s) => pill[s][0] === status);
  const text = term.trim().toLowerCase();
  const rows = leads.filter(
    (l) =>
      (status === "All" || (status === "Open" ? open(l) : l.status === stage)) &&
      (!source || l.source === source) &&
      (!owner || (owner === "none" ? !l.assignedTo : l.assignedTo === owner)) &&
      (!when || (when === "none" ? !l.followUpOn : open(l) && !!l.followUpOn && (when === "due" ? l.followUpOn <= today : l.followUpOn > today))) &&
      [l.fullName, l.phone, l.email].some((v) => v?.toLowerCase().includes(text)),
  );
  return (
    <>
      <Heading name="Leads" subtitle="Enquiries from walk-ins, the website and referrals. Converting one opens the member form.">
        <Link className={secondary} href="/admin/leads?view=due"><NavIcon name="Clock" /> Follow-ups</Link>
        <button className={primary} onClick={add}><NavIcon name="Plus" /> Add lead</button>
      </Heading>
      <Stats
        values={{
          "Open leads": { value: active.length, icon: "Icon3", note: "+" + fresh + " this week", tone: fresh ? "success" : "neutral" },
          "Follow-ups due": { value: waiting.length, icon: "Clock", note: late ? late + " overdue" : "None overdue", tone: late ? "danger" : "neutral", href: "/admin/leads?view=due" },
          "Trials scheduled": { value: active.filter((l) => l.status === "trial_scheduled").length, icon: "Icon7", note: "Waiting to visit", tone: "neutral", onClick: () => set("Trial scheduled") },
          "Conversion · 30 days": { value: recent.length ? Math.round((won / recent.length) * 100) + "%" : "—", icon: "Check", note: won + " of " + recent.length + " joined", tone: "neutral" },
        }}
      />
      <div role="group" aria-label="Pipeline" className="grid grid-cols-2 gap-2 rounded-[20px] border border-border bg-surface p-4 shadow-md sm:grid-cols-3 xl:grid-cols-6">
        {leadStatuses.map((s) => (
          <button key={s} type="button" aria-pressed={status === pill[s][0]} onClick={() => set(status === pill[s][0] ? "Open" : pill[s][0])} className="space-y-1 rounded-[12px] border border-border px-3.5 py-2.5 text-start hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-accent aria-pressed:bg-(--admin-selected)">
            <Status status={s} />
            <span className="block text-[22px] leading-tight font-semibold tabular-nums">{leads.filter((l) => l.status === s).length}</span>
          </button>
        ))}
      </div>
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search label="Search leads" placeholder="Name, phone or email" value={term} change={search} />
          <Segmented label="Status" items={["Open", "Converted", "Lost", "All"]} selected={status} choose={set} />
          <select aria-label="Source" className={cn(chip, source && "border-accent-text bg-(--admin-selected)")} value={source} onChange={(e) => from(e.target.value)}>
            <option value="">Source</option>
            {leadSources.map((s) => <option key={s} value={s}>{words(s)}</option>)}
          </select>
          <select aria-label="Owner" className={cn(chip, owner && "border-accent-text bg-(--admin-selected)")} value={owner} onChange={(e) => assign(e.target.value)}>
            <option value="">Owner</option>
            <option value="none">Unassigned</option>
            {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select aria-label="Next follow-up" className={cn(chip, when && "border-accent-text bg-(--admin-selected)")} value={when} onChange={(e) => plan(e.target.value)}>
            <option value="">Next follow-up</option>
            <option value="due">Due now</option>
            <option value="later">Later</option>
            <option value="none">Not planned</option>
          </select>
        </div>
        <Table
          key={[status, source, owner, when, term].join()}
          label="Leads"
          rows={rows}
          open={(l) => router.push("/admin/leads?lead=" + l.id)}
          openLabel={(l) => "Open " + l.fullName}
          empty={<Empty name="No leads match these filters" text="Try another status, or add the next person who asks about joining."><button className={secondary} onClick={add}>Add lead</button></Empty>}
          columns={[
            { name: "Lead", cell: (l) => <Person name={l.fullName} note={<span className="font-mono">{l.phone}</span>} /> },
            { name: "Source", from: "lg", cell: (l) => words(l.source) },
            { name: "Status", cell: (l) => <Status status={l.status} /> },
            { name: "Next follow-up", from: "md", cell: (l) => { const next = due(l, today); return next ? <span className={next[1] === "danger" ? "text-danger" : ""}>{next[0]}</span> : "—"; } },
            { name: "Owner", from: "xl", cell: (l) => <span className="text-fg-muted">{nameOf(team, l.assignedTo) ?? "—"}</span> },
            { name: "Added", from: "xl", cell: (l) => <span className="text-fg-muted">{displayDate(l.createdAt).slice(0, -5)}</span> },
            { name: "Call", from: "md", end: true, cell: (l) => <a href={"tel:" + l.phone} onClick={(e) => e.stopPropagation()} className={small} aria-label={"Call " + l.fullName}>Call</a> },
          ]}
        />
      </div>
    </>
  );
}

function FollowUps({ leads, today, team, add }: ListProps) {
  const [tab, set] = useState("Today");
  const planned = leads.filter((l) => open(l) && l.followUpOn).sort((a, b) => a.followUpOn!.localeCompare(b.followUpOn!));
  const late = planned.filter((l) => l.followUpOn! < today);
  const now = planned.filter((l) => l.followUpOn === today);
  const later = planned.filter((l) => l.followUpOn! > today && l.followUpOn! <= addDays(today, 6));
  const groups: [string, string, Lead[]][] = [
    ["Overdue", "Past their planned date", late],
    ...(tab === "Overdue" ? [] : [["Today", "Planned for today", now] as [string, string, Lead[]]]),
    ...(tab === "This week" ? [["Later this week", "In the next six days", later] as [string, string, Lead[]]] : []),
  ];
  const shown = groups.filter(([, , list]) => list.length);
  return (
    <>
      <Back href="/admin/leads">Leads</Back>
      <Heading name="Follow-ups" subtitle="Calls and visits planned for today. Staff call from their own phone; MuscleHub only keeps the notes.">
        <button className={primary} onClick={add}><NavIcon name="Plus" /> Add lead</button>
      </Heading>
      <Segmented label="When" items={["Overdue", "Today", "This week"]} counts={[late.length, now.length, late.length + now.length + later.length]} selected={tab} choose={set} />
      {!shown.length && <Card name="Nothing planned"><Empty name="No follow-ups due" text="Set a follow-up date on a lead and it appears here on the day." /></Card>}
      {shown.map(([name, note, list]) => (
        <Card key={name} name={name} subtitle={note}>
          <ul className="divide-y divide-border overflow-hidden rounded-[18px] border border-border">
            {list.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <Link href={"/admin/leads?lead=" + l.id} className="min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-ring">
                  <Person name={l.fullName} note={[pill[l.status][0], words(l.source), l.message, nameOf(team, l.assignedTo)].filter(Boolean).join(" · ")} />
                </Link>
                <span className="flex items-center gap-2">
                  <Pill tone={due(l, today)![1]} dot>{due(l, today)![0]}</Pill>
                  <Link className={small} href={"/admin/leads?lead=" + l.id + "&do=log"} aria-label={"Log follow-up for " + l.fullName}>Log</Link>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}

function Create({ gate, today, leads, close, saved }: Desk & { leads: Lead[]; close: () => void; saved: (id: LeadId) => void }) {
  const { gymId, userId } = gate.session;
  const plans = usePlans(gymId);
  const directory = useDirectory(gymId, userId);
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const [phone, dial] = useState("");
  const digits = phone.replace(/\D/g, "").slice(-10);
  const known = digits.length === 10 ? leads.find((l) => open(l) && l.phone.endsWith(digits)) : undefined;
  const member = digits.length === 10 && directory.status === "ready" ? directory.data.find((m) => m.phone?.endsWith(digits)) : undefined;
  async function create(form: FormData) {
    const { createLeadSchema, updateLeadSchema } = await import("@/services/contracts/leads");
    const parsed = createLeadSchema.safeParse({ ...Object.fromEntries(form), preferredTime: form.get("preferredTime") || null, interestedPlanId: form.get("plan") || null });
    if (!parsed.success) return report(parsed.error.issues[0]!.message);
    const followUpOn = String(form.get("followUpOn") ?? "");
    wait(true);
    const res = await deskAction(async (api) => {
      const lead = await api.leads.create(gymId, parsed.data);
      if (followUpOn) await api.leads.update(gymId, updateLeadSchema.parse({ leadId: lead.id, patch: { followUpOn } }));
      return lead;
    });
    wait(false);
    if (res.ok) saved(res.data.id);
    else report(res.message);
  }
  return (
    <Overlay title="Add lead" subtitle="Enquiry details" drawer close={busy ? undefined : close}>
      <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void create(new FormData(e.currentTarget)); }}>
        <Field title="Full name" name="fullName" required minLength={2} maxLength={80} autoComplete="off" />
        <Field title="Phone" name="phone" type="tel" required value={phone} onChange={(e) => dial(e.target.value)} autoComplete="off" hint="We check for existing members and leads" />
        {(known || member) && (
          <p role="status" className="rounded-[12px] bg-warning-bg p-3 text-warning">
            {member ? "This phone belongs to member " + member.fullName + ". " : "There is already an open lead with this phone: " + known!.fullName + ". "}
            <Link className="font-medium underline" href={member ? "/admin/members/profile?member=" + member.id : "/admin/leads?lead=" + known!.id} onClick={close}>Open</Link>
          </p>
        )}
        <Field title="Email" name="email" type="email" autoComplete="off" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select title="Source" name="source" defaultValue="walk_in">{leadSources.filter((s) => s !== "website").map((s) => <option key={s} value={s}>{words(s)}</option>)}</Select>
          <Select title="Type" name="type">{leadTypes.map((s) => <option key={s} value={s}>{words(s)}</option>)}</Select>
          {plans.status === "ready" ? (
            <Select title="Interested in" name="plan"><option value="">No preference</option>{plans.data.filter((p) => p.isActive).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          ) : (
            <Pending query={plans} title="Plans" tiles={false} />
          )}
          <Select title="Preferred time" name="preferredTime"><option value="">Any</option>{preferredTimes.map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        <Field title="Next follow-up" name="followUpOn" type="date" min={today} />
        <Area title="Note" name="message" maxLength={1000} />
        <Actions error={error} busy={busy} cancel={close}><button className={primary} disabled={busy}>{busy ? "Saving…" : "Save lead"}</button></Actions>
      </form>
    </Overlay>
  );
}

type Dialog = "log" | "lost" | "edit";

function Detail({ gate, today, id, team, start }: Desk & { id: LeadId; team: Team; start?: Dialog }) {
  const gym = gate.session.gymId;
  const query = useLead(gate, id);
  const plans = usePlans(gym);
  const [dialog, show] = useState<Dialog | undefined>(start);
  const [message, notify] = useState("");
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  if (query.status !== "ready") return <section className={stack}><Back href="/admin/leads">All leads</Back><Pending query={query} title="This lead" /></section>;
  const l = query.data;
  const stages = leadStatuses.filter((s) => s !== "lost");
  const reached = stages.findIndex((s) => s === l.status);
  async function move(status: LeadStatus) {
    wait(true);
    const { updateLeadSchema } = await import("@/services/contracts/leads");
    const res = await deskAction((api) => api.leads.update(gym, updateLeadSchema.parse({ leadId: id, patch: { status } })));
    wait(false);
    report(res.ok ? "" : res.message);
    if (res.ok) notify("Moved to " + pill[status][0] + ".");
  }
  const plan = plans.status === "ready" ? plans.data.find((p) => p.id === l.interestedPlanId)?.name : undefined;
  const convert = "/admin/members/add?lead=" + id;
  const activities = [...l.activities].reverse();
  return (
    <section className={stack}>
      <Back href="/admin/leads">All leads</Back>
      <header className="flex flex-wrap items-center gap-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6">
        <Avatar name={l.fullName} large />
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-3"><h1 className="text-adm-display">{l.fullName}</h1><Status status={l.status} /></div>
          <p className="mt-1.5 text-fg-muted">
            <a className="hover:underline" href={"tel:" + l.phone}>{l.phone}</a>
            {["", l.email, words(l.source) + " on " + displayDate(l.createdAt).slice(0, -5), l.assignedTo && "owner " + nameOf(team, l.assignedTo)].filter((v) => v !== null).join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 max-md:w-full max-md:*:grow">
          {l.convertedMemberId ? (
            <Link className={primary} href={"/admin/members/profile?member=" + l.convertedMemberId}>Open member</Link>
          ) : (
            <>
              {open(l) && <button className={secondary} onClick={() => show("lost")}>Mark lost</button>}
              <button className={secondary} onClick={() => show("log")}><NavIcon name="DeskEdit" /> Log follow-up</button>
              <Link className={primary} href={convert}><NavIcon name="Members" /> Convert to member</Link>
            </>
          )}
        </div>
      </header>
      <Saved text={message} />
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>}
      {l.status === "lost" && <p className="rounded-[12px] bg-danger-bg p-4 text-danger">Lost: {l.lostReason}. Choose a stage below to reopen this lead.</p>}
      <Card name="Status" subtitle={l.status === "converted" ? "This lead is now a member" : "Click a stage to move the lead"}>
        <div role="group" aria-label="Stage" className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {stages.map((s, i) => {
            const look = cn("flex min-h-11 items-center gap-2 rounded-[10px] border border-border px-4 text-start font-medium", i === reached ? "border-accent bg-(--admin-selected) text-accent-text" : i > reached && "bg-bg-subtle text-fg-muted");
            const body = <>{i < reached && <NavIcon name="Check" />}{pill[s][0]}</>;
            if (s === "converted") return l.status === s ? <span key={s} aria-current="step" className={look}>{body}</span> : <Link key={s} href={convert} className={look}>{body}</Link>;
            return <button key={s} type="button" aria-pressed={i === reached} disabled={busy || l.status === "converted" || i === reached} onClick={() => move(s)} className={cn(look, "hover:not-disabled:border-accent-text focus-visible:outline-2 focus-visible:outline-ring")}>{body}</button>;
          })}
        </div>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-5">
        <Card name="Activity" subtitle="Newest first">
          <ol className="divide-y divide-border">
            {activities.map((a) => (
              <li key={a.id} className="flex gap-3.5 py-4 first:pt-0 last:pb-0">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-bg-subtle text-accent-text"><NavIcon name={a.kind === "status_change" ? "DeskRenew" : a.kind === "call" ? "Bell" : "DeskEdit"} /></span>
                <div className="min-w-0">
                  <p className="font-medium">{a.actorUserId ? (nameOf(team, a.actorUserId) ?? "Former staff") : "System"} <span className="text-xs font-normal text-fg-muted">{displayDate(a.createdAt)}, {time(a.createdAt)}</span></p>
                  <p className="mt-1 whitespace-pre-line">{a.toStatus ? "Moved to " + pill[a.toStatus][0] + (a.body ? ": " + a.body : "") : (a.kind === "call" ? "Call · " : "") + (a.body ?? "")}</p>
                </div>
              </li>
            ))}
            <li className="flex gap-3.5 pt-4 first:pt-0">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-bg-subtle text-accent-text"><NavIcon name="Icon3" /></span>
              <div className="min-w-0"><p className="font-medium">Enquiry received <span className="text-xs font-normal text-fg-muted">{displayDate(l.createdAt)}, {time(l.createdAt)}</span></p><p className="mt-1">{l.message ?? "No message."}</p></div>
            </li>
          </ol>
        </Card>
        <Card name="Details">
          <Details values={{ Source: words(l.source), Type: words(l.type), "Interested in": plan ?? "No preference", "Preferred time": l.preferredTime ?? "Any", "Next follow-up": l.followUpOn ? displayDate(l.followUpOn) : "Not planned", Owner: nameOf(team, l.assignedTo) ?? "Unassigned", "Consent to contact": l.consentAt ? "Yes · " + displayDate(l.consentAt) : "Asked at the desk" }} />
          {!l.convertedMemberId && <button className={small} onClick={() => show("edit")}><NavIcon name="DeskEdit" /> Edit lead</button>}
        </Card>
      </div>
      {dialog && <Change key={dialog} kind={dialog} gym={gym} lead={l} team={team} today={today} close={(text) => { show(undefined); if (text) notify(text); }} />}
    </section>
  );
}

function Change({ kind, gym, lead, team, today, close }: { kind: Dialog; gym: Desk["gate"]["session"]["gymId"]; lead: LeadDetail; team: Team; today: string; close: (text?: string) => void }) {
  const [contact, choose] = useState("Call");
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  async function save(form: FormData) {
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const patch =
      kind === "lost" ? { status: "lost", lostReason: [get("reason"), get("note")].filter(Boolean).join(": ") }
      : kind === "edit" ? { followUpOn: get("followUpOn") || null, assignedTo: get("assignedTo") || null }
      : { status: get("status"), followUpOn: get("followUpOn") || null };
    const { updateLeadSchema } = await import("@/services/contracts/leads");
    const parsed = updateLeadSchema.safeParse({ leadId: lead.id, patch });
    if (!parsed.success) return report(parsed.error.issues[0]!.message);
    wait(true);
    const res = await deskAction(async (api) => {
      if (kind === "log") {
        const body = [contact === "Call" ? "" : contact, get("outcome"), get("note")].filter(Boolean).join(" · ");
        await api.leads.addActivity(gym, { leadId: lead.id, kind: contact === "Call" ? "call" : "note", body });
      }
      return api.leads.update(gym, parsed.data);
    });
    wait(false);
    if (!res.ok) return report(Object.values(res.fieldErrors ?? {}).join(" ") || res.message);
    close(kind === "lost" ? "Marked as lost." : kind === "edit" ? "Lead updated." : "Follow-up logged.");
  }
  const title = kind === "lost" ? "Mark " + lead.fullName + " as lost?" : kind === "edit" ? "Edit lead" : "Log follow-up";
  return (
    <Overlay title={title} subtitle={kind === "lost" ? "The lead leaves the open list" : lead.fullName} close={busy ? undefined : () => close()}>
      <form className="space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
        {kind === "lost" && (
          <>
            <Select title="Reason" name="reason" required><option value="">Choose a reason</option>{reasons.map((r) => <option key={r}>{r}</option>)}</Select>
            <Area title="Note" name="note" maxLength={250} />
          </>
        )}
        {kind === "log" && (
          <>
            <Segmented label="Contact" items={contacts} selected={contact} choose={choose} />
            <Select title="Outcome" name="outcome">{outcomes.map((o) => <option key={o}>{o}</option>)}</Select>
            <Area title="Note" name="note" maxLength={900} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select title="Move to" name="status" defaultValue={lead.status === "lost" ? "contacted" : lead.status}>{leadStatuses.filter((s) => s !== "converted" && s !== "lost").map((s) => <option key={s} value={s}>{pill[s][0]}</option>)}</Select>
              <Field title="Next follow-up" name="followUpOn" type="date" min={today} defaultValue={lead.followUpOn && lead.followUpOn > today ? lead.followUpOn : ""} />
            </div>
          </>
        )}
        {kind === "edit" && (
          <>
            <Field title="Next follow-up" name="followUpOn" type="date" defaultValue={lead.followUpOn ?? ""} />
            <Select title="Owner" name="assignedTo" defaultValue={lead.assignedTo ?? ""}><option value="">Unassigned</option>{team.filter((t) => t.active || t.id === lead.assignedTo).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          </>
        )}
        <Actions error={error} busy={busy} cancel={() => close()}>
          <button className={kind === "lost" ? danger : primary} disabled={busy}>{busy ? "Saving…" : kind === "lost" ? "Mark lost" : "Save"}</button>
        </Actions>
      </form>
    </Overlay>
  );
}
