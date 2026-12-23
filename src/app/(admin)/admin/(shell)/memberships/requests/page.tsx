"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deskAction, useDirectory } from "@/features/admin-members/data";
import { useRequests } from "@/features/admin-desk/data";
import { addDays } from "@/lib/iso-date";
import type { RequestReview } from "@/services/contracts/memberships";
import { NavIcon } from "../../../_components/AdminNavList";
import { Effect, Empty, Heading, matches, Note, Pending, Person, Pill, plural, Search, stack, Table, Workspace, type Desk } from "../../desk";
import { MembershipTabs } from "../tabs";
import { Field, Overlay, displayDate, primary, secondary } from "../../members/controls";

export default function RequestsPage() {
  return <Workspace>{(desk) => <Requests {...desk} />}</Workspace>;
}

function Requests({ gate }: Desk) {
  const queue = useRequests(gate);
  const { gymId, userId } = gate.session;
  const members = useDirectory(gymId, userId);
  const [item, select] = useState<Pick<RequestReview, "request" | "memberId">>();
  const [message, notify] = useState("");
  const [term, search] = useState("");
  const router = useRouter();
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  async function save(form: FormData, approve: boolean) {
    if (!item) return;
    wait(true);
    const result = await deskAction((api) =>
      api.memberships.review(gymId, {
        ...item,
        approve,
        reason: String(form.get("reason")),
        overrideLimits: approve && form.has("override"),
      }),
    );
    wait(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    notify(
      !approve
        ? "Request declined."
        : item.request.kind === "pause"
          ? "Pause approved."
          : "Transfer approved for review in person at reception. No membership changed.",
    );
    select(undefined);
  }
  if (queue.status !== "ready" || members.status !== "ready")
    return (
      <>
        <Heading name="Membership requests" />
        <Pending query={queue.status !== "ready" ? queue : members} title="Requests" tiles={false} />
      </>
    );
  const person = (id: string) => members.data.find((m) => m.id === id);
  const member = person(item?.memberId ?? "");
  const request = item?.request;
  const rows = queue.data
    .map((entry) => ({ id: entry.request.id + entry.request.kind, entry, member: person(entry.memberId) }))
    .filter((r) => !r.member || matches(r.member, term));
  return (
    <section className={stack}>
      <Heading name="Membership requests" subtitle="Pause and transfer requests sent from the member app. Approve or decline; nothing is charged in the app.">
        <Link className={secondary} href="/admin/memberships">
          Memberships
        </Link>
      </Heading>
      {message && (
        <p role="status" className="flex gap-2.5 rounded-[12px] bg-success-bg p-4 text-success">
          <NavIcon name="Confirm" /> {message}
        </p>
      )}
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search label="Search requests" placeholder="Search member or MH- code" value={term} change={search} />
          <MembershipTabs gate={gate} selected="Requests" choose={(t) => t !== "Requests" && router.push("/admin/memberships?filter=" + t)} />
        </div>
        <Table
          label="Requests"
          rows={rows}
          open={(r) => {
            select(r.entry);
            report("");
            notify("");
          }}
          openLabel={(r) => "Review request from " + (r.member?.fullName ?? "member")}
          empty={<Empty name="No requests awaiting review" text="Pause and transfer requests from the member app appear here." />}
          columns={[
            { name: "Member", cell: (r) => <Person name={r.member?.fullName ?? "Former member"} avatar note={r.member?.memberCode} /> },
            { name: "Plan", from: "lg", cell: (r) => r.member?.validity.planName ?? "—" },
            { name: "Request", cell: (r) => <Pill tone="info" dot>{r.entry.request.kind === "pause" ? "Pause" : "Transfer"}</Pill> },
            { name: "Details", from: "md", cell: ({ entry: { request: q } }) => (q.kind === "pause" ? displayDate(q.start) + " – " + displayDate(addDays(q.start, q.days - 1)) + " · " + plural(q.days, "day") : "Remaining validity to " + q.recipient) },
          ]}
        />
      </div>
      {request && (
        <Overlay
          drawer
          title={(request.kind === "pause" ? "Pause" : "Transfer") + " request · " + member?.fullName}
          subtitle={member?.memberCode}
          close={busy ? undefined : () => select(undefined)}
        >
          <form
            className="space-y-4 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              void save(
                new FormData(e.currentTarget),
                (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "approve",
              );
            }}
          >
            {request.kind === "pause" ? (
              <>
                <Effect
                  values={{
                    Plan: member?.validity.planName ?? "—",
                    Pause: displayDate(request.start) + " – " + displayDate(addDays(request.start, request.days - 1)),
                    Length: plural(request.days, "day"),
                    ...(member?.validity.effectiveEndDate && { "End date": displayDate(member.validity.effectiveEndDate) + " → " + displayDate(addDays(member.validity.effectiveEndDate, request.days)) }),
                  }}
                />
                <Note>Check-in is blocked while paused. Plan freeze limits are checked when you approve.</Note>
                {gate.permissions.includes("memberships.freeze_override_limits") && (
                  <label className="flex min-h-10 items-center gap-2.5">
                    <input name="override" type="checkbox" className="size-4.5 accent-accent" /> Override freeze limits with reason
                  </label>
                )}
              </>
            ) : (
              <>
                <Effect values={{ "Requested recipient": request.recipient, "Member’s reason": request.reason }} />
                <Note>Approval records a decision only. Complete the transfer in person at reception.</Note>
              </>
            )}
            <Field title="Decision note" name="reason" required minLength={5} maxLength={300} />
            {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
            <div className="flex justify-end gap-2.5 border-t border-border pt-4">
              <button value="decline" disabled={busy} className={secondary}>
                Decline
              </button>
              <button value="approve" disabled={busy} className={primary}>
                Approve
              </button>
            </div>
          </form>
        </Overlay>
      )}
    </section>
  );
}
