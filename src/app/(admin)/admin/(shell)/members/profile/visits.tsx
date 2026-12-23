"use client";

import { useState } from "react";
import Link from "next/link";
import { addDays, monthEnd, monthStart } from "@/lib/iso-date";
import { useVisits } from "@/features/admin-desk/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import type { AttendanceSession } from "@/types/domain/attendance";
import type { MemberId, IsoDate } from "@/types/primitives";
import { Card, Empty, link, Pending, Pill, plural, Stats, Table, time } from "../../desk";
import { displayDate, inputStyle } from "../controls";

export const duration = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h " + (minutes % 60) + " min";
};
export const sourceName = (source: string) => ({ qr: "QR scan", manual_search: "Manual", manual_staff: "Manual", scanner_staff: "QR scan", system_auto: "Auto-closed", correction: "Correction" })[source] ?? source.replaceAll("_", " ");

/** The visit that earned the day's one credit: the first of the member's visits that day that wasn't voided. */
export const credited = (s: AttendanceSession, all: AttendanceSession[]) =>
  s.status !== "voided" && !all.some((x) => x.memberId === s.memberId && x.gymDate === s.gymDate && x.status !== "voided" && x.checkInAt < s.checkInAt);

export const Credit = ({ session, all }: { session: AttendanceSession; all: AttendanceSession[] }) => (
  <Pill tone={session.status === "voided" ? "danger" : "neutral"}>{session.status === "voided" ? "Voided" : credited(session, all) ? "1 credit" : "Same day"}</Pill>
);

export function MemberVisits({ gate, today, member }: { gate: Gate; today: IsoDate; member: MemberId }) {
  const [month, set] = useState(today.slice(0, 7));
  const from = monthStart((month + "-01") as IsoDate);
  const end = monthEnd(from);
  const query = useVisits(gate, from, end, member);
  if (query.status !== "ready") return <Pending query={query} title="Attendance" />;
  const sessions = query.data.map((v) => v.session);
  const visits = sessions.filter((s) => s.status !== "voided");
  const credits = new Set(visits.map((s) => s.gymDate));
  const finished = visits.filter((s) => s.status === "completed" && s.durationSeconds);
  const inside = visits.find((s) => s.status === "open");
  const name = new Date(from).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
  return (
    <>
      <Stats
        values={{
          ["Visits in " + name]: { value: credits.size, note: "1 credit per gym day" },
          "Average session": { value: finished.length ? duration(finished.reduce((n, s) => n + s.durationSeconds!, 0) / finished.length) : "—", note: "Completed visits" },
          "Inside now": { value: inside ? "Yes" : "No", note: inside ? "Since " + time(inside.checkInAt) : "Not checked in", tone: inside ? "success" : undefined },
          Sessions: { value: visits.length, note: plural(finished.length, "completed visit") },
        }}
      />
      <Card
        name={name + " " + month.slice(0, 4)}
        subtitle="Highlighted dates count once per gym day"
        action={
          <input
            type="month"
            className={inputStyle + " max-w-44"}
            aria-label="Attendance month"
            max={today.slice(0, 7)}
            value={month}
            onChange={(e) => {
              const v = e.target.value;
              if (/^\d{4}-(0[1-9]|1[012])$/.test(v) && v <= today.slice(0, 7)) set(v);
            }}
          />
        }
      >
        <ul className="flex flex-wrap gap-1.5" aria-label={"Days in " + name}>
          {Array.from({ length: Number(end.slice(-2)) }, (_, i) => {
            const date = addDays(from, i);
            const checked = credits.has(date);
            return (
              <li
                key={date}
                aria-label={displayDate(date) + (checked ? ", visited" : "")}
                aria-current={date === today ? "date" : undefined}
                className={
                  "grid size-9 place-items-center rounded-[10px] text-xs aria-[current=date]:outline-2 aria-[current=date]:outline-accent-text " +
                  (checked ? "bg-accent font-medium text-accent-fg" : date > today ? "text-fg-muted" : "bg-bg-subtle text-fg-muted")
                }
              >
                {i + 1}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card name="Attendance records" subtitle="Check-in and check-out as recorded at the desk" action={<Link className={link} href="/admin/attendance">Open attendance →</Link>}>
        <Table
          key={month}
          label="Attendance records"
          rows={sessions}
          empty={<Empty name="No visits recorded for this month." />}
          columns={[
            { name: "Date", cell: (s) => <><span className="block font-medium">{displayDate(s.gymDate)}</span><span className="block text-xs text-fg-muted lg:hidden">{sourceName(s.checkInSource)}</span></> },
            { name: "Check in", cell: (s) => time(s.checkInAt) },
            { name: "Check out", cell: (s) => (s.checkOutAt ? time(s.checkOutAt) : <Pill tone="success" dot>Inside</Pill>) },
            { name: "Duration", from: "md", cell: (s) => (s.durationSeconds ? duration(s.durationSeconds) : "—") },
            { name: "Source", from: "lg", cell: (s) => sourceName(s.checkInSource) + (s.admittedByOverride ? " · override" : "") },
            { name: "Credit", from: "md", cell: (s) => <Credit session={s} all={sessions} /> },
          ]}
        />
      </Card>
    </>
  );
}
