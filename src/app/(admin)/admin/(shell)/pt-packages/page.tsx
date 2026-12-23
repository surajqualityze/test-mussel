"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { coachingAction, useManagement } from "@/features/admin-coaching/data";
import type { Offer } from "@/services/contracts/coaching";
import { NavIcon } from "../../_components/AdminNavList";
import { Back, Card, danger, Details, Empty, Heading, link, Note, Pending, Person, Pill, plural, Saved, Search, Segmented, stack, Stats, Table, Workspace, type Desk } from "../desk";
import { Actions, Field, Overlay, primary, secondary } from "../members/controls";
import { money } from "../members/profile/terms";

export default function PackagesPage() {
  return <Workspace>{(desk) => <Suspense><Catalogue {...desk} /></Suspense>}</Workspace>;
}

const label = (o: Pick<Offer, "category" | "type" | "sessions">) => o.category + " · " + o.type + " " + o.sessions;
const each = (o: Offer) => (o.price ? money(Math.round(o.price / o.sessions)) + (o.type === "Buddy" ? " · " + money(Math.round(o.price / o.sessions / 2)) + " each" : "") : "—");
const state = (o: Offer) => (!o.price ? "Price not set" : o.active ? "On sale" : "Not sold");
const Status = ({ offer }: { offer: Offer }) => <Pill tone={!offer.price ? "warning" : offer.active ? "success" : "neutral"} dot>{state(offer)}</Pill>;

function Catalogue({ gate, today }: Desk) {
  const query = useManagement(gate);
  const router = useRouter();
  const gym = gate.session.gymId;
  const rules = useSearchParams().get("view") === "rules";
  const [status, set] = useState("All");
  const [kind, choose] = useState("Both");
  const [term, search] = useState("");
  const [item, pick] = useState<Offer>();
  const [modal, open] = useState<"edit" | "details" | "toggle">();
  const [type, change] = useState<Offer["type"]>("Single");
  const [error, report] = useState("");
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  if (rules) return <Rules />;
  if (query.status !== "ready") return <><Heading name="PT packages" /><Pending query={query} title="PT packages" /></>;
  const { offers, requests, coaches } = query.data;
  const trainers = coaches.filter((c) => c.status === "active" && c.offersPt);
  const names = (o: Offer) => coaches.filter((c) => o.coaches.includes(c.id)).map((c) => c.fullName).join(", ") || "None yet";
  const using = (o: Offer) => requests.filter((r) => r.terms.id === o.id && r.paid && r.paid.expires >= today).length;
  const waiting = (o: Offer) => requests.filter((r) => r.terms.id === o.id && !r.paid && !r.cancelledAt && (!r.deadline || r.deadline > new Date().toISOString())).length;
  const count = (s: string) => offers.filter((o) => state(o) === s).length;
  const rows = offers.filter((o) => (status === "All" || state(o) === status) && (kind === "Both" || o.type === kind) && label(o).toLowerCase().includes(term.trim().toLowerCase()));
  function show(next: typeof modal, offer?: Offer) {
    pick(offer);
    change(offer?.type ?? "Single");
    report("");
    notify("");
    open(next);
  }
  const close = () => open(undefined);
  async function save(form: FormData) {
    const { packageInput } = await import("@/services/contracts/coaching");
    const parsed = packageInput.safeParse({
      ...Object.fromEntries(form),
      type,
      sessions: Number(form.get("sessions")),
      months: Number(form.get("months")),
      minutes: Number(form.get("minutes")),
      price: form.get("price") ? Math.round(Number(form.get("price")) * 100) : null,
      coaches: form.getAll("coaches"),
    });
    if (!parsed.success) return report(parsed.error.issues[0]!.message);
    wait(true);
    const result = await coachingAction((api) => api.offer(gym, parsed.data, item?.id));
    wait(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    close();
    notify(item ? "Package saved. People who already bought it keep their terms." : "Package added.");
  }
  async function toggle(offer: Offer) {
    wait(true);
    const result = await coachingAction((api) => api.toggle(gym, offer.id, !offer.active));
    wait(false);
    if (!result.ok) return report(result.message);
    close();
    notify(offer.active ? "Package deactivated." : "Package is on sale again.");
  }
  return (
    <section className={stack}>
      <Heading name="PT packages" subtitle="What members can buy. Only you set prices.">
        <Link href="/admin/payments/pt" className={secondary}><NavIcon name="Icon8" /> Desk payments</Link>
        <button className={secondary} onClick={() => router.push("/admin/pt-packages?view=rules")}><NavIcon name="Icon15" /> PT rules</button>
        <button className={primary} onClick={() => show("edit")}><NavIcon name="Plus" /> New package</button>
      </Heading>
      <Saved text={message} />
      <Stats
        values={{
          "On sale": { value: count("On sale"), icon: "Icon6", note: ["Single", "Buddy"].map((t) => offers.filter((o) => state(o) === "On sale" && o.type === t).length + " " + t).join(" · "), tone: "neutral" },
          "Price not set": { value: count("Price not set"), icon: "Alert", note: "Can’t be sold", tone: count("Price not set") ? "warning" : "neutral", onClick: () => set("Price not set") },
          "Not sold any more": { value: count("Not sold"), icon: "Clock", note: "Still valid for buyers", tone: "neutral" },
          "Packages in use": { value: requests.filter((r) => r.paid && r.paid.expires >= today).length, icon: "Members", note: "Across " + plural(trainers.length, "trainer"), tone: "neutral" },
        }}
      />
      <div className="space-y-4 md:rounded-[20px] md:border md:border-border md:bg-surface md:p-5 md:shadow-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <Search label="Search packages" placeholder="Package name" value={term} change={search} />
          <Segmented label="Status" items={["All", "On sale", "Price not set", "Not sold"]} counts={[offers.length, count("On sale"), count("Price not set"), count("Not sold")]} selected={status} choose={set} />
          <Segmented label="Type" items={["Single", "Buddy", "Both"]} selected={kind} choose={choose} />
        </div>
        <Table
          key={[status, kind, term].join()}
          label="Packages"
          rows={rows}
          open={(o) => show("details", o)}
          openLabel={(o) => "View " + label(o)}
          empty={<Empty name={offers.length ? "No packages match" : "No PT packages yet"} text={offers.length ? "Try another filter." : "Add the first package trainers can deliver."} />}
          columns={[
            { name: "Package", cell: (o) => <Person avatar={false} name={label(o)} note={<span className="md:hidden">{[o.price ? money(o.price) : "", plural(o.months, "month")].filter(Boolean).join(" · ")}</span>} /> },
            { name: "Type", from: "xl", cell: (o) => <Pill tone={o.type === "Buddy" ? "info" : "neutral"}>{o.type === "Buddy" ? "Buddy · 2" : o.type}</Pill> },
            { name: "Validity", from: "md", cell: (o) => plural(o.months, "month") },
            { name: "Price", from: "md", end: true, cell: (o) => (o.price ? <span className="text-adm-mono">{money(o.price)}</span> : "—") },
            { name: "Per session", from: "xl", cell: (o) => <span className="text-fg-muted">{each(o)}</span> },
            { name: "Trainers", from: "lg", cell: names },
            { name: "In use", from: "lg", end: true, cell: using },
            { name: "Status", cell: (o) => <Status offer={o} /> },
          ]}
        />
        <Note>Changing a price or validity only affects new purchases. Members who already bought a package keep what they paid and their dates.</Note>
      </div>
      {modal === "details" && item && (
        <Overlay title={label(item)} subtitle={state(item)} drawer close={close}>
          <div className="flex flex-1 flex-col gap-4 p-6">
            <Details values={{ Status: state(item) + (state(item) === "On sale" ? " · shown to members" : ""), Category: item.category, Type: item.type === "Buddy" ? "Buddy · 2 members together" : "Single · 1 member", Sessions: item.sessions, "Session length": item.minutes + " min", Validity: plural(item.months, "month") + " from payment", Price: item.price ? money(item.price) + " · " + each(item).split(" · ")[0] + " per session" : "Not set", "Trainers who deliver it": names(item), "Members using it now": using(item), "Waiting for payment": waiting(item) }} />
            <footer className="mt-auto flex flex-wrap justify-end gap-2.5 border-t border-border pt-4">
              <button className={secondary} onClick={() => show("toggle", item)}>{item.active ? "Deactivate" : "Activate"}</button>
              <button className={primary} onClick={() => show("edit", item)}>Edit package</button>
            </footer>
          </div>
        </Overlay>
      )}
      {modal === "toggle" && item && (
        <Overlay title={(item.active ? "Deactivate " : "Activate ") + label(item) + "?"} subtitle={item.active ? "You can put it back on sale later." : "Members can request it again"} close={busy ? undefined : close}>
          <div className="space-y-4 p-6">
            <p>{item.active ? "Members can no longer request or buy it. Nothing is deleted." : item.price ? "It goes back on sale at " + money(item.price) + "." : "It stays off sale until you set a price."}</p>
            <Details values={{ "Members using it now": using(item) + (item.active ? " keep it until it ends" : ""), "Waiting for payment": waiting(item) }} />
            {item.active && <Note tone="warning">A request already waiting for payment stays valid for 24 hours, then expires. Price, sessions and dates never change for people who have it.</Note>}
            <Actions error={error} busy={busy} cancel={close}><button className={item.active ? danger : primary} disabled={busy} onClick={() => toggle(item)}>{item.active ? "Deactivate package" : "Activate package"}</button></Actions>
          </div>
        </Overlay>
      )}
      {modal === "edit" && (
        <Overlay title={item ? "Edit " + label(item) : "New package"} subtitle={item ? state(item) + " · " + plural(using(item), "member") + " using it" : "Packages without a price can’t be sold"} drawer close={busy ? undefined : close}>
          <form className="flex-1 space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
            <Field title="Category" name="category" required minLength={2} maxLength={50} defaultValue={item?.category} placeholder="e.g. Strength" />
            <div className="space-y-1.5"><p className="text-xs font-medium text-fg-muted">Type</p><Segmented label="Type" items={["Single", "Buddy"]} selected={type} choose={(t) => change(t as Offer["type"])} />{type === "Buddy" && <p className="text-xs text-fg-muted">Two members train together. Each joint session uses one session.</p>}</div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field title="Sessions" name="sessions" type="number" min={1} max={365} required defaultValue={item?.sessions ?? 12} />
              <Field title="Minutes each" name="minutes" type="number" min={15} max={180} required defaultValue={item?.minutes ?? 60} />
              <Field title="Validity (months)" name="months" type="number" min={1} max={12} required defaultValue={item?.months ?? 2} />
            </div>
            <Field title="Total price (₹)" name="price" type="number" min="0.01" step="0.01" inputMode="decimal" defaultValue={item?.price ? item.price / 100 : ""} hint={item?.price ? "Was " + money(item.price) + ". Applies to new purchases only." : "Leave empty to save it as “Price not set”."} />
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-fg-muted">Trainers who can deliver it</legend>
              {coaches.filter((c) => c.status !== "inactive").map((c) => {
                const ok = trainers.includes(c);
                return <label key={c.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-(--accent)" name="coaches" value={c.id} disabled={!ok} defaultChecked={ok && item?.coaches.includes(c.id)} />{c.fullName}{!ok && <Pill>{c.status !== "active" ? "Not active" : "Doesn’t offer PT"}</Pill>}</label>;
              })}
              {!trainers.length && <Link className={link} href="/admin/trainers">Set up an active PT trainer first</Link>}
            </fieldset>
            {item && using(item) > 0 && <Note tone="warning">{plural(using(item), "member")} keep the price and dates they bought.</Note>}
            <Actions error={error} busy={busy} cancel={close}><button className={primary} disabled={busy || !trainers.length}>{busy ? "Saving…" : "Save package"}</button></Actions>
          </form>
        </Overlay>
      )}
    </section>
  );
}

/** Figma 351:1941. Only rules the owner has confirmed (C-71 and the PT payment rules); they aren't editable yet. */
function Rules() {
  return (
    <section className={stack}>
      <Back href="/admin/pt-packages">PT packages</Back>
      <Heading name="PT rules" subtitle="How buying, cancelling and session use work for every trainer and member." />
      <Note tone="warning">These are the gym’s agreed rules, shown for reference. They can’t be edited in this phase.</Note>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
        <Card name="Cancellations and no-shows" subtitle="Does it use a session?">
          <Table label="Cancellation rules" rows={[["Member cancels 12 hours or more ahead", false], ["Member cancels less than 12 hours ahead", true], ["No-show", true]].map(([name, uses]) => ({ id: String(name), name, uses }))} columns={[{ name: "Situation", cell: (r) => r.name }, { name: "Uses a session", end: true, cell: (r) => <Pill tone={r.uses ? "warning" : "neutral"} dot={!!r.uses}>{r.uses ? "Yes · 1" : "No"}</Pill> }]} />
          <p className="text-xs text-fg-muted">A booking can never use more than one session. Times follow the gym’s time zone.</p>
        </Card>
        <Card name="Buying a package">
          <Details values={{ "Starts on": "The payment date", "Payment": "In full, at the desk", "After deactivation": "24 hours to pay a waiting request", Single: "One member", Buddy: "Two members together", "Changing a price": "New purchases only" }} />
        </Card>
      </div>
    </section>
  );
}
