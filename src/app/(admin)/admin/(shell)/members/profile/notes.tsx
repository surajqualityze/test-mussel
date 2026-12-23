"use client";

import { useState } from "react";
import { memberAction } from "@/features/admin-members/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { DirectoryMember, UpdateMemberInput } from "@/services/contracts/members";
import type { IsoDate } from "@/types/primitives";
import { Avatar, Card, Empty, Pill, plural } from "../../desk";
import { displayDate, inputStyle, primary, secondary } from "../controls";

const LIMIT = 2000;
const stamp = /^\[(.+?) · (.+?)\] ([\s\S]*)$/;

/**
 * Figma 247:14388. Notes are one staff-only text on the member (MEMBERS MM-6), so each new note is
 * added on top as "[date · author] text" and older text is never rewritten.
 * shortcut: one text field with a 2,000-character limit; add a notes table with the backend.
 */
export function Notes({ gate, member, text, author, today, saved }: { gate: Gate; member: DirectoryMember; text: string; author: string; today: IsoDate; saved: () => void }) {
  const [draft, write] = useState("");
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const list = text.split(/\n\n(?=\[)/).filter(Boolean).map((entry) => {
    const [, on, by, body] = stamp.exec(entry) ?? [];
    return { on, by, body: body ?? entry };
  });
  const next = ("[" + displayDate(today) + " · " + author + "] " + draft.trim() + (text ? "\n\n" + text : "")).trim();
  const room = LIMIT - next.length;
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    wait(true);
    const result = await memberAction((api) => api.update(gate.session.gymId, { memberId: member.id, patch: { staffNotes: next } as UpdateMemberInput["patch"] }));
    wait(false);
    if (!result.ok) return report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message);
    write("");
    report("");
    saved();
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]">
      {gate.permissions.includes("members.edit") && (
        <Card name="Add a staff note" subtitle="Staff only · never shown to the member">
          <form onSubmit={save} className="space-y-3">
            <label className="block text-xs text-fg-muted">
              Note
              <textarea rows={3} className={inputStyle + " mt-1.5"} value={draft} onChange={(e) => write(e.target.value)} />
            </label>
            {room < 200 && <p className={"text-xs " + (room < 0 ? "text-danger" : "text-fg-muted")}>{room < 0 ? "Too long by " + -room + " characters." : room + " characters left."}</p>}
            {error && <p role="alert" className="text-danger">{error}</p>}
            <div className="flex justify-end gap-2.5">
              <button type="button" className={secondary} disabled={busy || !draft} onClick={() => write("")}>Clear</button>
              <button className={primary} disabled={busy || !draft.trim() || room < 0}>{busy ? "Saving…" : "Save note"}</button>
            </div>
          </form>
        </Card>
      )}
      <Card name="Notes" subtitle={plural(list.length, "note") + " · newest first"}>
        {!list.length && <Empty name="No notes yet" text="Preferences, injuries to watch or how they heard about the gym." />}
        <ul className="divide-y divide-border">
          {list.map((n, i) => (
            <li key={i} className="flex gap-3 py-4 first:pt-0">
              <Avatar name={n.by ?? "Staff"} />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2"><strong className="font-medium">{n.by ?? "Added at registration"}</strong>{n.on && <span className="text-xs text-fg-muted">{n.on}</span>}<Pill>Staff only</Pill></p>
                <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{n.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
