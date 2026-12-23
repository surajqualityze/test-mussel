"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAudit } from "@/features/admin-activity/data";
import { useStaff, staffAction } from "@/features/admin-staff/data";
import { can } from "@/lib/permissions/matrix";
import type { PermissionKey } from "@/lib/permissions/keys";
import { deskInviteSchema, type DeskStaff } from "@/services/contracts/staff";
import { NavIcon } from "../../_components/AdminNavList";
import { Avatar, Back, Card, danger, Empty, Heading, link, Note, Pending, Person, Pill, Saved, Search, Segmented, small, stack, Stats, Table, time, Workspace, type Desk, type Tone } from "../desk";
import { Actions, displayDate, Field, Overlay, primary, secondary } from "../members/controls";

export default function StaffPage() {
  return <Workspace>{(desk) => <Suspense><Staff {...desk} /></Suspense>}</Workspace>;
}

type Action = "Add staff" | "Deactivate" | "Reactivate" | "Resend invite";
const tones: Record<DeskStaff["status"], Tone> = { Active: "success", Inactive: "neutral", Invited: "warning", Expired: "danger", "Setting up": "info", "Pending approval": "warning", Suspended: "danger" };
const label = { Active: "Active", Inactive: "Deactivated", Invited: "Invited", Expired: "Invite expired", "Setting up": "Setting up", "Pending approval": "Pending approval", Suspended: "Suspended" } as const;
const roleName = (s: DeskStaff) => s.role[0]!.toUpperCase() + s.role.slice(1);

/** Capabilities read from the real permission matrix; the note marks where reception gets a part. */
const capabilities: [string, [string, PermissionKey, string?][]][] = [
  ["Front desk", [["Scan QR, check in and out", "attendance.scan"], ["Manual check-in with an override reason", "attendance.override"], ["Correct today’s attendance", "attendance.correct_today"], ["Correct earlier days", "attendance.correct_past"]]],
  ["People", [["View members", "members.view"], ["Add members", "members.create"], ["Edit member details", "members.edit"], ["Deactivate members", "members.deactivate"], ["Manage leads", "leads.manage"], ["Manage staff and trainers", "staff.manage"]]],
  ["Business", [["Sell memberships", "memberships.sell"], ["Renew memberships", "memberships.renew"], ["Freeze memberships", "memberships.freeze"], ["Extend, change plan", "memberships.extend"], ["Cancel memberships", "memberships.cancel"], ["Record payments", "payments.create", "Up to amount owed"], ["Refunds", "payments.refund"], ["Reversals", "payments.reverse"], ["See all payments and totals", "payments.view_all"], ["Revenue reports and exports", "reports.financial"], ["Expenses", "expenses.manage"], ["Plans and pricing", "plans.manage"]]],
  ["Content and system", [["Exercise library", "exercises.manage"], ["Workout plans", "templates.manage"], ["Gym settings", "settings.manage"], ["Audit history", "audit.view"]]],
];

function Staff(desk: Desk) {
  const { gate } = desk;
  const { gymId, userId } = gate.session;
  const [revision, refresh] = useState(0);
  const query = useStaff(gate, revision);
  const params = useSearchParams();
  const router = useRouter();
  const [status, set] = useState("All");
  const [term, search] = useState("");
  const [person, pick] = useState<DeskStaff>();
  const [action, open] = useState<Action>();
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [message, notify] = useState("");
  function start(next: Action, who?: DeskStaff) {
    pick(who);
    report("");
    notify("");
    open(next);
  }
  async function submit(form: FormData) {
    const access = action === "Deactivate" || action === "Reactivate";
    const input = deskInviteSchema.safeParse({ email: form.get("email"), fullName: form.get("fullName") });
    if (!access && !input.success) return report(input.error.issues[0]!.message);
    wait(true);
    const result = await staffAction((api) => (access && person?.userId ? api.setReceptionAccess(gymId, person.userId, action === "Reactivate", String(form.get("reason"))) : api.invite(gymId, input.data!)));
    wait(false);
    if (!result.ok) return report(result.message);
    refresh((r) => r + 1);
    open(undefined);
    notify(access ? (action === "Deactivate" ? "Access removed." : "Access restored.") : "Invitation saved in the demo outbox. No email was sent.");
  }
  const heading = (
    <Heading name="Staff" subtitle="People who sign in to the admin. What each person can do comes from their role.">
      <button className={secondary} onClick={() => router.push("/admin/staff?view=roles")}><NavIcon name="AdminIconShield" /> Roles & permissions</button>
      <button className={primary} onClick={() => start("Add staff")}><NavIcon name="Plus" /> Add staff</button>
    </Heading>
  );
  if (params.get("view") === "roles") return <Roles />;
  if (query.status !== "ready") return <>{heading}<Pending query={query} title="Staff" /></>;
  const staff = query.data;
  const shown = staff.find((s) => s.userId && s.userId === params.get("staff"));
  const count = (s: DeskStaff["status"]) => staff.filter((x) => x.status === s).length;
  const tabs = { All: () => true, Active: (s: DeskStaff) => s.status === "Active", Invited: (s: DeskStaff) => s.status === "Invited" || s.status === "Expired", Deactivated: (s: DeskStaff) => s.status === "Inactive" } as Record<string, (s: DeskStaff) => boolean>;
  const rows = staff.filter((s) => tabs[status]!(s) && (s.fullName + " " + s.email + " " + s.role).toLowerCase().includes(term.trim().toLowerCase())).map((s) => ({ ...s, id: s.email + s.role }));
  const next = (s: DeskStaff): Action | null => (s.role !== "receptionist" || s.userId === userId ? null : !s.userId ? "Resend invite" : s.status === "Active" ? "Deactivate" : "Reactivate");
  return (
    <section className={stack}>
      {shown ? (
        <>
          <Saved text={message} />
          <Profile {...desk} person={shown} action={next(shown)} start={(a) => start(a, shown)} />
        </>
      ) : (
        <>
          {heading}
          <Saved text={message} />
          <Stats
            values={{
              "Active staff": { value: count("Active"), icon: "Icon4", note: ["owner", "receptionist", "trainer"].map((r) => [staff.filter((s) => s.status === "Active" && s.role === r).length, r === "receptionist" ? "desk" : r] as const).filter(([n]) => n).map(([n, r]) => n + " " + r).join(" · "), tone: "neutral" },
              "Pending invites": { value: count("Invited"), icon: "Icon13", note: "Valid for 7 days", tone: "neutral" },
              "Expired invites": { value: count("Expired"), icon: "Clock", note: count("Expired") ? "Send a new one" : "None", tone: count("Expired") ? "danger" : "neutral" },
              Deactivated: { value: count("Inactive"), icon: "Lock", note: "Access removed", tone: "neutral" },
            }}
          />
          <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
            <div className="flex flex-wrap items-center gap-2.5">
              <Search label="Search staff" placeholder="Name, email or role" value={term} change={search} />
              <Segmented label="Status" items={Object.keys(tabs)} counts={Object.values(tabs).map((t) => staff.filter(t).length)} selected={status} choose={set} />
            </div>
            <Table
              key={term + status}
              label="Staff"
              rows={rows}
              empty={<Empty name="No staff match this search" />}
              columns={[
                { name: "Staff", cell: (s) => <Person name={s.fullName} note={s.invitedAt ? "Invited " + displayDate(s.invitedAt) : s.email} /> },
                { name: "Role", from: "md", cell: (s) => <Pill tone={s.role === "trainer" ? "neutral" : "info"}>{roleName(s)}</Pill> },
                { name: "Status", cell: (s) => <Pill tone={tones[s.status]} dot>{label[s.status]}</Pill> },
                { name: "Email", from: "xl", cell: (s) => <span className="text-fg-muted">{s.email}</span> },
                { name: "Action", end: true, cell: (s) => (s.role === "trainer" ? <Link className={small} href="/admin/trainers">Trainers</Link> : s.userId ? <Link className={small} href={"/admin/staff?staff=" + s.userId} aria-label={"View profile of " + s.fullName}>View<span className="max-md:hidden"> profile</span></Link> : <button className={small} onClick={() => start("Resend invite", s)}>Resend<span className="max-md:hidden"> invite</span></button>) },
              ]}
            />
          </div>
        </>
      )}
      {action && (
        <Overlay
          drawer={action === "Add staff"}
          title={action === "Add staff" ? action : action === "Resend invite" ? "Resend invite" : action + " " + person?.fullName + "?"}
          subtitle={action === "Add staff" ? "They set their own password from the invite" : person?.email}
          close={busy ? undefined : () => open(undefined)}
        >
          <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void submit(new FormData(e.currentTarget)); }}>
            {action === "Add staff" || action === "Resend invite" ? (
              <>
                <Field title="Full name" name="fullName" defaultValue={person?.fullName} required readOnly={!!person} autoComplete="off" />
                <Field title="Email" name="email" type="email" defaultValue={person?.email} required readOnly={!!person} hint="The invite is sent here" autoComplete="off" />
                <div className="rounded-[14px] bg-bg-subtle p-4"><p className="text-xs text-fg-muted">Receptionist can</p><p className="mt-1">Scan, check in, find and add members, sell and renew, record payments up to the amount owed. No revenue, refunds or settings.</p></div>
                <Note>The link works for seven days, and only the latest invitation works. Trainers are invited from Trainers. Demo only: no email is sent.</Note>
              </>
            ) : (
              <>
                <p>{action === "Deactivate" ? "They are signed out and can’t sign in again until you restore access. Everything they recorded stays in history." : "They can sign in again with their existing password."}</p>
                <Field name="reason" title="Reason" minLength={5} required hint="Kept in Audit history" />
              </>
            )}
            <Actions error={error} busy={busy} cancel={() => open(undefined)}>
              <button disabled={busy} className={action === "Deactivate" ? danger : primary}>{busy ? "Saving…" : action === "Add staff" ? "Send invite" : action}</button>
            </Actions>
          </form>
        </Overlay>
      )}
    </section>
  );
}

function Profile({ gate, person, action, start }: Desk & { person: DeskStaff; action: Action | null; start: (action: Action) => void }) {
  const audit = useAudit(gate);
  const first = person.fullName.split(" ")[0];
  const recent = audit.status === "ready" ? audit.data.filter((e) => e.actor === person.fullName).slice(0, 6) : [];
  const list = capabilities.flatMap(([, items]) => items);
  return (
    <>
      <Back href="/admin/staff">All staff</Back>
      <header className="flex flex-wrap items-center gap-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6">
        <Avatar name={person.fullName} large />
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-2.5"><h1 className="text-adm-display">{person.fullName}</h1><Pill tone="info">{roleName(person)}</Pill><Pill tone={tones[person.status]} dot>{label[person.status]}</Pill></div>
          <p className="mt-1.5 text-fg-muted">{person.email}</p>
        </div>
        {action && <button className={action === "Deactivate" ? danger : primary} onClick={() => start(action)}>{action}</button>}
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
        <Card name={"What " + first + " can do"} subtitle={"From the " + roleName(person) + " role"} action={<Link className={link} href="/admin/staff?view=roles">Compare roles →</Link>}>
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {list.map(([name, key, note]) => {
              const yes = person.status === "Active" && can([person.role], key);
              return <li key={key} className={"flex items-start gap-3 " + (yes ? "" : "text-fg-muted")}><span className={yes ? "text-success" : ""}><NavIcon name={yes ? "Check" : "Lock"} /></span><span>{name}{yes && note && person.role !== "owner" && <span className="block text-xs text-fg-muted">{note}</span>}<span className="sr-only">{yes ? ": yes" : ": no"}</span></span></li>;
            })}
          </ul>
        </Card>
        <Card name="Recent activity" subtitle="From the audit log" action={<Link className={link} href="/admin/audit">Audit history →</Link>}>
          {audit.status !== "ready" ? <Pending query={audit} title="Recent activity" tiles={false} /> : recent.length ? (
            <ul className="divide-y divide-border rounded-[18px] border border-border">
              {recent.map((e) => <li key={e.key} className="px-4 py-3"><p className="font-medium first-letter:uppercase">{e.action.replaceAll("_", " ")} · {e.record}</p><p className="text-xs text-fg-muted">{e.group} · {displayDate(e.at)}, {time(e.at)}</p></li>)}
            </ul>
          ) : <Empty name="Nothing recorded yet" />}
        </Card>
      </div>
      <Note>Staff sign in with their own account; shared logins aren’t allowed. Signed-in devices appear here once accounts run on the real sign-in service.</Note>
    </>
  );
}

function Roles() {
  const mark = (yes: boolean, note?: string) => (yes ? note ? <span className="inline-flex items-center gap-1.5 text-xs text-warning"><NavIcon name="AdminIconInfo" />{note}</span> : <span className="inline-flex text-success"><NavIcon name="Check" /><span className="sr-only">Yes</span></span> : <span className="inline-flex text-fg-muted"><NavIcon name="Lock" /><span className="sr-only">No</span></span>);
  return (
    <section className={stack}>
      <Back href="/admin/staff">All staff</Back>
      <Heading name="Roles & permissions" subtitle="Fixed roles in this phase. Hiding a button isn’t security: every action is checked again when it runs." />
      <div className="overflow-hidden rounded-[20px] border border-border bg-surface px-4 py-2 shadow-md md:px-6">
        <table className="w-full table-fixed text-start">
          <thead><tr className="h-14 text-start"><th scope="col" className="w-1/2 text-start font-normal text-fg-muted md:w-3/5">Capability</th>{["Owner", "Receptionist"].map((r) => <th key={r} scope="col" className="text-center"><Pill tone="info">{r}</Pill></th>)}</tr></thead>
          {capabilities.map(([group, items]) => (
            <tbody key={group}>
              <tr><th scope="rowgroup" colSpan={3} className="pt-5 pb-2 text-start text-xs font-medium text-fg-muted uppercase">{group}</th></tr>
              {items.map(([name, key, note]) => <tr key={key} className="h-12 border-t border-border"><th scope="row" className="py-2 pe-3 text-start font-normal">{name}</th><td className="text-center">{mark(can(["owner"], key))}</td><td className="text-center">{mark(can(["receptionist"], key), note)}</td></tr>)}
            </tbody>
          ))}
        </table>
      </div>
      <Note>Trainers use the Trainer Portal, not the admin. An owner-like “Admin” role is only a proposal and isn’t built.</Note>
    </section>
  );
}
