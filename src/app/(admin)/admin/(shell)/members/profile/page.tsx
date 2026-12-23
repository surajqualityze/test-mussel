"use client";

import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { NavIcon } from "../../../_components/AdminNavList";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGate, type Gate } from "@/features/auth/components/SessionGate";
import { memberAction, useAccount, useDirectory } from "@/features/admin-members/data";
import { useGymClock } from "@/features/member/data";
import type { DirectoryMember } from "@/services/contracts/members";
import type { MembershipView } from "@/types/domain/memberships";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { useVisits } from "@/features/admin-desk/data";
import { addDays, daysBetween } from "@/lib/iso-date";
import type { IsoDate, MemberId } from "@/types/primitives";
import { Meter } from "../../charts";
import { Avatar, Card, chip, danger, Empty, link, Note, Pending, Pill, plural, small, stack, termPill } from "../../desk";
import { back, displayDate, Field, Overlay, panel, primary, secondary } from "../controls";
import { AccountDialog, Security, type AccountAction } from "./account";
import { Entitlements } from "./entitlements";
import { Notes } from "./notes";
import { duration, MemberVisits } from "./visits";
import { Boxes, Payments } from "./payments";
import { Adjustment, after, money, Sale, type Operation } from "./terms";

export default function MemberProfile() {
  const gate = useGate();
  return gate?.permissions.includes("members.view") ? (
    <Suspense fallback={<p>Loading member…</p>}>
      <Lookup gate={gate} />
    </Suspense>
  ) : null;
}

function Lookup({ gate }: { gate: Gate }) {
  const params = useSearchParams();
  const directory = useDirectory(gate.session.gymId, gate.session.userId);
  if (directory.status !== "ready") return <Pending query={directory} title="This member" />;
  const row = directory.data.find((m) => m.id === params.get("member"));
  if (!row)
    return (
      <div className={stack}>
        {back}
        <Empty name="Member not found" text="The link may be out of date, or the record may have been removed." />
      </div>
    );
  return (
    <Profile key={row.id} gate={gate} row={row} initial={params.get("tab") ?? "Overview"} assign={params.get("assign") === "1"} todo={params.get("do")} />
  );
}

function Profile({ gate, row, initial, assign, todo }: { gate: Gate; row: DirectoryMember; initial: string; assign: boolean; todo: string | null }) {
  const query = useAccount(gate.session.gymId, gate.session.userId, row.id);
  const clock = useGymClock();
  const [action, open] = useState<AccountAction>();
  const [task, start] = useState<{ operation: Operation; term?: MembershipView } | undefined>(
    assign ? { operation: "Assign membership" } : undefined,
  );
  const [asked, handled] = useState(todo !== "Renew");
  const [paying, pay] = useState(todo === "Record payment");
  const [qr, regenerate] = useState(false);
  const [message, notify] = useState("");
  const tabs = ["Overview", "Membership", "Payments", "Attendance", "Entitlements", "Notes", "Security"];
  const [tab, select] = useState(tabs.includes(initial) ? initial : "Overview");
  const owner = gate.session.staffRoles.includes("owner");
  function finish(message = "", collect = false) {
    open(undefined);
    start(undefined);
    notify(message);
    if (collect) {
      pay(true);
      select("Payments");
    }
  }

  if (query.status !== "ready" || !clock)
    return (
      <div className={stack}>
        {back}
        <Pending query={query} title="This account" />
      </div>
    );
  const { detail, ledger, terms } = query.data;
  const current = terms.find((term) => term.id === detail.validity.membershipId);
  const active = detail.status === "active";
  const bill = ledger.balances.find((b) => b.membershipId === current?.id);
  const owing = ledger.balances.some((b) => b.outstanding > 0);
  // A "Renew" link from a list opens the dialog once, when the account has loaded.
  if (!asked) {
    handled(true);
    if (active) start(current ? { operation: "Renew", term: current } : { operation: "Assign membership" });
  }
  const balance = (term?: MembershipView) => ledger.balances.find((b) => b.membershipId === term?.id)?.outstanding ?? 0;
  const props = task && { gate, row, ...task, today: clock.today, outstanding: balance(task.term), finish };
  if (props?.operation === "Assign membership")
    return (
      <div className="space-y-6">
        {back}
        <Sale {...props} />
      </div>
    );
  const renew = active && (
    <button
      className={primary}
      onClick={() => {
        select("Membership");
        start(current ? { operation: "Renew", term: current } : { operation: "Assign membership" });
      }}
    >
      {current && <NavIcon name="DeskRenew" />}
      {current ? "Renew" : "Assign membership"}
    </button>
  );
  const total = current ? daysBetween(current.startDate, current.effectiveEndDate) + 1 : 0;
  const used = current ? Math.min(total, Math.max(0, daysBetween(current.startDate, clock.today) + 1)) : 0;
  const left = Math.max(0, detail.validity.daysLeft ?? 0);
  const staff = (id: string) => detail.staffNames[id] ?? "Former staff";
  const [state, tone] = !active ? (["Inactive", "neutral"] as const) : current ? termPill[current.status] : (["No membership", "neutral"] as const);
  const notes = gate.permissions.includes("members.view_staff_notes");
  return (
    <div className={stack}>
      {back}
      {!active && (
        <p className="flex items-start gap-2.5 rounded-[12px] bg-warning-bg p-4 text-warning">
          <NavIcon name="Lock" /> This account is deactivated. Sign-in and scanning are blocked. All history is kept.
        </p>
      )}
      <header className="flex flex-wrap items-center gap-5 rounded-[20px] border border-border bg-surface p-5 shadow-md md:p-6">
        <Avatar name={row.fullName} photo={row.photoPath} large />
        <div className="me-auto min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-adm-display">{row.fullName}</h1>
            <Pill tone={tone} dot>{state}</Pill>
            {current && <Pill tone="info">{current.planSnapshot.name}</Pill>}
            {active && row.account.state === "issued" && tab !== "Security" && <Pill tone="info" dot>Awaiting first sign-in</Pill>}
            <span data-demo-badge className="[&>div]:static!"><DemoBadge /></span>
          </div>
          <p className="text-fg-muted">
            <span className="me-3 text-adm-mono">{row.memberCode}</span>
            {!current ? "No membership yet" : !active ? "Membership valid until " + displayDate(current.effectiveEndDate) + " · dates unchanged" : left > 0 ? "Valid until " + displayDate(current.effectiveEndDate) + " · " + plural(left, "day") + " left" : "Ended " + displayDate(current.effectiveEndDate)}
          </p>
          <p className="text-fg-muted">Member since {displayDate(row.joinedOn)}</p>
        </div>
        <div className="flex flex-wrap gap-2 max-md:w-full max-md:*:grow">
          {active && (
            <Link className={secondary} href={"/admin/scanner?code=" + encodeURIComponent(row.memberCode)}>
              <NavIcon name="DeskCheckIn" />
              Check in
            </Link>
          )}
          {tab !== "Payments" && owing && (
            <button className={secondary} onClick={() => { pay(true); select("Payments"); }}>
              <NavIcon name="DeskRecord" />
              Record payment
            </button>
          )}
          {active ? renew : owner && <button className={primary} onClick={() => open("Reactivate account")}><NavIcon name="DeskRenew" /> Reactivate</button>}
          {gate.permissions.includes("members.edit") && (
            <button aria-label="Edit member" title="Edit member" className={secondary} onClick={() => open("Edit member")}>
              <NavIcon name="DeskEdit" />
            </button>
          )}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger aria-label="More member actions" className={secondary}>
              <NavIcon name="DeskMore" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <div data-surface="admin" className="contents">
                <DropdownMenu.Content align="end" sideOffset={6} className="z-40 min-w-48 rounded-[16px] border border-border bg-surface p-2 text-adm-body text-fg shadow-lg">
                  {active && row.email && row.account.state !== "none" && (
                    <DropdownMenu.Item className={menuItem} onSelect={() => open(row.account.state === "expired" || row.account.state === "revoked" ? "Issue new credentials" : "Reset password")}>
                      {row.account.state === "expired" || row.account.state === "revoked" ? "Issue new credentials" : "Reset password"}
                    </DropdownMenu.Item>
                  )}
                  {active && detail.qr && gate.permissions.includes("qr.regenerate") && (
                    <DropdownMenu.Item className={menuItem} onSelect={() => regenerate(true)}>Regenerate QR credential</DropdownMenu.Item>
                  )}
                  <DropdownMenu.Item className={menuItem} onSelect={() => select("Security")}>Account & security</DropdownMenu.Item>
                  {owner && (
                    <DropdownMenu.Item className={menuItem + (active ? " text-danger" : "")} onSelect={() => open(active ? "Deactivate account" : "Reactivate account")}>
                      {active ? "Deactivate account" : "Reactivate account"}
                    </DropdownMenu.Item>
                  )}
                </DropdownMenu.Content>
              </div>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      </header>
      <nav aria-label="Member profile" className="flex gap-5 overflow-x-auto border-b border-border [scrollbar-width:none]">
        {tabs
          .filter((label) => label !== "Notes" || notes)
          .map((label) => (
            <button
              key={label}
              aria-current={tab === label ? "page" : undefined}
              onClick={() => {
                select(label);
                notify("");
                pay(false);
              }}
              className="min-h-11 shrink-0 border-b-2 border-transparent font-medium text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:border-accent aria-[current=page]:text-fg"
            >
              {label}
            </button>
          ))}
      </nav>
      {message && (
        <p role="status" className="flex gap-2.5 rounded-[12px] bg-success-bg p-4 text-success">
          <NavIcon name="Confirm" /> {message}
        </p>
      )}
      {tab === "Overview" && !active && (
        <Card name="While deactivated" subtitle="Only the owner can reactivate">
          <ul className="space-y-3">
            {["They can’t sign in to the member app.", "Check-in with their pass is blocked.", "Membership dates don’t change while the account is inactive.", "Reactivating restores access if the membership is still valid."].map((line) => (
              <li key={line} className="flex gap-3"><span className="text-accent-text"><NavIcon name="Confirm" /></span>{line}</li>
            ))}
          </ul>
        </Card>
      )}
      {tab === "Overview" && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] xl:gap-5">
          <div className="min-w-0 space-y-4 xl:space-y-5">
            <Card name="Membership" subtitle="Current term" action={<button className={link} onClick={() => select("Membership")}>Membership tab →</button>}>
              {current ? (
                <>
                  <Lines values={{ Plan: current.planSnapshot.name, Term: displayDate(current.startDate) + " – " + displayDate(current.effectiveEndDate), "Freeze allowance": Math.max(0, current.planSnapshot.maxFreezeDays - current.freezeDaysUsed) + " days · " + plural(Math.max(0, current.planSnapshot.maxFreezeCount - current.freezeCountUsed), "freeze") + " left" }} />
                  <div className="space-y-2">
                    <p className="flex justify-between gap-3 text-xs"><span className="text-fg-muted">Validity</span>{used} of {total} days used · {left} left</p>
                    <Meter label="Membership days used" value={used} max={total} />
                  </div>
                </>
              ) : (
                <Empty name="No membership yet" text="The account works without one, but check-in needs a valid membership." />
              )}
            </Card>
            <Card name="Balance" subtitle={current ? "Current membership" : "No membership to bill"} action={<button className={link} onClick={() => select("Payments")}>Payments tab →</button>}>
              <Boxes values={{ Due: money(bill?.finalPrice ?? 0), Paid: money(bill?.netPaid ?? 0), Outstanding: money(bill?.outstanding ?? 0) }} settled={!bill?.outstanding} />
            </Card>
            <RecentVisits gate={gate} today={clock.today} member={row.id} more={() => select("Attendance")} />
          </div>
          <div className="min-w-0 space-y-4 xl:space-y-5">
            <Card name="Contact">
              <dl className="divide-y divide-border">
                {Object.entries({
                  Phone: detail.phone,
                  Email: detail.email,
                  "Date of birth": detail.dateOfBirth && displayDate(detail.dateOfBirth),
                  Gender: detail.gender?.replaceAll("_", " "),
                  Emergency: [detail.emergencyContact.name, detail.emergencyContact.phone].filter(Boolean).join(" · "),
                  Address: detail.address,
                }).map(([k, v]) => (
                  <div key={k} className="flex min-h-11 items-center justify-between gap-4 py-2.5">
                    <dt className="shrink-0 text-xs text-fg-muted">{k}</dt>
                    <dd className={"min-w-0 text-end wrap-anywhere" + (k === "Gender" ? " capitalize" : "")}>{v || "—"}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card name="QR credential" subtitle="Shown on the member’s phone only">
              <p className="flex flex-wrap items-center gap-2"><Pill tone={detail.qr && active ? "success" : "neutral"} dot>{detail.qr && active ? "Active" : "Blocked"}</Pill><span className="text-xs text-fg-muted">Rotating, short-lived, single use</span></p>
              <p className="text-xs text-fg-muted">Staff never download, print or share member passes. Regenerating revokes the old credential and needs a reason.</p>
              {active && detail.qr && gate.permissions.includes("qr.regenerate") && <button className={small} onClick={() => regenerate(true)}><NavIcon name="Generate" /> Regenerate…</button>}
            </Card>
            {notes && (
              <Card name="Staff notes" subtitle="Never visible to the member" action={<button className={link} onClick={() => select("Notes")}>Notes tab →</button>}>
                <p className="line-clamp-4 whitespace-pre-wrap wrap-anywhere">{detail.staffNotes || "No notes yet."}</p>
              </Card>
            )}
          </div>
        </div>
      )}
      {tab === "Security" && <Security row={row} owner={owner} open={open} />}
      {tab === "Attendance" && <MemberVisits gate={gate} today={clock.today} member={row.id} />}
      {tab === "Entitlements" && <Entitlements gate={gate} member={row.id} term={current} staff={staff} />}
      {tab === "Notes" && notes && <Notes gate={gate} member={row} text={detail.staffNotes ?? ""} author={gate.session.fullName ?? "Staff"} today={clock.today} saved={() => notify("Note saved.")} />}
      {tab === "Membership" && (
        <>
          <section aria-label="Current membership" className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 basis-64 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-adm-title">{current?.planSnapshot.name ?? "No membership yet"}</h2>
                  {current && <Pill tone={termPill[current.status][1]} dot>{termPill[current.status][0]}</Pill>}
                </div>
                {current ? (
                  <>
                    <p className="text-xs text-fg-muted">
                      {displayDate(current.startDate)} – {displayDate(current.effectiveEndDate)} · {total} days · sold by {staff(current.soldBy)} · {balance(current) ? money(balance(current)) + " outstanding" : "paid in full"}
                    </p>
                    <Meter label="Membership days used" value={used} max={total} />
                  </>
                ) : (
                  <p className="text-xs text-fg-muted">The account works without one. Assign a membership to allow check-in.</p>
                )}
              </div>
              {active && (
                <div className="flex flex-wrap gap-2 max-md:w-full max-md:*:grow">
                  {current?.status === "active" && <button className={secondary} onClick={() => start({ operation: "Freeze", term: current })}><NavIcon name="Clock" /> Freeze</button>}
                  {current?.status === "frozen" && <button className={secondary} onClick={() => start({ operation: "Resume", term: current })}><NavIcon name="Clock" /> Resume</button>}
                  {owner && current && !current.cancelledAt && (
                    <>
                      <button className={secondary} onClick={() => start({ operation: "Extend", term: current })}><NavIcon name="Icon7" /> Extend</button>
                      <button className={secondary} onClick={() => start({ operation: "Change plan", term: current })}><NavIcon name="Icon6" /> Change plan</button>
                      {current.effectiveEndDate >= clock.today && <button className={danger} onClick={() => start({ operation: "Cancel membership", term: current })}>Cancel membership</button>}
                    </>
                  )}
                  {renew}
                </div>
              )}
            </div>
          </section>
          <Note>
            {current && left > 0 ? "Renewing now queues the next term from " + displayDate(after(current.effectiveEndDate, 1)) + ", the day after the current end. " : ""}Validity comes from dates, not payment. {owner ? "Pause, resume, extend, change plan and cancel are logged with a reason." : "You can pause and resume within the plan’s limits; extend, change plan and cancel are owner-only."}
          </Note>
          <History terms={terms} today={clock.today} paid={(id) => ledger.balances.find((b) => b.membershipId === id)?.netPaid ?? 0} staff={staff} cancel={owner && active ? (term) => start({ operation: "Cancel membership", term }) : undefined} current={current?.id} />
        </>
      )}
      {tab === "Payments" && <Payments key={String(paying)} gate={gate} ledger={ledger} terms={terms} today={clock.today} staff={staff} start={paying} />}
      {action && <AccountDialog member={detail} action={action} finish={finish} />}
      {qr && <RegenerateQr gate={gate} member={row} finish={(text) => { regenerate(false); notify(text ?? ""); }} />}
      {props &&
        (props.operation === "Change plan" || props.operation === "Renew" ? <Sale {...props} /> : <Adjustment {...props} />)}
    </div>
  );
}

const menuItem = "flex min-h-10 cursor-pointer items-center rounded-[10px] px-3 outline-none data-highlighted:bg-bg-subtle pointer-coarse:min-h-11";

const Lines = ({ values }: { values: Record<string, string> }) => (
  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
    {Object.entries(values).map(([k, v]) => <div key={k}><dt className="text-xs text-fg-muted">{k}</dt><dd className="mt-1 font-medium">{v}</dd></div>)}
  </dl>
);

/** Append-only, newest first; each change shows what it did, who and why. */
function History({ terms, today, paid, staff, cancel, current }: { terms: MembershipView[]; today: IsoDate; paid: (id: string) => number; staff: (id: string) => string; cancel?: (term: MembershipView) => void; current?: string }) {
  const [shown, filter] = useState("all");
  const kinds = [...new Set(terms.flatMap((t) => t.adjustments.map((a) => a.kind)))];
  const label = (kind: string) => ({ plan_change: "Plan changed", freeze: "Paused", freeze_end_early: "Resumed early", extension: "Extended", shift: "Dates moved", cancel: "Cancelled" })[kind] ?? kind;
  const head = "px-3 text-start font-medium";
  return (
    <Card
      name="Membership history"
      subtitle="Append-only. Each change shows who, when and why."
      action={
        kinds.length > 0 && (
          <select aria-label="Show changes" className={chip} value={shown} onChange={(e) => filter(e.target.value)}>
            <option value="all">Action: All</option>
            {kinds.map((k) => <option key={k} value={k}>{label(k)}</option>)}
          </select>
        )
      }
    >
      {!terms.length ? (
        <Empty name="No memberships yet" />
      ) : (
        <div className="overflow-hidden rounded-[18px] border border-border">
          <table aria-label="Membership history" className="w-full">
            <thead className="max-md:sr-only">
              <tr className="h-10 bg-bg-subtle text-xs text-fg-muted uppercase">
                <th className={head}>Plan</th><th className={head}>Term</th><th className={head}>Status</th><th className={head + " max-lg:hidden text-end"}>Price</th><th className={head + " max-lg:hidden text-end"}>Paid</th><th className={head + " max-lg:hidden"}>Sold by</th><th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            {terms.map((term) => (
              <tbody key={term.id} className="border-t border-border first:border-t-0">
                <tr className="h-14">
                  <td className="px-3 py-2 font-medium">{term.planSnapshot.name}<span className="block text-xs font-normal text-fg-muted md:hidden">{displayDate(term.startDate)} – {displayDate(term.effectiveEndDate)}</span></td>
                  <td className="px-3 max-md:hidden">{displayDate(term.startDate)} – {displayDate(term.effectiveEndDate)}</td>
                  <td className="px-3"><Pill tone={term.status === "expired" ? "neutral" : termPill[term.status][1]} dot>{term.status === "expired" ? "Completed" : termPill[term.status][0]}</Pill></td>
                  <td className="px-3 text-end text-adm-mono max-lg:hidden">{money(term.finalPrice)}</td>
                  <td className="px-3 text-end text-adm-mono max-lg:hidden">{money(paid(term.id))}</td>
                  <td className="px-3 text-fg-muted max-lg:hidden">{staff(term.soldBy)}</td>
                  <td className="px-3 text-end">{cancel && term.id !== current && !term.cancelledAt && term.effectiveEndDate >= today && <button className={small + " max-md:whitespace-normal"} onClick={() => cancel(term)}>Cancel<span className="max-md:sr-only"> membership</span></button>}</td>
                </tr>
                {term.adjustments.filter((a) => shown === "all" || a.kind === shown).map((a) => (
                  <tr key={a.id} className="text-xs text-fg-muted">
                    <td colSpan={7} className="px-3 pb-3 wrap-anywhere">
                      <span aria-hidden>↳ </span><strong className="font-medium text-fg">{label(a.kind)}{a.daysDelta ? " · " + (a.daysDelta > 0 ? "+" : "") + plural(a.daysDelta, "day") : ""}</strong> · “{a.reason}” · {staff(a.createdBy)} · {displayDate(a.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </Card>
  );
}

function RecentVisits({ gate, today, member, more }: { gate: Gate; today: IsoDate; member: MemberId; more: () => void }) {
  const query = useVisits(gate, addDays(today, -29), today, member);
  if (query.status !== "ready") return <Pending query={query} title="Attendance" tiles={false} />;
  const visits = query.data.map((v) => v.session).filter((s) => s.status !== "voided");
  const days = new Set<string>(visits.map((s) => s.gymDate));
  const done = visits.filter((s) => s.status === "completed" && s.durationSeconds);
  const last = [...days].sort().at(-1);
  return (
    <Card name="Attendance" subtitle="Last 30 days · credit counted once per gym day" action={<button className={link} onClick={more}>Attendance tab →</button>}>
      <div role="img" aria-label={plural(days.size, "visit day") + " in the last 30 days"} className="flex gap-1">
        {Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)).map((d) => (
          <span key={d} title={displayDate(d) + (days.has(d) ? ": visited" : "")} className={"h-5 min-w-0 flex-1 rounded-[5px] " + (days.has(d) ? "bg-(--admin-heat-3)" : "bg-(--admin-heat-0)")} />
        ))}
      </div>
      <Lines values={{ Visits: String(days.size), "Avg session": done.length ? duration(done.reduce((n, s) => n + s.durationSeconds!, 0) / done.length) : "—", "Last visit": last ? displayDate(last) : "—" }} />
    </Card>
  );
}

function RegenerateQr({ gate, member, finish }: { gate: Gate; member: DirectoryMember; finish: (message?: string) => void }) {
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const reason = String(new FormData(event.currentTarget).get("reason")).trim();
    wait(true);
    const result = await memberAction((api) => api.regenerateQr(gate.session.gymId, { memberId: member.id, reason }));
    wait(false);
    if (result.ok) finish("QR credential regenerated. The old one no longer works.");
    else report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
  }
  return (
    <Overlay title="Regenerate QR credential?" subtitle={member.fullName + " · " + member.memberCode} close={() => !busy && finish()}>
      <form onSubmit={submit} className="space-y-4 p-6">
        <p>The old credential stops working at once. A new pass appears in the member’s app; there is nothing to print or send.</p>
        <Field title="Reason" name="reason" required minLength={5} maxLength={200} hint="Logged in the audit trail with your name." />
        {error && <p role="alert" className="text-danger">{error}</p>}
        <footer className="flex flex-wrap justify-end gap-2.5">
          <button type="button" className={secondary} disabled={busy} onClick={() => finish()}>Cancel</button>
          <button className={primary} disabled={busy}>{busy ? "Saving…" : "Regenerate"}</button>
        </footer>
      </form>
    </Overlay>
  );
}
