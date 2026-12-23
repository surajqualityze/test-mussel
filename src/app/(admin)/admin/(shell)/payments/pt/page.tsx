"use client";

import { useState } from "react";
import { coachingAction, usePtDesk } from "@/features/admin-coaching/data";
import { useDirectory } from "@/features/admin-members/data";
import type { Purchase } from "@/services/contracts/coaching";
import { paymentMethods } from "@/types/enums";
import type { MemberId, UserId } from "@/types/primitives";
import { NavIcon } from "../../../_components/AdminNavList";
import { Back, Card, danger, Details, Empty, Heading, Pending, Person, plural, Saved, Segmented, small, smallPrimary, stack, Table, time, Workspace, type Desk } from "../../desk";
import { Actions, displayDate, Field, Overlay, primary, Select } from "../../members/controls";
import { methodName } from "../../members/profile/payments";
import { money } from "../../members/profile/terms";

export default function PaymentDesk() {
  return <Workspace>{(desk) => <DeskPayments {...desk} />}</Workspace>;
}

const label = (p: Purchase["terms"]) => p.category + " · " + p.type + " " + p.sessions;

function DeskPayments({ gate, now }: Desk) {
  const { gymId, userId } = gate.session;
  const query = usePtDesk(gate, now.slice(0, 16));
  const directory = useDirectory(gymId, userId);
  const [item, pick] = useState<Purchase>();
  const [modal, open] = useState<"Request package" | "Record PT payment" | "Cancel request">();
  const [choice, choose] = useState("");
  const [method, select] = useState<(typeof paymentMethods)[number]>("cash");
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [message, notify] = useState("");
  if (query.status !== "ready" || directory.status !== "ready") return <><Heading name="PT payments" /><Pending query={query.status !== "ready" ? query : directory} title="PT payments" tiles={false} /></>;
  const { offers, requests, coaches } = query.data;
  const people = directory.data.filter((m) => m.status === "active");
  const names = new Map(directory.data.map((m) => [m.id, m.fullName]));
  const offer = offers.find((o) => o.id === choice);
  const options = people.map((m) => <option key={m.id} value={m.id}>{m.fullName} · {m.memberCode}</option>);
  const who = (p: Purchase) => names.get(p.memberId) + (p.buddyId ? " + " + names.get(p.buddyId) : "");
  const coach = (p: Purchase) => coaches.find((c) => c.id === p.coachId)?.fullName ?? "—";
  function start(next: typeof modal, request?: Purchase) {
    pick(request);
    choose("");
    report("");
    notify("");
    select("cash");
    open(next);
  }
  const close = () => open(undefined);
  async function save(data: FormData) {
    const { ptPayment } = await import("@/services/contracts/coaching");
    const value = ptPayment.safeParse({ amount: item?.terms.price, method, reference: data.get("reference") || null });
    if (modal === "Record PT payment" && !value.success) return report(value.error.issues[0]!.message);
    wait(true);
    const res = await coachingAction(async (api) => {
      if (modal === "Request package") {
        await api.request(gymId, choice, String(data.get("coach")) as UserId, String(data.get("member")) as MemberId, (data.get("buddy") || null) as MemberId | null);
        return "Package requested. It starts when the payment is recorded.";
      }
      if (modal === "Cancel request") {
        await api.cancel(gymId, item!.id);
        return "Request cancelled.";
      }
      const p = await api.pay(gymId, item!.id, value.data!);
      return "Payment recorded · " + p.terms.sessions + " sessions · expires " + displayDate(p.paid!.expires);
    });
    wait(false);
    if (!res.ok) return report(Object.values(res.fieldErrors ?? {}).join(" ") || res.message);
    notify(res.data);
    close();
  }
  return (
    <section className={stack}>
      <Back href="/admin/payments">Payments</Back>
      <Heading name="PT payments" subtitle="Personal training packages, paid in full at the desk. The package starts on the payment date.">
        {offers.length > 0 && <button className={primary} onClick={() => start("Request package")}><NavIcon name="Plus" /> Request package</button>}
      </Heading>
      <Saved text={message} />
      <Card name="PT packages waiting for payment" subtitle={plural(requests.length, "request")}>
        <Table
          label="PT requests"
          rows={requests}
          empty={<Empty name="No requests awaiting payment" text={offers.length ? "Request a package when a member asks for one." : "No priced packages are on sale. The owner sets them in PT packages."} />}
          columns={[
            { name: "Member", cell: (p) => <Person name={who(p)} note={<span className="md:hidden">{label(p.terms)} · {money(p.terms.price!)}</span>} /> },
            { name: "Package", from: "md", cell: (p) => label(p.terms) },
            { name: "Trainer", from: "lg", cell: coach },
            { name: "Requested", from: "xl", cell: (p) => <span className="text-fg-muted">{displayDate(p.requestedAt)}{p.deadline && <span className="block text-xs text-warning">Pay before {displayDate(p.deadline).slice(0, -5)}, {time(p.deadline)}</span>}</span> },
            { name: "Amount", from: "md", end: true, cell: (p) => <span className="text-adm-mono">{money(p.terms.price!)}</span> },
            { name: "Actions", end: true, cell: (p) => <span className="inline-flex gap-2 max-md:flex-col"><button className={small} onClick={() => start("Cancel request", p)}>Cancel<span className="sr-only"> request</span></button><button className={smallPrimary} onClick={() => start("Record PT payment", p)}>Record<span className="max-md:sr-only"> payment</span></button></span> },
          ]}
        />
      </Card>
      {modal && (
        <Overlay title={modal} subtitle={item ? who(item) + " · " + label(item.terms) : "Nothing is charged until the payment is recorded"} drawer={modal !== "Cancel request"} close={busy ? undefined : close}>
          <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
            {modal === "Request package" && (
              <>
                <Select title="Member" aria-label="Member" name="member" required><option value="">Choose member</option>{options}</Select>
                <Select title="Package" aria-label="Package" value={choice} required onChange={(e) => choose(e.target.value)}><option value="">Choose package</option>{offers.map((o) => <option key={o.id} value={o.id}>{label(o)} · {money(o.price!)}</option>)}</Select>
                {offer?.type === "Buddy" && <Select title="Buddy" aria-label="Buddy" name="buddy" required hint="The second member trains in the same sessions"><option value="">Choose buddy</option>{options}</Select>}
                <Select title="Trainer" aria-label="Trainer" name="coach" required><option value="">Choose trainer</option>{coaches.filter((c) => offer?.coaches.includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.fullName}</option>)}</Select>
              </>
            )}
            {item && modal !== "Request package" && <Details values={{ Member: who(item), Package: label(item.terms), Trainer: coach(item), "Each session": item.terms.minutes + " min", Validity: plural(item.terms.months, "month") + " from payment", Amount: money(item.terms.price!) }} />}
            {modal === "Cancel request" && <p>The request is closed and nothing is charged. The member can ask again at the current price.</p>}
            {modal === "Record PT payment" && (
              <>
                <div className="space-y-1.5"><p className="text-xs font-medium text-fg-muted">Method</p><Segmented label="Method" items={paymentMethods.map(methodName)} selected={methodName(method)} choose={(v) => select(paymentMethods.find((m) => methodName(m) === v) ?? "cash")} /></div>
                {method !== "cash" && <Field title="Reference" name="reference" minLength={6} required={method !== "other"} hint="UPI or bank reference" />}
              </>
            )}
            <Actions error={error} busy={busy} cancel={close}><button className={modal === "Cancel request" ? danger : primary} disabled={busy}>{busy ? "Saving…" : modal === "Record PT payment" ? "Record " + money(item!.terms.price!) : modal === "Cancel request" ? "Cancel request" : "Save request"}</button></Actions>
          </form>
        </Overlay>
      )}
    </section>
  );
}
