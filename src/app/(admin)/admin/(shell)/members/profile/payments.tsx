"use client";

import { useState } from "react";
import type { Gate } from "@/features/auth/components/SessionGate";
import { deskAction, useReceipt } from "@/features/admin-members/data";
import type { MembershipView } from "@/types/domain/memberships";
import type { MemberPayments } from "@/types/domain/payments";
import { paymentMethods } from "@/types/enums";
import type { GymId, IdempotencyKey, IsoDate, Paise, PaymentId } from "@/types/primitives";
import { displayDate, Field, Overlay, primary, secondary } from "../controls";
import { NavIcon } from "../../../_components/AdminNavList";
import { Card, danger, Empty, Pill, plural, Segmented, small, smallPrimary, Stats, Table } from "../../desk";

export const methodName = (method: string) => ({ cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer" })[method] ?? "Other";
/** The three money boxes of Figma 246:13053. */
export const Boxes = ({ values, settled }: { values: Record<string, string>; settled: boolean }) => (
  <dl className="grid grid-cols-3 gap-2 md:gap-4">
    {Object.entries(values).map(([k, v]) => (
      <div key={k} className="min-w-0 rounded-[14px] bg-bg-subtle p-3 md:p-4">
        <dt className="text-xs text-fg-muted">{k}</dt>
        <dd className={"mt-1 text-lg font-semibold md:text-2xl" + (k === "Outstanding" ? (settled ? " text-success" : " text-warning") : "")}>{v}</dd>
      </div>
    ))}
  </dl>
);
const rupees = (n: number) => "₹" + (n / 100).toLocaleString("en-IN");
export function paymentDetails(form: FormData) {
  return {
    amount: Math.round(Number(form.get("amount")) * 100) as Paise,
    method: paymentMethods.find((m) => m === form.get("method")) ?? "cash",
    paidOn: String(form.get("paidOn")) as IsoDate,
    reference: String(form.get("reference") ?? "").trim() || null,
    notes: String(form.get("notes") ?? "").trim() || null,
  };
}

export function PaymentFields({ today, amount }: { today: IsoDate; amount: number }) {
  const [method, choose] = useState("cash");
  return (
    <>
      <Field title="Amount (₹)" name="amount" required type="number" min="0.01" step="0.01" defaultValue={amount / 100 || ""} />
      <div className="space-y-1.5 text-xs font-medium text-fg-muted">
        <p>Method *</p>
        <input type="hidden" name="method" value={method} />
        <Segmented label="Method" items={paymentMethods.map(methodName)} selected={methodName(method)} choose={(name) => choose(paymentMethods.find((m) => methodName(m) === name) ?? "cash")} />
      </div>
      {method !== "cash" && (
        <Field
          title={method === "upi" ? "UPI reference (UTR)" : method === "bank_transfer" ? "Bank reference (UTR)" : "Reference"}
          name="reference"
          required={method !== "other"}
          minLength={6}
          maxLength={35}
          hint={method === "upi" ? "12-digit UTR from the member’s UPI app" : undefined}
        />
      )}
      <Field title="Paid on" type="date" required name="paidOn" max={today} defaultValue={today} hint="Can’t be in the future. More than 7 days back needs the owner." />
      <Field title="Note" name="notes" maxLength={500} />
    </>
  );
}

export function Receipt({ gym, id, close }: { gym: GymId; id: PaymentId; close: () => void }) {
  const query = useReceipt(gym, id);
  const data = query.status === "ready" ? query.data : null;
  return (
    <Overlay drawer title="Receipt" close={close}>
      <div className="space-y-4 p-6">
        {query.status === "loading" && <p role="status">Loading receipt…</p>}
        {query.status === "error" && (
          <button className={secondary} onClick={query.retry}>
            Retry receipt
          </button>
        )}
        {data && (
          <>
            <div className="space-y-4 rounded-[16px] border border-border p-5">
              <div className="border-b border-border pb-4">
                <h2 className="text-adm-section">{data.gym.name}</h2>
                <p className="text-xs text-fg-muted">{data.gym.addressLines.join(", ")}</p>
              </div>
              <p className="flex flex-wrap justify-between gap-2">
                <span className="text-adm-mono">{data.receiptNumber}</span> {displayDate(data.paidOn)}
              </p>
              {data.isVoid && <Pill tone="danger" dot>VOID</Pill>}
              <div>
                <p className="text-adm-display">{rupees(data.amount)}</p>
                <p className="text-xs text-fg-muted">{data.amountInWords}</p>
              </div>
              <dl className="space-y-3">
                {Object.entries({
                  Member: data.member.fullName + " · " + data.member.memberCode,
                  Membership: data.membership.planName,
                  Term: displayDate(data.membership.startDate) + " – " + displayDate(data.membership.effectiveEndDate),
                  Entry: data.kind === "refund" ? "Refund" : "Payment",
                  Method: data.method ? methodName(data.method) : "—",
                  Reference: data.reference ?? "—",
                  "Balance after": rupees(data.balanceAfter.outstanding),
                }).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4"><dt className="text-xs text-fg-muted">{k}</dt><dd className="text-end wrap-anywhere">{v}</dd></div>
                ))}
              </dl>
              {data.gym.footer && <p className="border-t border-border pt-4 text-xs text-fg-muted">{data.gym.footer}</p>}
            </div>
            <button className={primary} onClick={() => window.print()}>
              Print receipt
            </button>
          </>
        )}
      </div>
    </Overlay>
  );
}

type Mode = "Record payment" | "Refund" | "Waive" | "Reverse payment";
export function Payments({
  gate,
  ledger,
  terms,
  today,
  staff,
  start: recording = false,
}: {
  gate: Gate;
  ledger: MemberPayments;
  terms: MembershipView[];
  today: IsoDate;
  staff: (id: string) => string;
  /** Opens "Record payment" for the first term that is owed. */
  start?: boolean;
}) {
  const owed = terms.find((t) => !t.cancelledAt && (ledger.balances.find((b) => b.membershipId === t.id)?.outstanding ?? 0) > 0);
  const [receipt, show] = useState<PaymentId>();
  const [task, open] = useState<{ mode: Mode; term: MembershipView; id?: PaymentId; key: IdempotencyKey } | undefined>(() =>
    recording && owed ? { mode: "Record payment", term: owed, key: crypto.randomUUID() as IdempotencyKey } : undefined,
  );
  const [error, report] = useState("");
  const [busy, saving] = useState(false);
  const [message, notify] = useState("");
  const gym = gate.session.gymId;
  const outstanding = ledger.balances.find((b) => b.membershipId === task?.term.id)?.outstanding ?? 0;

  const sum = (of: (b: MemberPayments["balances"][number]) => number) => ledger.balances.reduce((n, b) => n + of(b), 0);

  function start(mode: Mode, term: MembershipView, id?: PaymentId) {
    open({ mode, term, id, key: crypto.randomUUID() as IdempotencyKey });
    report("");
    notify("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!task || busy) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "");
    const details = paymentDetails(form);
    const common = { membershipId: task.term.id, idempotencyKey: task.key };
    saving(true);
    const result = await deskAction(({ payments }) => {
      if (task.mode === "Reverse payment" && task.id)
        return payments.reverse(gym, { paymentId: task.id, reason, idempotencyKey: task.key });
      if (task.mode === "Waive") return payments.waive(gym, { ...common, amount: details.amount, reason });
      if (task.mode === "Refund") return payments.refund(gym, { ...common, ...details, reason });
      return payments.record(gym, { ...common, ...details, overpayReason: reason || null });
    });
    saving(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    open(undefined);
    notify("Payment history updated.");
    if (result.data.receiptNumber) show(result.data.id);
  }

  return (
    <>
      {message && (
        <p role="status" className="flex gap-2.5 rounded-[12px] bg-success-bg p-4 text-success">
          <NavIcon name="Confirm" /> {message}
        </p>
      )}
      <Stats
        values={{
          Due: { value: rupees(sum((b) => b.finalPrice)), note: "All memberships, final price" },
          Paid: { value: rupees(sum((b) => b.netPaid)), note: plural(ledger.payments.filter((p) => p.kind === "payment" && !p.reversedByPaymentId).length, "payment") },
          Outstanding: { value: rupees(sum((b) => b.outstanding)), note: sum((b) => b.outstanding) ? "To collect" : "Nothing to collect", tone: sum((b) => b.outstanding) ? "warning" : "success" },
        }}
      />
      {terms.length > 0 && (
        <Card name="Balances" subtitle="One balance per membership">
          <Table
            label="Balances"
            rows={terms.flatMap((term) => {
              const b = ledger.balances.find((item) => item.membershipId === term.id);
              return b ? [{ id: term.id, term, b }] : [];
            })}
            columns={[
              { name: "Membership", cell: ({ term, b }) => <><span className="block font-medium">{term.planSnapshot.name} · {displayDate(term.startDate)}</span><span className="text-xs text-fg-muted lg:hidden">Paid {rupees(b.netPaid)} · Outstanding {rupees(b.outstanding)}</span></> },
              { name: "Paid", from: "lg", end: true, cell: ({ b }) => <span className="text-adm-mono">{rupees(b.netPaid)}</span> },
              { name: "Outstanding", from: "lg", end: true, cell: ({ b }) => <span className={"text-adm-mono" + (b.outstanding ? " text-warning" : "")}>{rupees(b.outstanding)}</span> },
              {
                name: "Actions",
                end: true,
                cell: ({ term, b }) => (
                  <span className="flex flex-wrap justify-end gap-1.5">
                    {!term.cancelledAt && b.outstanding > 0 && <button className={smallPrimary} onClick={() => start("Record payment", term)}>Record payment</button>}
                    {gate.permissions.includes("payments.refund") && b.netPaid > 0 && <button className={small} onClick={() => start("Refund", term)}>Refund</button>}
                    {gate.permissions.includes("payments.waive") && b.outstanding > 0 && <button className={small} onClick={() => start("Waive", term)}>Waive</button>}
                  </span>
                ),
              },
            ]}
          />
        </Card>
      )}
      <Card name="Payments" subtitle="Offline payments recorded at the desk. Entries can’t be edited; mistakes are reversed with a reason.">
        <Table
          label="Payments"
          rows={ledger.payments}
          empty={<Empty name="No payments yet" text="Payments taken at the desk appear here with their receipts." />}
          columns={[
            { name: "Date", cell: (p) => <span className="whitespace-nowrap">{displayDate(p.paidOn)}</span> },
            { name: "Receipt", from: "md", cell: (p) => <span className="text-adm-mono">{p.receiptNumber ?? "—"}</span> },
            { name: "Kind", from: "md", cell: (p) => <Pill tone={p.reversedByPaymentId ? "danger" : p.kind === "payment" ? "neutral" : "warning"} dot><span className="capitalize">{p.reversedByPaymentId ? "Void" : p.kind}</span></Pill> },
            { name: "Method", from: "lg", cell: (p) => (p.method ? methodName(p.method) : "—") },
            { name: "Reference", from: "xl", cell: (p) => <span className="text-adm-mono wrap-anywhere">{p.reference ?? "—"}</span> },
            { name: "Amount", end: true, cell: (p) => <span className={"text-adm-mono whitespace-nowrap" + (p.reversedByPaymentId ? " line-through" : "")}>{(p.kind === "refund" || p.kind === "reversal" ? "−" : "") + rupees(p.amount)}</span> },
            { name: "Recorded by", from: "xl", cell: (p) => staff(p.recordedBy) },
            {
              name: "Actions",
              end: true,
              cell: (p) => {
                const term = terms.find((m) => m.id === p.membershipId);
                return (
                  <span className="flex flex-wrap justify-end gap-1.5">
                    {p.receiptNumber && <button className={small} aria-label={"Receipt " + p.receiptNumber} onClick={() => show(p.id)}>Receipt</button>}
                    {term && gate.permissions.includes("payments.reverse") && !p.reversedByPaymentId && p.kind !== "reversal" && <button className={small} onClick={() => start("Reverse payment", term, p.id)}>Reverse payment</button>}
                  </span>
                );
              },
            },
          ]}
        />
        <p className="text-xs text-fg-muted">No payment gateway: MuscleHub records money received in cash, UPI or bank transfer. It never collects payments online.</p>
      </Card>
      {receipt && <Receipt id={receipt} gym={gym} close={() => show(undefined)} />}
      {task && (
        <Overlay
          title={task.mode}
          drawer={task.mode !== "Reverse payment"}
          close={() => {
            if (!busy) open(undefined);
          }}
        >
          <form className="space-y-5 p-6" onSubmit={submit}>
            <div className="flex items-center justify-between gap-4 rounded-[12px] bg-bg-subtle p-4">
              <p><span className="block font-medium">{task.term.planSnapshot.name} · {rupees(task.term.finalPrice)}</span><span className="text-xs text-fg-muted">Paid {rupees(ledger.balances.find((b) => b.membershipId === task.term.id)?.netPaid ?? 0)} so far</span></p>
              <p className="text-end"><span className="block text-xs text-fg-muted">Outstanding</span><span className={"text-xl font-semibold" + (outstanding ? " text-danger" : "")}>{rupees(outstanding)}</span></p>
            </div>
            {task.mode === "Reverse payment" && <p>A reversal entry is added and the member’s balance goes back up. The original stays in history. If money was returned, record a refund instead.</p>}
            {task.mode === "Waive" ? (
              <Field title="Amount (₹)" name="amount" type="number" step="0.01" min="0.01" max={outstanding / 100} required />
            ) : (
              task.mode !== "Reverse payment" && <PaymentFields today={today} amount={task.mode === "Refund" ? 0 : outstanding} />
            )}
            {task.mode !== "Record payment" ? (
              <Field name="reason" title="Reason" required minLength={5} suggestions={task.mode === "Reverse payment" ? ["Recorded against the wrong member", "Wrong amount entered", "Recorded twice"] : undefined} />
            ) : (
              gate.permissions.includes("payments.overpay") && <Field name="reason" title="Reason for overpayment" />
            )}
            {error && (
              <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">
                {error}
              </p>
            )}
            <footer className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={busy} className={secondary} onClick={() => open(undefined)}>
                Cancel
              </button>
              <button disabled={busy} className={task.mode === "Reverse payment" ? danger : primary}>
                {busy ? "Saving…" : task.mode}
              </button>
            </footer>
          </form>
        </Overlay>
      )}
    </>
  );
}
