"use client";

import Link from "next/link";
import { useState } from "react";
import { useDiscounts, usePlans } from "@/features/admin-members/data";
import { planAction } from "@/features/admin-desk/data";
import { usePlanPerformance } from "@/features/admin-reports/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { addDays } from "@/lib/iso-date";
import type { MembershipPlan, PlanDiscount } from "@/types/domain/memberships";
import type { GymId, IsoDate } from "@/types/primitives";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Card, danger, Effect, Empty, Heading, Note, Pending, Pill, plural, Segmented, small, stack, Stats, Workspace } from "../desk";
import { displayDate, Field, inputStyle, Overlay, panel, primary, secondary, Toggle } from "../members/controls";
import { money } from "../members/profile/terms";

export default function CataloguePage() {
  return <Workspace>{({ gate, today }) => <Catalogue gate={gate} today={today} />}</Workspace>;
}

const discountText = (d: PlanDiscount) => (d.kind === "percent" ? d.value + "%" : money(d.value));
const length = (p: Pick<MembershipPlan, "durationValue" | "durationUnit">) => plural(p.durationValue, p.durationUnit);
const freeze = (p: Pick<MembershipPlan, "maxFreezeDays" | "maxFreezeCount">) => (p.maxFreezeDays ? p.maxFreezeDays + " days · " + plural(p.maxFreezeCount, "freeze") : "No freeze");
const price = (p: MembershipPlan) => (p.price === null ? "Ask at reception" : money(p.price));

/** Same end-date rule as a sale (A-01), for the preview only. */
function endOf(start: IsoDate, unit: string, value: number) {
  if (unit === "day") return addDays(start, value - 1);
  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + value + 1, 0)).getUTCDate();
  return addDays(new Date(Date.UTC(y, m - 1 + value, Math.min(d, last))).toISOString().slice(0, 10) as IsoDate, -1);
}

type View = { mode: "list" } | { mode: "form"; plan?: MembershipPlan } | { mode: "detail"; id: string };

function Catalogue({ gate, today }: { gate: Gate; today: IsoDate }) {
  const gym = gate.session.gymId;
  const plans = usePlans(gym);
  const usage = usePlanPerformance(gate, { from: (today.slice(0, 4) + "-01-01") as IsoDate, to: today });
  const [tab, select] = useState("Active");
  const [view, go] = useState<View>({ mode: "list" });
  const [toggling, confirm] = useState<MembershipPlan>();
  const [discounts, edit] = useState<MembershipPlan>();
  const [message, notify] = useState("");
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  async function toggle(plan: MembershipPlan) {
    wait(true);
    const result = await planAction((api) => api.setActive(gym, { planId: plan.id, isActive: !plan.isActive }));
    wait(false);
    if (!result.ok) return report(result.message);
    confirm(undefined);
    notify(plan.name + (plan.isActive ? " deactivated. Current members keep it until it ends." : " is on sale again."));
  }
  if (plans.status !== "ready") return <><Heading name="Plans catalogue" label="Plans catalogue" /><Pending query={plans} title="Plans" tiles={false} /></>;
  const all = plans.data;
  const stats = (id: string) => (usage.status === "ready" ? usage.data.plans.find((p) => p.planId === id) : undefined);
  const rows = tab === "All" ? all : all.filter((p) => p.isActive === (tab === "Active"));
  const plan = view.mode === "detail" ? all.find((p) => p.id === view.id) : undefined;
  const dialogs = (
    <>
      {discounts && <Discounts gym={gym} plan={discounts} close={() => edit(undefined)} />}
      {toggling && (
        <Overlay title={(toggling.isActive ? "Deactivate " : "Activate ") + toggling.name + "?"} subtitle="Owner only" close={busy ? undefined : () => { confirm(undefined); report(""); }}>
          <div className="space-y-4 p-6">
            <p>
              {toggling.isActive
                ? "Staff can’t sell it after this. " + (stats(toggling.id)?.active ? "The " + plural(stats(toggling.id)!.active, "member") + " on it keep their memberships until they end, and they can renew onto another plan." : "No current members are on it.")
                : "Staff can sell this plan again. Existing memberships don’t change."}
            </p>
            {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
            <footer className="flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
              <button className={secondary} disabled={busy} onClick={() => confirm(undefined)}>Cancel</button>
              <button className={toggling.isActive ? danger : primary} disabled={busy} onClick={() => toggle(toggling)}>
                {toggling.isActive ? "Confirm deactivate" : "Confirm activate"}
              </button>
            </footer>
          </div>
        </Overlay>
      )}
    </>
  );
  const notice = message && (
    <p role="status" className="flex gap-2.5 rounded-[12px] bg-success-bg p-4 text-success">
      <NavIcon name="Confirm" /> {message}
    </p>
  );

  if (view.mode === "form")
    return (
      <PlanForm
        gym={gym}
        today={today}
        plan={view.plan}
        order={all.length}
        monthly={all.find((p) => p.isActive && p.durationUnit === "month" && p.durationValue === 1 && p.price)?.price ?? null}
        close={(saved) => {
          if (saved) {
            select(saved.isActive ? "Active" : "Inactive");
            notify(saved.name + (view.plan ? " updated. Past sales keep their terms." : " created."));
          }
          go({ mode: "list" });
        }}
      />
    );

  if (plan) {
    const used = stats(plan.id);
    return (
      <section className={stack}>
        <Back label="Plans" onClick={() => go({ mode: "list" })} />
        <header className="flex flex-wrap items-center gap-4 rounded-[20px] border border-border bg-surface p-6 shadow-md">
          <div className="me-auto min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-adm-display">{plan.name}</h1>
              <Pill tone={plan.isActive ? "success" : "neutral"} dot>{plan.isActive ? "Active" : "Inactive"}</Pill>
              {plan.highlight && <Pill tone="info">Most popular</Pill>}
            </div>
            <p className="text-fg-muted">{price(plan)} · {length(plan)} · {freeze(plan)}</p>
          </div>
          <button className={secondary} onClick={() => edit(plan)}>Discounts</button>
          <button className={secondary} onClick={() => go({ mode: "form", plan })}><NavIcon name="DeskEdit" /> Edit plan</button>
          <button className={plan.isActive ? danger : primary} onClick={() => confirm(plan)}>{plan.isActive ? "Deactivate" : "Activate"}</button>
        </header>
        {notice}
        {usage.status !== "ready" ? <Pending query={usage} title="Plan figures" /> : (
          <Stats
            values={{
              "Active members": { value: used?.active ?? 0, icon: "Members", note: "On this plan today" },
              "Sold this year": { value: used?.salesCount ?? 0, icon: "Icon6", note: money(used?.totalFinalPrice ?? 0) + " final price" },
              "Renewal rate": { value: used?.renewalRate == null ? "—" : Math.round(used.renewalRate * 100) + "%", icon: "DeskRenew", note: used?.renewalRate == null ? "None ended this year" : "Of terms ended this year" },
              Collected: { value: money(used?.totalCollected ?? 0), icon: "Icon8", note: "From this year’s sales" },
            }}
          />
        )}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card name="Terms on sale" subtitle="Applied to memberships sold from now on">
            <Effect values={{ Price: price(plan), Duration: length(plan), Freeze: freeze(plan), Listed: plan.isPublic ? "Shown as public" : "Staff only" }} />
          </Card>
          <Card name="Benefits shown to members">
            {plan.features.length ? <Benefits items={plan.features} /> : <Empty name="No benefits listed" text="Add them with Edit plan." />}
          </Card>
        </div>
        <Note>A plan is never deleted. Memberships keep the terms they were sold with; deactivating stops new sales only.</Note>
        {dialogs}
      </section>
    );
  }

  return (
    <section className={stack}>
      <Link href="/admin/memberships" className="inline-flex w-fit items-center gap-2 text-xs font-medium text-accent-text"><NavIcon name="Prev" /> Memberships</Link>
      <Heading name="Plans catalogue" subtitle={plural(all.filter((p) => p.isActive).length, "active plan") + " · edits apply to new sales only; past sales keep their terms"}>
        <button className={primary} onClick={() => { notify(""); go({ mode: "form" }); }}>
          <NavIcon name="Plus" /> Create plan
        </button>
      </Heading>
      {notice}
      <Segmented label="Plan status" items={["Active", "Inactive", "All"]} selected={tab} choose={select} counts={[all.filter((p) => p.isActive).length, all.filter((p) => !p.isActive).length, all.length]} />
      {!rows.length && <Card name="Plans"><Empty name={"No " + tab.toLowerCase() + " plans"} text={tab === "Inactive" ? "Plans you take off sale appear here." : "Create the first plan to start selling."} /></Card>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
        {rows.map((p) => (
          <article className={cn(panel, "flex flex-col gap-4 space-y-0", p.highlight && "border-accent")} key={p.id}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-adm-section">{p.name}</h2>
              <Pill tone={p.isActive ? "success" : "neutral"} dot>{p.isActive ? "On sale" : "Off sale"}</Pill>
            </div>
            <div>
              <p className="text-adm-display">{price(p)}</p>
              <p className="mt-1 text-fg-muted">{length(p)} · {freeze(p)}</p>
            </div>
            {p.features.length > 0 && <Benefits items={p.features.slice(0, 4)} />}
            <p className="mt-auto text-xs text-fg-muted">{usage.status === "ready" ? plural(stats(p.id)?.active ?? 0, "active member") : " "}</p>
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <button className={small} onClick={() => { notify(""); go({ mode: "detail", id: p.id }); }}>View plan</button>
              <button className={small} onClick={() => go({ mode: "form", plan: p })}>Edit plan</button>
              <button className={small} onClick={() => edit(p)}>Discounts</button>
              <button className={small} onClick={() => confirm(p)}>{p.isActive ? "Deactivate" : "Activate"}</button>
            </div>
          </article>
        ))}
      </div>
      {dialogs}
    </section>
  );
}

const Back = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="inline-flex min-h-8 w-fit items-center gap-2 text-xs font-medium text-accent-text"><NavIcon name="Prev" /> {label}</button>
);

const Benefits = ({ items }: { items: string[] }) => (
  <ul className="space-y-2">
    {items.map((f, i) => (
      <li key={i} className="flex gap-2.5"><span className="mt-0.5 text-success"><NavIcon name="Check" /></span>{f}</li>
    ))}
  </ul>
);

const durations = [["1 month", "month", 1], ["3 months", "month", 3], ["6 months", "month", 6], ["12 months", "month", 12]] as const;

/** Figma 253:16547: the form with a live preview beside it. */
function PlanForm({ gym, today, plan, order, monthly, close }: { gym: GymId; today: IsoDate; plan?: MembershipPlan; order: number; monthly: number | null; close: (saved?: MembershipPlan) => void }) {
  const [draft, set] = useState({
    name: plan?.name ?? "",
    price: plan?.price != null ? String(plan.price / 100) : "",
    durationUnit: plan?.durationUnit ?? "month",
    durationValue: String(plan?.durationValue ?? 1),
    maxFreezeDays: String(plan?.maxFreezeDays ?? 0),
    maxFreezeCount: String(plan?.maxFreezeCount ?? 0),
  });
  const [errors, fail] = useState<Record<string, string>>({});
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const bind = (name: keyof typeof draft) => ({ name, value: draft[name], error: errors[name], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ ...draft, [name]: e.target.value }) });
  const value = Number(draft.durationValue);
  const amount = Math.round(Number(draft.price) * 100);
  const preset = durations.find(([, unit, n]) => unit === draft.durationUnit && n === value)?.[0] ?? "Custom";
  const [custom, customise] = useState(preset === "Custom");
  const valid = Number.isInteger(value) && value > 0 && value <= 730;
  const perMonth = draft.price && draft.durationUnit === "month" && valid ? Math.round(amount / value) : null;
  const saving = perMonth !== null && monthly && value > 1 && perMonth < monthly ? (monthly - perMonth) * value : 0;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const { planSchema } = await import("@/services/contracts/plans");
    const input = planSchema.safeParse({
      name: draft.name,
      description: form.get("description"),
      features: String(form.get("features") ?? "").split("\n").map((s) => s.trim()).filter(Boolean),
      durationUnit: draft.durationUnit,
      durationValue: value,
      maxFreezeDays: Number(draft.maxFreezeDays),
      maxFreezeCount: Number(draft.maxFreezeCount),
      price: draft.price ? amount : null,
      sortOrder: Number(form.get("sortOrder")),
      isPublic: form.has("isPublic"),
      highlight: form.has("highlight"),
    });
    if (!input.success) {
      fail(Object.fromEntries(input.error.issues.map((i) => [String(i.path[0]), i.message])));
      return report(plural(new Set(input.error.issues.map((i) => i.path[0])).size, "field") + " to check: " + input.error.issues[0]!.message);
    }
    wait(true);
    const result = await planAction((api) => (plan ? api.update(gym, { planId: plan.id, plan: input.data }) : api.create(gym, input.data)));
    wait(false);
    if (result.ok) return close(result.data);
    fail(result.fieldErrors ?? {});
    report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
  }
  const check = (name: string, title: string, note: string, on?: boolean) => (
    <Toggle title={title} hint={note} name={name} defaultChecked={on} />
  );
  return (
    <form className={stack} onSubmit={save} noValidate>
      <Back label="Plans" onClick={() => close()} />
      <Heading name={plan ? "Edit plan" : "Create plan"} subtitle="Owner only. A plan is a template: selling it creates a membership with these terms locked in." />
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card name="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field title="Plan name" required maxLength={60} {...bind("name")} />
              <Field title="Price (₹)" type="number" min="0" step="0.01" hint="Leave blank for Ask at reception." {...bind("price")} />
            </div>
            <Segmented
              label="Duration"
              items={[...durations.map(([label]) => label), "Custom"]}
              selected={custom ? "Custom" : preset}
              choose={(label) => {
                const picked = durations.find(([l]) => l === label);
                customise(!picked);
                if (picked) set({ ...draft, durationUnit: picked[1], durationValue: String(picked[2]) });
              }}
            />
            {custom && (
              <div className="grid grid-cols-2 items-start gap-4">
                <Field title="Duration" type="number" required min={1} {...bind("durationValue")} />
                <label className="block space-y-1.5 text-xs text-fg-muted">
                  <span className="block font-medium">Unit</span>
                  <select className={inputStyle} value={draft.durationUnit} onChange={(e) => set({ ...draft, durationUnit: e.target.value === "day" ? "day" : "month" })}>
                    <option value="month">Months</option>
                    <option value="day">Days</option>
                  </select>
                </label>
              </div>
            )}
            <Field title="Description" name="description" maxLength={300} defaultValue={plan?.description ?? ""} error={errors.description} />
          </Card>
          <Card name="Freeze allowance" subtitle="Pausing moves the end date by the frozen days">
            <div className="grid grid-cols-2 gap-4">
              <Field title="Freeze days" type="number" required min={0} max={365} {...bind("maxFreezeDays")} />
              <Field title="Freeze count" type="number" required min={0} max={12} {...bind("maxFreezeCount")} />
            </div>
          </Card>
          <Card name="Benefits shown to members" subtitle="Up to 8, one per line">
            <textarea aria-label="Benefits, one per line" rows={5} className={inputStyle} name="features" defaultValue={plan?.features.join("\n")} />
            {errors.features && <p className="text-xs text-danger">{errors.features}</p>}
          </Card>
          <Card name="Availability">
            {check("isPublic", "Public plan", "Marked for the pricing page. The live website is not changed by demo data.", plan?.isPublic)}
            {check("highlight", "Most popular", "Highlights the plan wherever plans are listed.", plan?.highlight)}
            <div className="max-w-48"><Field title="Display order" type="number" name="sortOrder" min={0} required defaultValue={plan?.sortOrder ?? order} error={errors.sortOrder} /></div>
          </Card>
        </div>
        <Card name="Live preview" subtitle="What staff see when selling" className="xl:sticky xl:top-24">
          <div className="rounded-[14px] border border-accent bg-(--admin-selected) p-4">
            <p className="text-xs text-fg-muted">{draft.name || "Plan name"}</p>
            <p className="mt-1 text-adm-display">{draft.price ? money(amount) : "Ask at reception"}</p>
            <p className="mt-1 text-xs text-fg-muted">{valid ? plural(value, draft.durationUnit) : "—"} · {freeze({ maxFreezeDays: Number(draft.maxFreezeDays), maxFreezeCount: Number(draft.maxFreezeCount) })}</p>
          </div>
          <Effect
            values={{
              "If sold today": displayDate(today),
              Ends: valid ? displayDate(endOf(today, draft.durationUnit, value)) : "—",
              ...(perMonth !== null && { "Per month": money(perMonth) }),
              ...(saving > 0 && { "Saving vs monthly": money(saving) + " (" + Math.round((saving / (monthly! * value)) * 100) + "%)" }),
            }}
          />
          <p className="text-xs text-fg-muted">Changes apply to future sales only.</p>
        </Card>
      </div>
      <footer className="flex flex-wrap items-center justify-end gap-2.5 rounded-[20px] border border-border bg-surface p-5 shadow-md">
        <button type="button" className={secondary} disabled={busy} onClick={() => close()}>Cancel</button>
        <button className={primary} disabled={busy}><NavIcon name="Confirm" /> {busy ? "Saving…" : plan ? "Save changes" : "Save plan"}</button>
      </footer>
    </form>
  );
}

function Discounts({ gym, plan, close }: { gym: GymId; plan: MembershipPlan; close: () => void }) {
  const query = useDiscounts(gym, plan.id);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  async function save(form: FormData) {
    if (query.status !== "ready") return;
    const items = query.data.map((d) => ({
      id: d.id,
      label: d.label,
      isActive: form.has(d.id),
      discount: { kind: d.kind, value: d.value },
    }));
    const kind = form.get("kind");
    const add =
      form.get("label") || form.get("value")
        ? [
            {
              label: form.get("label"),
              isActive: true,
              discount: {
                kind,
                value: kind === "percent" ? Number(form.get("value")) : Math.round(Number(form.get("value")) * 100),
              },
            },
          ]
        : [];
    const { setPlanDiscountsSchema } = await import("@/services/contracts/plans");
    const parsed = setPlanDiscountsSchema.safeParse({ planId: plan.id, discounts: [...items, ...add] });
    if (!parsed.success) return report(parsed.error.issues[0].message);
    wait(true);
    const result = await planAction((api) => api.setDiscounts(gym, parsed.data));
    wait(false);
    if (result.ok) close();
    else report(result.message);
  }
  return (
    <Overlay title="Preset discounts" subtitle={plan.name} close={busy ? undefined : close}>
      {query.status !== "ready" ? (
        <div className="p-6"><Pending query={query} title="Discounts" tiles={false} /></div>
      ) : (
        <form
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void save(new FormData(e.currentTarget));
          }}
        >
          {query.data.map((d) => (
            <label key={d.id} className="flex min-h-11 items-center gap-2.5 rounded-[12px] border border-border px-4">
              <input type="checkbox" className="size-4.5 accent-accent" name={d.id} defaultChecked={d.isActive} />
              <span className="me-auto font-medium">{d.label}</span> {discountText(d)}
            </label>
          ))}
          {!query.data.length && <p className="text-fg-muted">No preset discounts yet. Staff can apply only the presets you switch on.</p>}
          <Field name="label" title="New discount label" minLength={2} maxLength={40} />
          <select className={inputStyle} name="kind" aria-label="Discount type">
            <option value="percent">Percent</option>
            <option value="amount">Amount (₹)</option>
          </select>
          <Field title="Discount value" name="value" type="number" step="0.01" min="0.01" />
          {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-3 text-danger">{error}</p>}
          <footer className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button type="button" className={secondary} disabled={busy} onClick={close}>Cancel</button>
            <button className={primary} disabled={busy}>Save discounts</button>
          </footer>
        </form>
      )}
    </Overlay>
  );
}
