"use client";

import Link from "next/link";
import { useState } from "react";
import type { Gate } from "@/features/auth/components/SessionGate";
import { deskAction, useDiscounts, usePlans, usePreview } from "@/features/admin-members/data";
import type { DiscountInput } from "@/services/contracts/memberships";
import type { MembershipView } from "@/types/domain/memberships";
import type { DirectoryMember } from "@/services/contracts/members";
import type { IdempotencyKey, IsoDate, PlanId } from "@/types/primitives";
import { NavIcon } from "../../../_components/AdminNavList";
import { Avatar, Card, danger, Effect, Facts, Heading, link, Note, plural, Segmented, stack } from "../../desk";
import { displayDate, Field, inputStyle, Overlay, primary, secondary } from "../controls";
import { paymentDetails, PaymentFields } from "./payments";

export const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 }).format(amount / 100);
export const after = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10) as IsoDate;
const difference = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 86400000;
const reasons: Partial<Record<string, readonly string[]>> = {
  "Change plan": ["Member asked to move to another plan", "Moving to personal coaching", "Wrong plan was sold"],
  Freeze: ["Travelling for work", "Medical rest", "Visiting family"],
  Resume: ["Back from travel early", "Recovered early", "Pause booked by mistake"],
  Extend: ["Gym closed for maintenance", "Goodwill for the closure week"],
  "Cancel membership": ["Moving to another city", "Health reasons", "Not using the gym", "Price"],
};
export type Operation = "Assign membership" | "Renew" | "Change plan" | "Freeze" | "Resume" | "Extend" | "Cancel membership";
export interface Props {
  gate: Gate;
  row: DirectoryMember;
  term?: MembershipView;
  today: IsoDate;
  operation: Operation;
  outstanding: number;
  /** `pay` opens Record payment for what was just sold. */
  finish: (message?: string, pay?: boolean) => void;
}

export function Sale({ gate, row, term, today, operation, outstanding, finish }: Props) {
  const gym = gate.session.gymId;
  const plans = usePlans(gym);
  const renew = operation === "Renew";
  const change = operation === "Change plan" && term;
  const [planId, choose] = useState<PlanId | undefined>(renew ? term?.planId : undefined);
  const [date, setDate] = useState<string>(today);
  const [kind, setKind] = useState("");
  const [amount, setAmount] = useState("");
  const [why, setWhy] = useState("");
  const [reason, setReason] = useState("");
  const [pay, setPay] = useState(false);
  const [error, report] = useState("");
  const [busy, saving] = useState(false);
  const [sold, sell] = useState<{ name: string; from: string; to: string; due: number }>();
  const [key] = useState(() => crypto.randomUUID() as IdempotencyKey);
  const discounts = useDiscounts(gym, planId);
  const presets = discounts.status === "ready" ? discounts.data.filter((p) => p.isActive) : [];
  const preset = presets.find((p) => p.id === kind);
  const discount: DiscountInput | null = preset
    ? { type: "preset", presetId: preset.id }
    : kind === "custom"
      ? { type: "custom", kind: "amount", value: Math.round(Number(amount) * 100), reason: why }
      : null;
  const startDate = renew ? null : (date as IsoDate);
  const terms =
    planId && date
      ? change
        ? { membershipId: change.id, expectedEnd: change.effectiveEndDate, endOn: date as IsoDate, planId, discount }
        : { memberId: row.id, planId, startDate, discount }
      : null;
  const preview = usePreview(gym, terms);
  const quote = preview.status === "ready" ? preview.data : undefined;
  const owner = gate.session.staffRoles.includes("owner");
  const options = plans.status === "ready" ? plans.data.filter((p) => p.isActive) : [];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!terms || !quote || busy) return;
    const form = new FormData(event.currentTarget);
    saving(true);
    const result = await deskAction(({ memberships }) => {
      if (terms.endOn !== undefined) return memberships.changePlan(gym, { ...terms, reason, expectedPrice: quote.finalPrice });
      const sale = { ...terms, initialPayment: pay ? paymentDetails(form) : null, idempotencyKey: key };
      return renew ? memberships.renew(gym, sale) : memberships.sell(gym, { ...sale, startDate: date as IsoDate });
    });
    saving(false);
    if (!result.ok) report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    else if (!change && !renew && !pay && quote.finalPrice)
      sell({ name: quote.planSnapshot.name, from: quote.startDate, to: quote.endDate, due: quote.finalPrice });
    else finish(change ? "Plan changed." : renew ? "Membership renewed." : "Membership assigned.");
  }

  const field = (part: string) => (preview.status === "error" ? preview.failure.fieldErrors?.[part] : undefined);
  const same = change && planId === change.planId;
  const facts = term && (
    <Facts
      values={{
        "Current plan": term.planSnapshot.name,
        Term: displayDate(term.startDate) + " – " + displayDate(term.effectiveEndDate),
        "Price · outstanding": money(term.finalPrice) + " · " + money(outstanding),
      }}
    />
  );
  const money2 = (amount: number) => (amount > 0 ? "+" : "") + money(amount);
  const planPicker = (
    <>
      {plans.status === "loading" && <p role="status">Loading plans…</p>}
      {plans.status === "error" && (
        <button type="button" className={secondary} onClick={plans.retry}>
          Retry plans
        </button>
      )}
      {plans.status === "ready" && !options.length && <p>No active plans.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={p.price === null}
            aria-pressed={p.id === planId}
            className="rounded-[14px] border border-border p-4 text-start hover:bg-bg-subtle focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-accent aria-pressed:bg-(--admin-selected) disabled:opacity-60"
            onClick={() => {
              choose(p.id);
              setKind("");
              report("");
            }}
          >
            <span className="text-xs text-fg-muted">{p.name}</span>
            <span className="mt-1 block text-xl font-semibold">{p.price === null ? "No price set" : money(p.price)}</span>
            <span className="mt-1 block text-xs text-fg-muted">
              {plural(p.durationValue, p.durationUnit)} · {p.maxFreezeDays ? p.maxFreezeDays + " freeze days" : "no freeze"}
            </span>
          </button>
        ))}
      </div>
      {same && <p role="alert" className="text-xs text-danger">{row.fullName.split(" ")[0]} is already on {change.planSnapshot.name}. Choose a different plan. To add time on the same plan, renew it or extend it.</p>}
    </>
  );
  const dateField = !renew && (
    <Field
      title={change ? "End current plan on" : "Starts on"}
      type="date"
      required
      min={change ? change.startDate : owner ? undefined : after(today, -7)}
      max={change ? change.effectiveEndDate : after(today, 90)}
      value={date}
      hint={change ? "Between " + displayDate(change.startDate) + " and " + displayDate(change.effectiveEndDate) + "." : owner ? "Up to 90 days ahead. Backdating is owner-only." : "From 7 days back to 90 days ahead."}
      error={field(change ? "endOn" : "startDate")}
      onChange={(e) => setDate(e.target.value)}
    />
  );
  const discountFields = (
    <>
      <label className="block space-y-1.5 text-xs text-fg-muted">
        <span className="block font-medium">Discount</span>
        <select className={inputStyle} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">None</option>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          {owner && <option value="custom">Custom discount</option>}
        </select>
      </label>
      {discounts.status === "error" && (
        <button type="button" className={secondary} onClick={discounts.retry}>
          Retry discounts
        </button>
      )}
      {kind === "custom" && (
        <>
          <Field title="Discount (₹)" type="number" required min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Field title="Discount reason" required minLength={5} maxLength={200} value={why} onChange={(e) => setWhy(e.target.value)} />
        </>
      )}
    </>
  );
  const summary = !terms ? (
    <p className="text-fg-muted">Choose a plan{renew ? "" : " and a date"} to see the total.</p>
  ) : preview.status === "error" ? (
    <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">
      {Object.values(preview.failure.fieldErrors ?? {}).join(" ") ||
        (renew && preview.failure.code === "VALIDATION" ? "A renewal is already queued, and the next one would start more than 90 days from now. Renew again closer to that date." : preview.failure.message)}
    </p>
  ) : quote ? (
    <Effect
      values={
        change
          ? {
              "Remaining validity": difference(date, change.effectiveEndDate) + " days surrendered",
              "New plan": change.planSnapshot.name + " → " + quote.planSnapshot.name,
              "New dates": displayDate(quote.startDate) + " – " + displayDate(quote.endDate),
              "Total due": money(quote.finalPrice),
              "Price difference": money2(quote.finalPrice - change.finalPrice) + " (reference only)",
            }
          : {
              [renew ? "Next term" : "Term"]: displayDate(quote.startDate) + " – " + displayDate(quote.endDate),
              Plan: quote.planSnapshot.name,
              Freeze: quote.planSnapshot.maxFreezeDays ? quote.planSnapshot.maxFreezeDays + " days · " + quote.planSnapshot.maxFreezeCount + " allowed" : "Not included",
              "Plan price": money(quote.listPrice),
              Discount: quote.discountAmount ? "−" + money(quote.discountAmount) : "None",
              "Total due": <span className="text-adm-section">{money(quote.finalPrice)}</span>,
              ...(renew && { "Queued as": quote.startDate > today ? "Upcoming" : "Active" }),
            }
      }
    />
  ) : (
    <p role="status">Calculating…</p>
  );
  const payment = (
    <>
      <Segmented label="Payment" items={["Pay now", "Pay later"]} selected={pay ? "Pay now" : "Pay later"} choose={(v) => setPay(v === "Pay now")} />
      {pay ? (
        <PaymentFields key={quote?.finalPrice} today={today} amount={quote?.finalPrice ?? 0} />
      ) : (
        <p className="text-xs text-fg-muted">Pay later leaves a balance due. The membership is still valid from its start date.</p>
      )}
    </>
  );
  const failed = error && (
    <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">
      {error}
    </p>
  );
  const actions = (
    <>
      <button type="button" className={secondary} disabled={busy} onClick={() => finish()}>
        Cancel
      </button>
      <button className={primary} disabled={!quote || busy || !!same || (!!change && reason.trim().length < 5)}>
        <NavIcon name={change ? "Icon6" : renew ? "DeskRenew" : "Confirm"} />
        {busy ? "Saving…" : pay ? "Confirm & record payment" : operation}
      </button>
    </>
  );

  if (sold)
    return (
      <Overlay mark title={sold.name + " sold to " + row.fullName} close={() => finish("Membership assigned.")}>
        <div className="space-y-5 px-6 pb-6">
          <p className="text-fg-muted">
            Valid {displayDate(sold.from)} – {displayDate(sold.to)}. {money(sold.due)} due. Record the payment now or leave it as a balance.
          </p>
          <footer className="flex flex-wrap justify-end gap-2.5">
            <button className={secondary} onClick={() => finish("Membership assigned.")}>Done</button>
            <button className={primary} onClick={() => finish("Membership assigned.", true)}>
              <NavIcon name="DeskRecord" /> Record payment
            </button>
          </footer>
        </div>
      </Overlay>
    );
  return renew || change ? (
    <Overlay
      title={renew ? "Renew membership" : "Change " + row.fullName.split(" ")[0] + "’s plan"}
      subtitle={renew ? row.fullName + " · " + row.memberCode : "Owner only · the current plan ends, the new plan starts the next day"}
      close={() => {
        if (!busy) finish();
      }}
    >
      <form className="space-y-4 p-6 text-adm-body" onSubmit={submit}>
        {facts}
        {dateField}
        <h3 className="text-xs font-medium text-fg-muted">{change ? "New plan" : "Plan"}</h3>
        {planPicker}
        {discountFields}
        {change && <Field title="Reason" required minLength={5} maxLength={200} value={reason} suggestions={reasons["Change plan"]} onChange={(e) => setReason(e.target.value)} />}
        {summary}
        {change ? <Note>No automatic proration. Nothing is charged or refunded here: record any payment or refund in Payments. History shows one “Plan changed” event.</Note> : payment}
        {failed}
        <footer className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">{actions}</footer>
      </form>
    </Overlay>
  ) : (
    <form className={stack} onSubmit={submit}>
      <Heading name="Assign membership" subtitle="Choose a plan for the member, then record the payment received at the desk." />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <Card name="1 · Member">
            <div className="flex items-center gap-3">
              <Avatar name={row.fullName} />
              <span className="min-w-0"><span className="block font-medium">{row.fullName}</span><span className="block text-xs text-fg-muted">{row.memberCode} · {term ? term.planSnapshot.name : "no membership yet"}</span></span>
              <Link href="/admin/memberships?sell=1" className={link + " ms-auto"}>Change</Link>
            </div>
          </Card>
          <Card name="2 · Plan">{planPicker}</Card>
          <Card name="3 · Start date">
            <div className="grid gap-4 sm:grid-cols-2">
              {dateField}
              <Field title="Ends on" value={quote ? displayDate(quote.endDate) : "—"} disabled hint="Calculated from the plan duration." />
            </div>
          </Card>
          <Card name="4 · Price"><div className="grid gap-4 sm:grid-cols-2">{discountFields}</div></Card>
        </div>
        <div className="min-w-0 space-y-5">
          <Card name="Summary">{summary}</Card>
          <Card name="Payment">{payment}</Card>
        </div>
      </div>
      {failed}
      <footer className="flex flex-wrap items-center justify-end gap-2.5 rounded-[20px] border border-border bg-surface p-5 shadow-md">{actions}</footer>
    </form>
  );
}

export function Adjustment({ gate, row, term, today, operation, outstanding, finish }: Props) {
  const [error, report] = useState("");
  const [busy, saving] = useState(false);
  const [from, setFrom] = useState<string>(today);
  const [chosenEnd, setTo] = useState<string>();
  const [days, setDays] = useState("");
  if (!term) return null;
  const gym = gate.session.gymId;
  const membershipId = term.id;
  const activeFreeze = term.adjustments.find(
    (a) =>
      a.kind === "freeze" &&
      a.freezeStart &&
      a.freezeEnd &&
      a.freezeStart <= today &&
      a.freezeEnd >= today &&
      !term.adjustments.some((r) => r.relatedAdjustmentId === a.id && r.kind === "freeze_end_early"),
  );
  const resume = operation === "Resume";
  const earliest = activeFreeze?.freezeStart ?? today;
  const latest = activeFreeze?.freezeEnd ? after(activeFreeze.freezeEnd, -1) : today;
  const unavailable = resume && (!activeFreeze || earliest > latest);
  const to = chosenEnd ?? (resume && earliest < today ? after(today, -1) : resume ? earliest : today);
  const cancel = operation === "Cancel membership";
  const delta =
    operation === "Extend"
      ? Number(days)
      : operation === "Freeze"
        ? difference(from, to) + 1
        : activeFreeze?.freezeEnd
          ? difference(activeFreeze.freezeEnd, to)
          : 0;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const reason = String(data.get("reason")).trim();
    if (cancel && String(data.get("code")).trim().toUpperCase() !== row.memberCode)
      return report("Type " + row.memberCode + " to confirm.");
    saving(true);
    const result = await deskAction(({ memberships }) => {
      if (cancel) return memberships.cancel(gym, { membershipId, reason });
      if (operation === "Extend") return memberships.extend(gym, { membershipId, days: Number(days), reason });
      if (operation === "Resume" && activeFreeze)
        return memberships.endFreezeEarly(gym, { adjustmentId: activeFreeze.id, endOn: to as IsoDate, reason });
      return memberships.freeze(gym, {
        membershipId,
        startDate: from as IsoDate,
        endDate: to as IsoDate,
        overrideLimits: data.has("override"),
        reason,
      });
    });
    saving(false);
    if (!result.ok) report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    else finish("Membership updated.");
  }
  const first = row.fullName.split(" ")[0];
  const legal = Number.isFinite(delta) && Math.abs(delta) <= 3650;
  const daysLeft = term.planSnapshot.maxFreezeDays - term.freezeDaysUsed;
  return (
    <Overlay
      title={cancel ? "Cancel " + first + "’s membership?" : operation === "Freeze" ? "Freeze membership" : operation + " " + first + "’s membership"}
      subtitle={operation === "Freeze" ? row.fullName + " · " + term.planSnapshot.name : term.planSnapshot.name + (resume ? "" : " · owner only")}
      close={() => {
        if (!busy) finish();
      }}
    >
      <form className="space-y-4 p-6" onSubmit={submit}>
        {operation === "Freeze" && (
          <>
            <Facts
              values={{
                "Freeze days left": daysLeft + " of " + term.planSnapshot.maxFreezeDays,
                "Freezes left": term.planSnapshot.maxFreezeCount - term.freezeCountUsed + " of " + term.planSnapshot.maxFreezeCount,
                "This freeze": legal && delta > 0 ? plural(delta, "day") : "—",
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field title="From" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
              <Field title="To" type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} hint={legal && delta > 0 ? plural(delta, "day") : undefined} />
            </div>
            {gate.permissions.includes("memberships.freeze_override_limits") && (
              <label className="flex min-h-10 items-center gap-2.5">
                <input type="checkbox" name="override" className="size-4.5 accent-accent" /> Override freeze limits
              </label>
            )}
          </>
        )}
        {unavailable && <Note>There is no active pause that can be shortened. At least one paused day is required.</Note>}
        {resume && !unavailable && (
          <>
            <Facts
              values={{
                Paused: plural(difference(activeFreeze!.freezeStart!, activeFreeze!.freezeEnd!) + 1, "day") + " booked",
                Used: plural(difference(activeFreeze!.freezeStart!, to) + 1, "day"),
                Returned: plural(-delta, "day"),
              }}
            />
            <Field min={earliest} max={latest} title="Last paused day" type="date" required value={to} onChange={(e) => setTo(e.target.value)} hint="Check-in works from the next day." />
          </>
        )}
        {operation === "Extend" && (
          <Field title="Days to add" type="number" min={1} max={365} required value={days} onChange={(e) => setDays(e.target.value)} hint="1–365 days" />
        )}
        {cancel && <Facts values={{ "Current plan": term.planSnapshot.name, Term: displayDate(term.startDate) + " – " + displayDate(term.effectiveEndDate), "Price · outstanding": money(term.finalPrice) + " · " + money(outstanding) }} />}
        <Field title="Reason" name="reason" required minLength={5} maxLength={200} suggestions={reasons[operation]} />
        {cancel ? (
          <>
            <Field title={"Type " + row.memberCode + " to confirm"} name="code" required autoComplete="off" hint="This can’t be undone. Assign a new membership if needed." />
            <Note>The membership ends today and history is kept. {first}’s account stays active. Refunds are recorded separately in Payments.</Note>
          </>
        ) : (
          legal &&
          !unavailable && (
            <>
              <Effect
                values={{
                  "End date": displayDate(term.effectiveEndDate) + " → " + displayDate(after(term.effectiveEndDate, delta)),
                  ...(resume && { "Freeze days left": daysLeft + " → " + (daysLeft - delta) + " of " + term.planSnapshot.maxFreezeDays }),
                }}
              />
              <Note>
                {operation === "Freeze" ? "Check-in is blocked while frozen." : resume ? "Unused days go back to the allowance. Any queued renewal moves back by the same days." : "Any queued renewal moves by the same days."} Logged with your name and reason.
              </Note>
            </>
          )
        )}
        {error && (
          <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">
            {error}
          </p>
        )}
        <footer className="flex flex-wrap justify-end gap-2">
          <button className={secondary} disabled={busy} type="button" onClick={() => finish()}>
            {cancel ? "Keep membership" : "Cancel"}
          </button>
          <button className={cancel ? danger : primary} disabled={busy || unavailable}>
            {busy ? "Saving…" : operation}
          </button>
        </footer>
      </form>
    </Overlay>
  );
}
