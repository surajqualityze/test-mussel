"use client";

import { useState, type ReactNode } from "react";
import { scannerAction, useShiftStaff } from "@/features/admin-scanner/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { DirectoryMember } from "@/services/contracts/members";
import type { PassKind, ScanResponse } from "@/services/contracts/desk-scanner";
import type { ScanOutcome } from "@/types/domain/attendance";
import { NavIcon } from "../../_components/AdminNavList";
import { Note, Pending, scanLabels, Segmented, type Tone } from "../desk";
import { inputStyle, primary, secondary } from "../members/controls";

/** What the result card beside the viewport shows. */
export interface Shown {
  title: string;
  tone: Tone;
  text?: string;
  name?: string;
  memberId?: string;
  outcome?: ScanOutcome;
  actions?: ReactNode;
}

const replies: Record<Exclude<ScanResponse["status"], "visit">, Omit<Shown, "name">> = {
  expired: { title: "Code expired", tone: "warning", text: "The code is older than 30 seconds. Ask the member to open the pass again." },
  replayed: { title: "Code already used", tone: "danger", text: "A code works once. Ask the person to open the pass on their own phone; a new code appears every 20 seconds." },
  changed: { title: "Something changed", tone: "warning", text: "This person’s visit changed after the scan. Scan again." },
  invalid: { title: "Invalid code", tone: "danger", text: "This isn’t a MuscleHub pass, or it was replaced. Use the search instead." },
  wrong_kind: { title: "Wrong pass type", tone: "warning", text: "Switch between Member and Staff shift, then scan again." },
  shift_started: { title: "Shift started", tone: "success" },
  shift_ended: { title: "Shift ended", tone: "neutral" },
  closed: { title: "The gym is closed", tone: "warning", text: "Shifts can’t start outside opening hours." },
  checked_out: { title: "Checked out", tone: "success" },
};

/**
 * shortcut: no camera. Passes live in this browser's demo data, so another phone's code could never
 * be recognised; the picker stands in until the backend issues real passes (Phase 1B).
 */
export function Simulator({ gate, members, show }: { gate: Gate; members: DirectoryMember[]; show: (next?: Shown) => void }) {
  const gym = gate.session.gymId;
  const staff = useShiftStaff(gate);
  const [kind, set] = useState<PassKind>("member");
  const [id, choose] = useState("");
  const [busy, wait] = useState(false);
  async function scan() {
    wait(true);
    const result = await scannerAction((api) => api.issue(gym, kind, id));
    wait(false);
    if (!result.ok) return show({ title: "Scan failed", tone: "danger", text: result.message });
    const { code, person } = result.data;
    const who = { name: person.name, memberId: kind === "member" ? id : undefined };
    async function confirm() {
      show({ title: "Checking…", tone: "neutral", ...who, actions: <span /> });
      const reply = await scannerAction((api) => api.confirm(gym, kind, code, person.inside));
      choose("");
      if (!reply.ok) return show({ title: "Couldn’t save the scan", tone: "danger", text: reply.message, ...who });
      const value = reply.data;
      if (value.status !== "visit") return show({ ...replies[value.status], ...(value.status !== "invalid" && who) });
      const [title, tone] = scanLabels[value.outcome.result];
      show({ title, tone, outcome: value.outcome, ...who });
    }
    show({
      title: "Confirm identity",
      tone: "info",
      ...who,
      text: person.inside ? (kind === "trainer" ? "On shift now." : "Already inside. Confirm to check out.") : undefined,
      actions: (
        <>
          <Note>{members.find((m) => m.id === who.memberId)?.photoPath ? "Compare the person with the registered photo before confirming." : kind === "member" ? "No registered photo: ask for photo ID before confirming." : "Compare the person with the name above before confirming."}</Note>
          <div className="flex flex-wrap gap-2.5 *:grow">
            <button className={secondary} onClick={() => { choose(""); show({ title: "Not confirmed", tone: "neutral", text: "Identity not confirmed. No visit recorded." }); }}>Not a match</button>
            <button className={primary} onClick={confirm}>
              <NavIcon name="Confirm" /> {kind === "trainer" ? (person.inside ? "End shift" : "Start shift") : person.inside ? "Check out" : "Check in"}
            </button>
          </div>
        </>
      ),
    });
  }
  const corner = "absolute size-9 border-(--admin-hero-fg)";
  return (
    <div className="min-w-0 space-y-4">
      <Segmented
        label="Pass type"
        items={["Member", "Staff shift"]}
        selected={kind === "member" ? "Member" : "Staff shift"}
        choose={(name) => {
          choose("");
          show(undefined);
          set(name === "Member" ? "member" : "trainer");
        }}
      />
      <div className="relative flex min-h-105 flex-col rounded-[20px] border border-(--admin-hero-border) bg-(--admin-hero) p-6 text-(--admin-hero-fg) shadow-md lg:aspect-square lg:min-h-0">
        <div aria-hidden className="relative m-auto grid aspect-square w-3/5 max-w-72 place-items-center">
          <i className={corner + " start-0 top-0 border-s-4 border-t-4"} />
          <i className={corner + " end-0 top-0 border-e-4 border-t-4"} />
          <i className={corner + " start-0 bottom-0 border-s-4 border-b-4"} />
          <i className={corner + " end-0 bottom-0 border-e-4 border-b-4"} />
          <span className="scale-200"><NavIcon name="Icon" /></span>
        </div>
        <div className="mt-6 space-y-3">
          <p className="text-center text-xs text-(--admin-hero-muted)">Demo scanner · pick a pass from this browser instead of holding a phone to the camera. Each code lasts 30 seconds.</p>
          {kind === "trainer" && staff.status !== "ready" ? (
            <Pending query={staff} title="Staff passes" tiles={false} />
          ) : (
            <div className="flex flex-wrap gap-2.5">
              <select className={inputStyle + " flex-1 basis-48"} aria-label="Demo pass" value={id} disabled={busy} onChange={(e) => choose(e.target.value)}>
                <option value="">Choose a demo pass</option>
                {kind === "member"
                  ? members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} · {m.memberCode}
                      </option>
                    ))
                  : staff.status === "ready" &&
                    staff.data.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {t.inside ? "On shift" : "Off shift"}
                      </option>
                    ))}
              </select>
              <button className={secondary + " grow"} disabled={busy || !id} onClick={scan}>
                Simulate scan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
