"use client";

import { useState } from "react";
import { gymAction, useSpecialDates } from "@/features/admin-desk/data";
import type { HoursOverride } from "@/types/domain/gym";
import type { IsoDate } from "@/types/primitives";
import { Card, danger, Empty, Pending, small, Table, time, type Desk } from "../desk";
import { Actions, displayDate, Field, Overlay, primary, Toggle } from "../members/controls";

const clock = (t: string) => time("2026-01-01T" + t.slice(0, 5) + ":00+05:30");

export function SpecialDates({ gate, today }: Pick<Desk, "gate" | "today">) {
  const query = useSpecialDates(gate, today);
  const [date, show] = useState<IsoDate>();
  const [removing, ask] = useState<HoursOverride>();
  const [closed, check] = useState(true);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const gym = gate.session.gymId;
  function close() {
    show(undefined);
    ask(undefined);
    report("");
  }
  async function run(work: Parameters<typeof gymAction>[0]) {
    wait(true);
    const res = await gymAction(work);
    wait(false);
    if (res.ok) close();
    else report(res.message);
  }
  async function save(form: FormData) {
    const { hoursOverrideSchema } = await import("@/services/contracts/gym");
    const parsed = hoursOverrideSchema.safeParse({ ...Object.fromEntries(form), isClosed: closed });
    if (!parsed.success) return report(parsed.error.issues[0]!.message);
    await run((api) => api.setOverride(gym, parsed.data));
  }
  if (query.status !== "ready") return <Pending query={query} title="Special dates" tiles={false} />;
  const current = query.data.find((v) => v.date === date);
  const edit = (day: IsoDate, isClosed: boolean) => {
    check(isClosed);
    report("");
    show(day);
  };
  return (
    <Card name="Special dates" subtitle="Holidays and changed hours in the next year" action={<button type="button" className={small} onClick={() => edit(today, true)}>Add date</button>}>
      <Table
        label="Special dates"
        rows={query.data.map((d) => ({ ...d, id: d.date }))}
        empty={<Empty name="No special dates" text="Add a holiday or a day with different hours." />}
        columns={[
          { name: "Date", cell: (d) => <span className="font-medium">{displayDate(d.date)}<span className="block text-xs font-normal text-fg-muted md:hidden">{(d.isClosed ? "Closed" : clock(d.opensAt) + " – " + clock(d.closesAt)) + (d.note ? " · " + d.note : "")}</span></span> },
          { name: "Hours", from: "md", cell: (d) => (d.isClosed ? "Closed" : clock(d.opensAt) + " – " + clock(d.closesAt)) },
          { name: "Note", from: "md", cell: (d) => <span className="text-fg-muted">{d.note ?? "—"}</span> },
          { name: "Actions", end: true, cell: (d) => <span className="inline-flex gap-2"><button type="button" className={small} aria-label={"Edit " + displayDate(d.date)} onClick={() => edit(d.date, d.isClosed)}>Edit</button><button type="button" className={small} aria-label={"Remove " + displayDate(d.date)} onClick={() => { report(""); ask(d); }}>Remove</button></span> },
        ]}
      />
      {removing && (
        <Overlay title="Remove special date?" subtitle={displayDate(removing.date) + (removing.note ? " · " + removing.note : "")} close={busy ? undefined : close}>
          <div className="space-y-4 p-6">
            <p>The normal weekly hours apply again on this day.</p>
            <Actions error={error} busy={busy} cancel={close}><button className={danger} disabled={busy} onClick={() => run((api) => api.removeOverride(gym, removing.date))}>Remove date</button></Actions>
          </div>
        </Overlay>
      )}
      {date && (
        <Overlay title={current ? "Edit special date" : "Add special date"} subtitle="Holiday or changed hours" close={busy ? undefined : close}>
          <form className="space-y-4 p-6" onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
            <Field title="Date" type="date" name="date" required min={today} defaultValue={date} readOnly={!!current} />
            <Toggle title="Closed all day" checked={closed} onChange={(e) => check(e.target.checked)} />
            {!closed && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field title="Opens" type="time" name="opensAt" required step={900} defaultValue={current && !current.isClosed ? current.opensAt : "06:00"} />
                <Field title="Closes" type="time" name="closesAt" required step={900} defaultValue={current && !current.isClosed ? current.closesAt : "22:00"} />
              </div>
            )}
            <Field title="Note" name="note" maxLength={80} defaultValue={current?.note ?? ""} placeholder="e.g. Christmas" />
            <Actions error={error} busy={busy} cancel={close}><button disabled={busy} className={primary}>{busy ? "Saving…" : "Save date"}</button></Actions>
          </form>
        </Overlay>
      )}
    </Card>
  );
}
