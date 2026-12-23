"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { expenseAction, useExpenses } from "@/features/admin-desk/data";
import { addDays } from "@/lib/iso-date";
import type { Expense, ExpenseCategory } from "@/types/domain/expenses";
import { paymentMethods } from "@/types/enums";
import type { IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Bars, Meter } from "../charts";
import { Back, Card, chip, danger, Details, Empty, Heading, link, Note, Pending, Person, Pill, plural, Saved, Search, Segmented, small, stack, Stats, Table, time, Workspace, type Desk } from "../desk";
import { Actions, Area, displayDate, Field, inputStyle, Overlay, primary, secondary, Select, Toggle } from "../members/controls";
import { methodName } from "../members/profile/payments";
import { money } from "../members/profile/terms";
import { monthName, rangeFor, RangePicker, type Range } from "../ranges";
import { Export } from "../reports/export";

export default function Expenses() {
  return <Workspace>{(desk) => <Suspense><Book {...desk} /></Suspense>}</Workspace>;
}

type Modal = "Add expense" | "Categories" | "Expense details" | "Edit expense" | "Void expense";
const sum = (rows: Expense[]) => rows.reduce((n, e) => n + (e.voidedAt ? 0 : e.amount), 0);

/** The last six month keys, oldest first. */
function months(today: IsoDate) {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(year, month - 6 + i, 1)).toISOString().slice(0, 7));
}

function Book({ gate, today }: Desk) {
  const history = useSearchParams().get("view") === "history";
  const router = useRouter();
  const [range, set] = useState<Range>(() => rangeFor("MTD", today));
  const [category, filter] = useState("");
  const [method, choose] = useState("");
  const [term, search] = useState("");
  const [modal, open] = useState<Modal>();
  const [selected, pick] = useState<Expense>();
  const [message, notify] = useState("");
  const keys = months(today);
  const query = useExpenses(gate, history ? range.from : ((keys[0] + "-01") as IsoDate), history ? range.to : today);
  const add = <button className={primary} onClick={() => { notify(""); open("Add expense"); }}><NavIcon name="Plus" /> Add expense</button>;
  const ready = query.status === "ready" ? query.data : null;
  const categories = ready?.categories ?? [];
  const name = (e: Expense) => categories.find((c) => c.id === e.categoryId)?.name ?? "Uncategorised";
  const view = (e: Expense) => { pick(e); notify(""); open("Expense details"); };
  const list = (rows: Expense[], size: number) => (
    <Table
      key={[range.from, range.to, category, method, term].join()}
      label="Expenses"
      size={size}
      rows={rows}
      open={view}
      openLabel="View expense"
      empty={<Empty name="No expenses in this period" text="Add the first one, or choose a wider period." />}
      columns={[
        { name: "Date", from: "md", cell: (e) => <span className="whitespace-nowrap">{displayDate(e.spentOn)}</span> },
        { name: "Category", from: "lg", cell: (e) => <Pill>{name(e)}</Pill> },
        { name: "Paid for", cell: (e) => <Person avatar={false} name={e.vendor ?? name(e)} note={<span className="md:hidden">{[name(e), methodName(e.method), displayDate(e.spentOn).slice(0, -5)].join(" · ")}</span>} /> },
        { name: "Method", from: "lg", cell: (e) => methodName(e.method) },
        { name: "Recorded by", from: "xl", cell: (e) => <span className="text-fg-muted">{e.recordedBy === gate.session.userId ? "You" : "Another owner"}</span> },
        { name: "Amount", end: true, cell: (e) => <span className="inline-flex flex-col items-end gap-1"><span className={cn("text-adm-mono whitespace-nowrap", e.voidedAt && "text-fg-muted line-through")}>{money(e.amount)}</span>{e.voidedAt && <Pill tone="danger">Voided</Pill>}</span> },
      ]}
    />
  );
  return (
    <section className={stack}>
      {history && <Back href="/admin/expenses">Expenses</Back>}
      {history ? (
        <Heading name="Expense history" subtitle="All recorded expenses. Voided entries stay here and don’t count.">
          {ready && <Export gate={gate} label="Export CSV" period={displayDate(range.from) + " – " + displayDate(range.to)} sheets={[{ name: "Expenses", totals: [["Spent INR", sum(ready.entries) / 100], ["Entries", ready.entries.filter((e) => !e.voidedAt).length]], rows: [["Date", "Category", "Paid for", "Method", "Reference", "Amount INR", "Status"], ...ready.entries.map((e) => [e.spentOn, name(e), e.vendor, e.method, e.reference, e.amount / 100, e.voidedAt ? "Voided" : "Recorded"])] }]} />}
          {add}
        </Heading>
      ) : (
        <Heading name="Expenses" subtitle="Money the gym spends. Owner only.">
          <button className={secondary} onClick={() => router.push("/admin/expenses?view=history")}><NavIcon name="Icon14" /> History</button>
          <button className={secondary} onClick={() => open("Categories")}><NavIcon name="Icon15" /> Categories</button>
          {add}
        </Heading>
      )}
      <Saved text={message} />
      {!ready ? <Pending query={query} title="Expenses" /> : history ? (
        <>
          <div className="flex flex-wrap items-center gap-2.5">
            <Search label="Search expenses" placeholder="Search what it was paid for" value={term} change={search} />
            <RangePicker range={range} today={today} change={set} />
            <select aria-label="Filter category" className={cn(chip, category && "border-accent-text bg-(--admin-selected)")} value={category} onChange={(e) => filter(e.target.value)}>
              <option value="">Category: All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select aria-label="Filter method" className={cn(chip, method && "border-accent-text bg-(--admin-selected)")} value={method} onChange={(e) => choose(e.target.value)}>
              <option value="">Method: All</option>
              {paymentMethods.map((m) => <option key={m} value={m}>{methodName(m)}</option>)}
            </select>
          </div>
          {(() => {
            const text = term.trim().toLowerCase();
            const rows = ready.entries.filter((e) => (!method || method === e.method) && (!category || category === e.categoryId) && [e.vendor, e.notes, e.reference, name(e)].some((v) => v?.toLowerCase().includes(text)));
            return (
              <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
                {list(rows, 10)}
                <p className="flex flex-wrap justify-between gap-2 border-t border-border pt-4"><span className="text-xs text-fg-muted">{plural(rows.length, "entry", "entries")}{rows.some((e) => e.voidedAt) && " · voided entries excluded from the total"}</span><strong className="font-semibold">Total shown: {money(sum(rows))}</strong></p>
              </div>
            );
          })()}
        </>
      ) : (
        <Month today={today} keys={keys} entries={ready.entries} categories={categories} list={list} />
      )}
      {!history && <Note>Expenses are separate from Payments: payments are money received from members, expenses are money the gym spends. No accounting, tax or bank integration in this phase.</Note>}
      {modal && ready && <Editor key={modal + (selected?.id ?? "")} gate={gate} today={today} modal={modal} expense={selected} categories={categories} open={open} close={(text) => { open(undefined); pick(undefined); if (text) notify(text); }} />}
    </section>
  );
}

function Month({ today, keys, entries, categories, list }: { today: IsoDate; keys: string[]; entries: Expense[]; categories: ExpenseCategory[]; list: (rows: Expense[], size: number) => React.ReactNode }) {
  const inMonth = (key: string) => entries.filter((e) => e.spentOn.startsWith(key));
  const current = inMonth(keys[5]!);
  const total = sum(current);
  const totals = categories.map((c) => ({ ...c, total: sum(current.filter((e) => e.categoryId === c.id)) })).filter((c) => c.total).sort((a, b) => b.total - a.total);
  const count = current.filter((e) => !e.voidedAt).length;
  return (
    <>
      <Stats
        values={{
          "Spent this month": { value: money(total), icon: "Icon9", note: "1–" + Number(today.slice(8)) + " " + monthName(keys[5]!), tone: "neutral" },
          "Last month": { value: money(sum(inMonth(keys[4]!))), icon: "Icon7", note: monthName(keys[4]!, true), tone: "neutral" },
          "Largest category": { value: totals[0]?.name ?? "—", icon: "Icon10", note: totals[0] ? money(totals[0].total) + " · " + Math.round((totals[0].total / total) * 100) + "%" : "Nothing spent yet", tone: "neutral" },
          "Entries this month": { value: count, icon: "Icon14", note: current.length - count ? plural(current.length - count, "voided", "voided") : "None voided", tone: "neutral" },
        }}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
        <Card name="Monthly expense summary" subtitle={"Last 6 months · " + monthName(keys[5]!, true) + " is month to date"}>
          <Bars every caption="Expenses per month" points={keys.map((k) => ({ label: monthName(k), value: sum(inMonth(k)), text: money(sum(inMonth(k))) }))} />
        </Card>
        <Card name="By category" subtitle={monthName(keys[5]!, true) + ", month to date"}>
          {totals.length ? totals.map((c) => <div key={c.id} className="space-y-1.5"><p className="flex justify-between gap-3"><span>{c.name}</span><span className="font-medium tabular-nums">{money(c.total)}</span></p><Meter label={c.name} value={c.total} max={total} /></div>) : <Empty name="Nothing spent yet this month" />}
        </Card>
      </div>
      <Card name="Recent expenses" subtitle="Newest first" action={<Link className={link} href="/admin/expenses?view=history">View all</Link>}>{list(entries.slice(0, 5), 5)}</Card>
    </>
  );
}

function Editor({ gate, today, modal, expense, categories, open, close }: Pick<Desk, "gate" | "today"> & { modal: Modal; expense?: Expense; categories: ExpenseCategory[]; open: (modal: Modal) => void; close: (text?: string) => void }) {
  const gym = gate.session.gymId;
  const [method, choose] = useState(expense?.method ?? "cash");
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const name = categories.find((c) => c.id === expense?.categoryId)?.name;
  async function save(form: FormData) {
    const reason = String(form.get("reason") ?? "");
    const voiding = modal === "Void expense";
    const { expenseSchema } = await import("@/services/contracts/expenses");
    const parsed = expenseSchema.safeParse({ ...Object.fromEntries(form), method, amount: Math.round(Number(form.get("amount")) * 100) });
    if (!voiding && !parsed.success) return report(parsed.error.issues[0]!.message);
    wait(true);
    const result = await expenseAction((api) => {
      if (voiding && expense) return api.void(gym, { expenseId: expense.id, reason });
      return expense ? api.update(gym, { expenseId: expense.id, expense: parsed.data!, reason }) : api.record(gym, parsed.data!);
    });
    wait(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    close(voiding ? "Expense voided." : expense ? "Expense updated." : "Expense saved.");
  }
  async function saveCategory(form: HTMLFormElement, current?: ExpenseCategory) {
    const data = new FormData(form);
    wait(true);
    const result = await expenseAction((api) => api.saveCategory(gym, { name: String(data.get("name")), isActive: !current || data.has("active"), id: current?.id }));
    wait(false);
    if (!result.ok) return report(result.fieldErrors?.name ?? result.message);
    report("");
    if (!current) form.reset();
  }
  const shell = { drawer: modal !== "Void expense", close: busy ? undefined : () => close() };
  if (modal === "Categories")
    return (
      <Overlay title="Categories" subtitle="Inactive categories stay on past expenses" {...shell}>
        <div className="flex-1 space-y-4 p-6">
          {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
          <form className="flex gap-2.5" onSubmit={(e) => { e.preventDefault(); void saveCategory(e.currentTarget); }}>
            <input className={inputStyle} required minLength={2} maxLength={60} name="name" aria-label="New category" placeholder="New category" />
            <button className={primary} disabled={busy}>Add</button>
          </form>
          <ul className="divide-y divide-border rounded-[18px] border border-border">
            {categories.map((c) => (
              <li key={c.id} className="p-3">
                <form className="flex flex-wrap items-center gap-2.5" onSubmit={(e) => { e.preventDefault(); void saveCategory(e.currentTarget, c); }}>
                  <input className={cn(inputStyle, "flex-1 basis-40")} required minLength={2} maxLength={60} name="name" aria-label={c.name} defaultValue={c.name} />
                  <Toggle title="Active" name="active" aria-label={c.name + " active"} defaultChecked={c.isActive} />
                  <button className={small} disabled={busy}>Save</button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      </Overlay>
    );
  if (modal === "Expense details" && expense)
    return (
      <Overlay title={expense.vendor ?? name ?? "Expense"} subtitle={name + " · " + money(expense.amount)} {...shell}>
        <div className="flex flex-1 flex-col gap-4 p-6">
          <p className="flex items-center justify-between gap-3"><span className="text-[28px] font-semibold tabular-nums">{money(expense.amount)}</span><Pill tone={expense.voidedAt ? "danger" : "neutral"} dot={!!expense.voidedAt}>{expense.voidedAt ? "Voided" : name}</Pill></p>
          <Details values={{ Date: displayDate(expense.spentOn), "Payment method": methodName(expense.method), Reference: expense.reference ?? "—", Notes: expense.notes ?? "—", "Recorded by": expense.recordedBy === gate.session.userId ? "You" : "Another owner", "Recorded at": displayDate(expense.createdAt) + ", " + time(expense.createdAt) }} />
          {expense.voidedAt ? <Note tone="danger">Voided · {expense.voidReason}</Note> : <Note>Edits keep the original in Audit history.</Note>}
          <footer className="mt-auto flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
            <Link className={cn(link, "me-auto")} href="/admin/audit">View in audit history</Link>
            {!expense.voidedAt && <button className={secondary} onClick={() => open("Void expense")}>Void expense</button>}
            {!expense.voidedAt && <button className={primary} onClick={() => open("Edit expense")}><NavIcon name="DeskEdit" /> Edit</button>}
          </footer>
        </div>
      </Overlay>
    );
  return (
    <Overlay title={modal === "Void expense" ? "Void this expense?" : modal} subtitle={modal === "Add expense" ? "Money the gym spent" : [expense?.vendor ?? name, expense && money(expense.amount)].filter(Boolean).join(" · ")} {...shell}>
      <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
        {modal === "Void expense" ? (
          <p>The entry leaves every total but stays in history with your reason. This can’t be undone.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field title="Date" name="spentOn" type="date" min={addDays(today, -400)} max={today} required defaultValue={expense?.spentOn ?? today} />
              <Field title="Amount (₹)" type="number" name="amount" step="0.01" min="0.01" inputMode="decimal" required defaultValue={expense && expense.amount / 100} />
            </div>
            <Select title="Category" name="categoryId" required defaultValue={expense?.categoryId}>
              {categories.filter((c) => c.isActive || c.id === expense?.categoryId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Field title="Paid for" name="vendor" placeholder="e.g. Electricity bill, November" defaultValue={expense?.vendor ?? ""} />
            <div className="space-y-1.5"><p className="text-xs font-medium text-fg-muted">Payment method</p><Segmented label="Payment method" items={paymentMethods.map(methodName)} selected={methodName(method)} choose={(v) => choose(paymentMethods.find((m) => methodName(m) === v) ?? "cash")} /></div>
            <Field title="Reference (optional)" name="reference" hint="Bank or UPI reference, if any" defaultValue={expense?.reference ?? ""} />
            <Area title="Notes (optional)" name="notes" defaultValue={expense?.notes ?? ""} />
          </>
        )}
        {expense && <Field title="Reason" name="reason" required minLength={5} maxLength={300} hint="Kept in Audit history" />}
        <Actions error={error} busy={busy} cancel={() => close()}>
          <button disabled={busy} className={modal === "Void expense" ? danger : primary}>{busy ? "Saving…" : modal === "Void expense" ? "Confirm void" : "Save expense"}</button>
        </Actions>
      </form>
    </Overlay>
  );
}
