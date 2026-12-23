"use client";

import { useState } from "react";
import { recordExport } from "@/features/admin-reports/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { NavIcon } from "../../_components/AdminNavList";
import { Note, Segmented } from "../desk";
import { inputStyle, Overlay, primary, secondary } from "../members/controls";

export type Value = string | number | null;
export interface Sheet {
  /** One of the names the audit log accepts. */
  name: string;
  /** One line of totals, when the report has one. */
  totals?: Value[][];
  rows: Value[][];
  /** The rows hold names, codes or phone numbers. */
  personal?: boolean;
}

function cell(v: Value) {
  const s = String(v ?? "");
  const prefix = typeof v === "string" && /^\s*[=+@-]/.test(s) ? "'" : "";
  return '"' + prefix + s.replaceAll('"', '""') + '"';
}

/** Figma 261:22940. One sheet, or a choice of them; every download is written to Audit history. */
export function Export({ gate, name, rows, sheets = [{ name: name!, rows: rows! }], period, label = "Export" }: { gate: Gate; name?: string; rows?: Value[][]; sheets?: Sheet[]; period?: string; label?: string }) {
  const [open, show] = useState(false);
  const [chosen, choose] = useState<string>();
  const [detail, setDetail] = useState(false);
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  if (!gate.permissions.includes("reports.financial")) return null;
  const sheet = sheets.find((s) => s.name === chosen) ?? sheets[0]!;
  const table = sheet.totals && !detail ? sheet.totals : sheet.rows;
  async function download() {
    wait(true);
    const result = await recordExport(gate, sheet.name);
    wait(false);
    if (!result.ok) return report(result.message);
    const csv = table.map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "MuscleHub-" + sheet.name.replaceAll(" ", "-") + ".csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    show(false);
  }
  return (
    <>
      <button
        type="button"
        disabled={sheets.every((s) => s.rows.length < 2 && !s.totals)}
        className={secondary}
        onClick={() => {
          choose(undefined);
          report("");
          show(true);
        }}
      >
        <NavIcon name="Download" /> {label}
      </button>
      {open && (
        <Overlay title="Export report" subtitle="Owner only · CSV" close={busy ? undefined : () => show(false)}>
          <div className="space-y-4 p-6">
            {sheets.length > 1 && (
              <label className="block text-xs text-fg-muted">
                Report
                <select className={inputStyle} value={sheet.name} onChange={(e) => choose(e.target.value)}>
                  {sheets.map((s) => (
                    <option key={s.name}>{s.name}</option>
                  ))}
                </select>
              </label>
            )}
            {period && (
              <p className="flex justify-between gap-4 rounded-[12px] border border-border px-4 py-3">
                <span className="text-fg-muted">Period</span>
                {period}
              </p>
            )}
            {sheet.totals && <Segmented label="Detail" items={["Totals only", "Include rows"]} selected={detail ? "Include rows" : "Totals only"} choose={(v) => setDetail(v === "Include rows")} />}
            <p className="text-fg-muted">
              {sheet.name} · {table.length - 1} {table.length === 2 ? "row" : "rows"} from the current view. Demo records only.
            </p>
            <Note tone={sheet.personal && table === sheet.rows ? "warning" : "info"}>
              {sheet.personal && table === sheet.rows ? "This file identifies members. Keep it private and delete it when you’re done. " : ""}
              The export is logged in Audit history.
            </Note>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <footer className="flex flex-wrap justify-end gap-2.5">
              <button type="button" className={secondary} disabled={busy} onClick={() => show(false)}>
                Cancel
              </button>
              <button type="button" className={primary} disabled={busy || table.length < 2} onClick={download}>
                Download CSV
              </button>
            </footer>
          </div>
        </Overlay>
      )}
    </>
  );
}
