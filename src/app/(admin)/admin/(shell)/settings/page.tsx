"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { mute, useMuted } from "@/features/admin-activity/data";
import { gymAction, useGymSettings } from "@/features/admin-desk/data";
import { useStaff } from "@/features/admin-staff/data";
import { noticeGroups, type NoticeGroup } from "@/services/contracts/admin-activity";
import { belts } from "@/types/domain/belts";
import type { OpeningHours } from "@/types/domain/gym";
import { cn } from "@/lib/utils";
import { NavIcon } from "../../_components/AdminNavList";
import { Card, danger, Details, Heading, Note, Pending, Pill, row, small, stack, Table, Workspace, type Desk } from "../desk";
import { Actions, Area, Field, Overlay, primary, secondary, Toggle } from "../members/controls";
import { SpecialDates } from "./special";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const sections = {
  "Gym profile": "AdminIconOverview",
  "Opening hours": "Clock",
  "Attendance & membership rules": "Icon1",
  "Notifications & receipts": "Bell",
  "Streaks & milestones": "Icon5",
  "My account": "Icon2",
} as const;
type Section = keyof typeof sections;
const numbers = ["graceDays", "checkinEarlyMinutes", "duplicateScanSeconds", "expiringSoonDays", "renewalWindowDays"] as const;
const alerts: Record<NoticeGroup, [string, string]> = {
  Memberships: ["Memberships ending", "When a membership is about to end with no renewal"],
  Payments: ["Payment reversals", "When a payment is reversed"],
  Leads: ["Leads and follow-ups", "New website leads and follow-ups that are due"],
  Attendance: ["Auto-closed visits", "Visits with no check-out at closing time"],
  Requests: ["Membership requests", "Pause and transfer requests from members"],
};

export default function GymSettingsPage() {
  return <Workspace>{(desk) => <Suspense><Settings {...desk} /></Suspense>}</Workspace>;
}

function Schedule({ day }: { day: OpeningHours }) {
  const [closed, set] = useState(day.isClosed);
  const name = days[day.weekday - 1]!;
  return (
    <fieldset className="grid items-center gap-x-4 gap-y-2 border-t border-border pt-4 first-of-type:border-0 first-of-type:pt-0 md:grid-cols-[160px_1fr_1fr]">
      <legend className="sr-only">{name}</legend>
      <Toggle title={name} hint={closed ? "Closed" : "Open"} aria-label={name + " open"} name={name} checked={!closed} onChange={(e) => set(!e.target.checked)} />
      <Field title="Opens" name={name + "start"} type="time" required step="900" disabled={closed} defaultValue={day.isClosed ? "06:00" : day.opensAt} />
      <Field title="Closes" name={name + "end"} type="time" required step="900" disabled={closed} defaultValue={day.isClosed ? "22:00" : day.closesAt} />
    </fieldset>
  );
}

function Settings({ gate, today }: Desk) {
  const gym = gate.session.gymId;
  const router = useRouter();
  const asked = useSearchParams().get("section");
  const section: Section = asked && asked in sections ? (asked as Section) : "Gym profile";
  const query = useGymSettings(gate, today);
  const muted = useMuted(gate);
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const [dirty, mark] = useState(false);
  const [round, reset] = useState(0);
  const [leaving, leave] = useState<Section>();
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const heading = <Heading name="Gym settings" subtitle="Owner only. Changes apply to the whole gym and are logged." />;
  const waiting = query.status !== "ready" ? query : muted.status !== "ready" ? muted : null;
  if (waiting || query.status !== "ready" || muted.status !== "ready") return <>{heading}<Pending query={waiting!} title="Settings" tiles={false} /></>;
  const { profile, settings, hours } = query.data;
  function go(next: Section) {
    mark(false);
    report("");
    leave(undefined);
    reset((n) => n + 1);
    router.push("/admin/settings?section=" + encodeURIComponent(next));
  }
  async function save(form: FormData) {
    const { gymProfileSchema, gymSettingsPatchSchema, weekHoursSchema } = await import("@/services/contracts/gym");
    report("");
    const data = Object.fromEntries(form);
    const parsed =
      section === "Gym profile" ? gymProfileSchema.safeParse({ ...profile, ...data, address: { ...profile.address, ...data } })
      : section === "Opening hours" ? weekHoursSchema.safeParse(days.map((day, i) => ({ weekday: i + 1, isClosed: !form.has(day), opensAt: form.get(day + "start"), closesAt: form.get(day + "end") })))
      : gymSettingsPatchSchema.safeParse(
          section === "Notifications & receipts"
            ? { ...data, receiptShowLegalName: form.has("receiptShowLegalName"), receiptShowAddress: form.has("receiptShowAddress") }
            : { ...Object.fromEntries(numbers.map((key) => [key, Number(form.get(key))])), scannerSoundsDefault: form.has("scannerSoundsDefault") },
        );
    if (!parsed.success) return report(parsed.error.issues.map((issue) => issue.message).join(" "));
    const value = parsed.data;
    wait(true);
    let result: { ok: boolean; message?: string; fieldErrors?: Record<string, string> } = await gymAction(async (api) => {
      if (Array.isArray(value)) await api.setHours(gym, value);
      else if ("address" in value) await api.updateProfile(gym, value);
      else await api.updateSettings(gym, value);
    });
    if (result.ok && section === "Notifications & receipts") result = await mute(gate, noticeGroups.filter((g) => !form.has("alert" + g)));
    wait(false);
    if (result.ok) mark(false);
    else report(Object.values(result.fieldErrors ?? {}).join(" ") || result.message || "Couldn’t save.");
  }
  const editable = section !== "My account" && section !== "Streaks & milestones";
  const number = (key: (typeof numbers)[number], title: string, min: number, max: number, hint: string) => <Field name={key} title={title} type="number" min={min} max={max} required defaultValue={settings[key]} hint={hint} />;
  const grid = "grid gap-4 md:grid-cols-2";
  return (
    <section className={stack}>
      {heading}
      <div className="grid items-start gap-4 lg:grid-cols-[250px_minmax(0,1fr)] xl:gap-5">
        <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto rounded-[20px] border border-border bg-surface p-2.5 shadow-md [scrollbar-width:none] lg:flex-col">
          {(Object.keys(sections) as Section[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === section}
              onClick={() => name !== section && !busy && (dirty ? leave(name) : go(name))}
              className="flex min-h-10 shrink-0 items-center gap-3 rounded-[10px] px-3 text-start text-fg-muted hover:bg-bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-pressed:bg-(--admin-selected) aria-pressed:font-medium aria-pressed:text-fg max-lg:whitespace-nowrap pointer-coarse:min-h-11"
            >
              <NavIcon name={sections[name]} /> {name}
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-4 xl:space-y-5">
          <form id="settings" key={section + round} onChange={() => mark(true)} onSubmit={(e) => { e.preventDefault(); void save(new FormData(e.currentTarget)); }}>
            <fieldset disabled={busy} className="min-w-0 space-y-4 xl:space-y-5">
              {section === "Gym profile" && (
                <>
                  <Card name="Gym profile" subtitle="Shown on receipts and in the member app">
                    <div className={grid}>
                      <Field title="Gym name" required name="name" defaultValue={profile.name} />
                      <Field title="Legal name" name="legalName" defaultValue={profile.legalName ?? ""} hint="Can be printed on receipts" />
                    </div>
                  </Card>
                  <Card name="Contact">
                    <div className={grid}>
                      <Field title="Phone" type="tel" name="phone" defaultValue={profile.phone ?? ""} />
                      <Field title="Email" type="email" name="email" defaultValue={profile.email ?? ""} />
                      <Field title="WhatsApp" type="tel" name="whatsapp" defaultValue={profile.whatsapp ?? ""} />
                      <Field title="Google Business URL" type="url" name="googleBusinessUrl" defaultValue={profile.googleBusinessUrl ?? ""} />
                    </div>
                  </Card>
                  <Card name="Address">
                    <div className={grid}>
                      <Field title="Address line 1" name="line1" defaultValue={profile.address.line1 ?? ""} />
                      <Field title="Address line 2" name="line2" defaultValue={profile.address.line2 ?? ""} />
                      <Field title="Locality" name="locality" defaultValue={profile.address.locality ?? ""} />
                      <Field title="City" name="city" defaultValue={profile.address.city ?? ""} />
                      <Field title="State" name="state" defaultValue={profile.address.state ?? ""} />
                      <Field title="PIN code" name="postalCode" inputMode="numeric" defaultValue={profile.address.postalCode ?? ""} />
                    </div>
                  </Card>
                  <Card name="Time zone & currency">
                    <div className={grid}>
                      <Field title="Time zone" value={profile.timezone + " (IST, UTC+5:30)"} disabled readOnly />
                      <Field title="Currency" value="Indian rupee (₹)" disabled readOnly />
                    </div>
                    <p className="text-xs text-fg-muted">Fixed for this phase. Attendance days and expiry use this time zone.</p>
                  </Card>
                </>
              )}
              {section === "Opening hours" && (
                <Card name="Weekly hours" subtitle="Members can’t check in outside these hours. Anyone inside at closing is closed automatically. Use 15-minute steps.">
                  {hours.map((day) => <Schedule key={day.weekday} day={day} />)}
                </Card>
              )}
              {section === "Attendance & membership rules" && (
                <>
                  <Card name="Attendance" subtitle="How check-in behaves at the desk and in the app">
                    <div className="grid gap-4 md:grid-cols-3">
                      {number("graceDays", "Grace days after expiry", 0, 60, "Days an expired member can still enter")}
                      {number("checkinEarlyMinutes", "Early check-in (minutes)", 0, 120, "Before opening time")}
                      {number("duplicateScanSeconds", "Duplicate scan window (seconds)", 10, 600, "Repeat scans inside this window are ignored")}
                    </div>
                    <Toggle title="Scanner sounds" hint="Play a sound after each scan by default" name="scannerSoundsDefault" defaultChecked={settings.scannerSoundsDefault} />
                    <p className="text-xs text-fg-muted">Open visits always close at closing time and are marked “Auto-closed” in reports.</p>
                  </Card>
                  <Card name="Memberships">
                    <div className={grid}>
                      {number("expiringSoonDays", "“Expiring soon” window (days)", 1, 60, "Used in lists and alerts")}
                      {number("renewalWindowDays", "Renewal window (days)", 1, 180, "A new term within this many days counts as a renewal")}
                    </div>
                  </Card>
                  <Card name="Member IDs">
                    <Field title="Prefix" value={settings.memberCodePrefix + "-"} disabled readOnly hint="Locked once members exist. IDs are never reused." />
                  </Card>
                </>
              )}
              {section === "Notifications & receipts" && (
                <>
                  <Card name="Owner alerts" subtitle="In your admin bell. Switching one off hides it for you only.">
                    <div className="divide-y divide-border">
                      {noticeGroups.map((g) => <Toggle key={g} title={alerts[g][0]} hint={alerts[g][1]} name={"alert" + g} defaultChecked={!muted.data.includes(g)} />)}
                    </div>
                  </Card>
                  <Note>Member notifications are sent in the app only, and each member chooses theirs in the member app under Settings. Receipts and security notices can’t be switched off.</Note>
                  <Card name="Receipts">
                    <Field title="Receipt prefix" name="receiptPrefix" required maxLength={8} defaultValue={settings.receiptPrefix} hint="Numbering restarts each financial year" />
                    <Area title="Footer note" name="receiptFooter" maxLength={300} defaultValue={settings.receiptFooter ?? ""} />
                    <Toggle title="Show legal name" name="receiptShowLegalName" defaultChecked={settings.receiptShowLegalName} />
                    <Toggle title="Show address" name="receiptShowAddress" defaultChecked={settings.receiptShowAddress} />
                  </Card>
                </>
              )}
              {section === "Streaks & milestones" && <Streaks />}
              {section === "My account" && <Account gate={gate} />}
            </fieldset>
          </form>
          {section === "Opening hours" && <SpecialDates gate={gate} today={today} />}
        </div>
      </div>
      {error && <p role="alert" className="rounded-[12px] bg-danger-bg p-4 text-danger">{error}</p>}
      {editable && (
        <div className={cn("sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border bg-surface px-5 py-4 shadow-lg", dirty ? "border-warning" : "border-border")}>
          <p role="status" className={cn("flex items-center gap-2.5", dirty ? "text-warning" : "text-fg-muted")}><span className={dirty ? "" : "text-success"}><NavIcon name={dirty ? "Alert" : "Check"} /></span>{dirty ? "You have unsaved changes" : "All changes saved"}</p>
          <div className="flex gap-2.5 max-md:w-full max-md:*:flex-1">
            <button type="button" className={secondary} disabled={!dirty || busy} onClick={() => { mark(false); report(""); reset((n) => n + 1); }}>Discard</button>
            <button form="settings" className={primary} disabled={!dirty || busy}>Save changes</button>
          </div>
        </div>
      )}
      {leaving && (
        <Overlay title="Discard unsaved changes?" subtitle={section} close={() => leave(undefined)}>
          <div className="space-y-4 p-6">
            <p>Your changes on this page haven’t been saved. If you open {leaving} now, they are lost.</p>
            <Actions><button className={secondary} onClick={() => leave(undefined)}>Keep editing</button><button className={danger} onClick={() => go(leaving)}>Discard changes</button></Actions>
          </div>
        </Overlay>
      )}
    </section>
  );
}

/** Figma 73:4846. The thresholds there are marked "Proposed", so the approved levels show read-only. */
function Streaks() {
  return (
    <>
      <Card name="Gym streak rule" subtitle="How the streak on a member’s Home is counted">
        <Details values={{ "Closed days": "Never break a streak", "Repeat visits": "Count once per day", "Auto-closed visits": "Still count" }} />
      </Card>
      <Card name="Milestone levels" subtitle="Open days in a row with a visit">
        <Table label="Milestone levels" rows={belts.map((b) => ({ id: b.name, ...b }))} columns={[{ name: "Level", cell: (b) => <span className="font-medium">{b.name}</span> }, { name: "Threshold", end: true, cell: (b) => b.days + " days" }]} />
        <Note>These levels are the same for every member and can’t be edited yet. A badge already earned is never taken away.</Note>
      </Card>
    </>
  );
}

function Account({ gate }: { gate: Desk["gate"] }) {
  const staff = useStaff(gate, 0);
  if (staff.status !== "ready") return <Pending query={staff} title="Your account" tiles={false} />;
  const me = staff.data.find((s) => s.userId === gate.session.userId);
  return (
    <>
      <Card name="My account" subtitle={me?.fullName + " · Owner"}>
        <div className="grid gap-4 md:grid-cols-2">
          <Field title="Name" value={me?.fullName ?? ""} disabled readOnly />
          <Field title="Email" value={me?.email ?? ""} disabled readOnly hint="Used to sign in" />
        </div>
      </Card>
      <Card name="Security">
        <div className={cn(row, "!border-0 !py-0")}>
          <span className="flex items-center gap-3"><span className="text-accent-text"><NavIcon name="Lock" /></span><span className="font-medium">Password<span className="block text-xs font-normal text-fg-muted">You choose a new one from a reset link</span></span></span>
          <Link className={small} href="/forgot-password">Change password</Link>
        </div>
      </Card>
      <Card name="Signed-in devices">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-border p-4">
          <span className="flex items-center gap-3"><span className="text-accent-text"><NavIcon name="AdminIconShield" /></span><span className="font-medium">This browser<span className="block text-xs font-normal text-fg-muted">Demo sign-in · stays in this browser</span></span></span>
          <Pill tone="success" dot>Current</Pill>
        </div>
      </Card>
      <Note>Name, email, two-step sign-in and other devices are managed by the sign-in service, which arrives with the backend. MuscleHub staff never see your password.</Note>
    </>
  );
}
