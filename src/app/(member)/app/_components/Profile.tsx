"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useGate } from "@/features/auth/components/SessionGate";
import { useSearchParam } from "@/features/auth/use-search-param";
import { saveWeeklyGoal, useMe, useWeeklyGoal } from "@/features/member/data";
import { formatDay } from "@/features/member/home-model";
import type { GymId, MemberId } from "@/types/primitives";
import { DownloadAccount } from "./DownloadAccount";
import { AccountIcon, MemberPhoto, accountColumn, groupCard, groupTitle, roundButton } from "./AccountUI";
import dynamic from "next/dynamic";
import { Glyph } from "./ProfileFields";

const ProfileForm = dynamic(() => import("./ProfileForm").then((m) => m.ProfileForm));
const edit = "/app/profile/edit";

export function EditProfile() {
  const session = useGate()?.session;
  return session ? <ProfileForm gymId={session.gymId} edit /> : null;
}

export function Profile() {
  const session = useGate()?.session;
  return session ? <ProfileDetails gymId={session.gymId} /> : null;
}

function ProfileDetails({ gymId }: { gymId: GymId }) {
  const me = useMe(gymId);
  const updated = useSearchParam("updated");
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!updated) return;
    const timer = setTimeout(() => setHidden(true), 3500);
    return () => clearTimeout(timer);
  }, [updated]);
  if (me.status === "loading") return <p role="status" className={accountColumn}>Loading profile…</p>;
  if (me.status === "error") return <button onClick={me.retry} className={accountColumn}>Couldn’t load profile. Try again</button>;
  const m = me.data;
  const emergency = m.emergencyContact;
  const percent = Math.round([m.photoPath, m.gender, m.dateOfBirth, m.phone, m.address, emergency.name && emergency.phone && emergency.relationship].filter(Boolean).length / 6 * 100);
  const names = m.fullName.split(" ");
  return <div className={accountColumn}>
    <MemberPhoto name="profile" />
    <header className="flex items-center justify-between">
      <h1 className="text-glass-title font-semibold">Profile</h1>
      <Link href="/app/settings" aria-label="Settings" className={roundButton}><AccountIcon name="settings" /></Link>
    </header>
    {updated && !hidden && <p role="status" className="fixed inset-x-4 top-4 z-10 mx-auto max-w-[361px] rounded-2xl bg-bg px-4 py-3 text-glass-label">Profile updated</p>}
    <section className="flex flex-col items-center gap-2.5 text-center">
      <Link aria-label="Edit profile photo" href={edit} className="relative grid size-[88px] place-items-center rounded-full border border-border bg-surface backdrop-blur-[12px]">
        {m.photoPath?.startsWith("data:image/jpeg;base64,") ? <Image unoptimized src={m.photoPath} alt="" fill className="rounded-full object-cover" /> :
          <span className="text-glass-title font-semibold text-accent-fg">{names.slice(0,2).map((n) => n[0]).join("")}</span>}
        <span className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full bg-accent"><Glyph name="camera" size={16} /></span>
      </Link>
      <h2 className="max-w-full text-glass-title [overflow-wrap:anywhere]">{names[0]} <span className="font-semibold">{names.slice(1).join(" ")}</span></h2>
      <div className="flex items-center gap-2 text-glass-body">{m.memberCode}<span className="flex items-center gap-1.5 rounded-full bg-accent-fg px-3 py-1.5 text-glass-caption"><span className="size-[7px] rounded-full bg-live shadow-live" />Active</span></div>
      <p className="text-glass-caption text-fg-muted">Member since {formatDay(m.joinedOn, {month:"short",year:"numeric"})} · Profile {percent}% complete</p>
    </section>
    <Details title="Contact" rows={[["Phone",m.phone],["Email · Managed by gym administration",m.email,true],["Address",m.address]]} />
    <Details title="Personal" rows={[["Gender",m.gender?.replaceAll("_"," ").replace(/^./, (letter) => letter.toUpperCase())],["Date of birth",m.dateOfBirth?.split("-").reverse().join(" / ")]]} />
    <Details title="Emergency contact" rows={[["Name and relationship",[emergency.name,emergency.relationship].filter(Boolean).join(" · ")],["Phone",emergency.phone]]} />
    <WeeklyGoal gymId={gymId} memberId={m.id} />
    <div className="space-y-3">
      <Link href="/app/notifications" className="flex min-h-[66px] items-center gap-3 rounded-[20px] border border-border bg-surface-glass px-3"><AccountIcon name="bell" /><span className="flex-1 text-glass-label">Notifications</span><AccountIcon name="chevron" /></Link>
      <DownloadAccount gymId={gymId} />
      <Link href="/app/help" className="flex min-h-[66px] items-center gap-3 rounded-[20px] border border-border bg-surface-glass px-3"><AccountIcon name="help" /><span className="flex-1 text-glass-label">Help<span className="block text-glass-caption text-fg-muted">Front desk contact, FAQs</span></span><AccountIcon name="chevron" /></Link>
    </div>
  </div>;
}

function Details({ title, rows }: { title: string; rows: [string, string | undefined | null, boolean?][] }) {
  return <section aria-label={title}>
    <h2 className={groupTitle}>{title}</h2>
    <div className={groupCard}>{rows.map(([label,value,locked]) => (
      <div key={label} className="flex min-h-11 items-center justify-between gap-2">
        <div className="min-w-0 py-0.5"><p className="text-glass-label [overflow-wrap:anywhere]">{value || "Not set"}</p><p className="text-glass-caption text-fg-muted">{label}</p></div>
        {locked ? <AccountIcon name="locked" size={16} /> : <Link className="grid size-11 place-items-center justify-end text-glass-label" href={edit} aria-label={"Edit "+label}>Edit</Link>}
      </div>
    ))}</div>
  </section>;
}

function WeeklyGoal({ gymId, memberId }: { gymId: GymId; memberId: MemberId }) {
  const goal = useWeeklyGoal(gymId,memberId);
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  if (goal.status === "error") return <button onClick={goal.retry}>Retry weekly goal</button>;
  if (goal.status === "loading") return <p role="status">Loading weekly goal…</p>;
  const target = goal.data.weeklyWorkoutGoal;
  async function change(next: number) {
    setSaving(true);
    const result = await saveWeeklyGoal(gymId,next);
    setMessage(result.ok ? "Your new goal starts next Monday." : result.message);
    setSaving(false);
  }
  return <section><h2 className={groupTitle}>Weekly goal</h2>
    <div className="flex items-center gap-2 rounded-[20px] border border-border-strong bg-surface-glass px-3 py-1 backdrop-blur-[20px]">
      <div className="flex-1"><p className="text-glass-label">{target} {target === 1 ? "workout" : "workouts"} a week</p><p className="text-glass-caption text-fg-muted">Counts toward your workout streak</p></div>
      <button aria-label="Decrease weekly goal" disabled={saving || target <= 1} className={roundButton} onClick={() => void change(target-1)}><AccountIcon name="minus" size={18} /></button>
      <button aria-label="Increase weekly goal" disabled={saving || target >= 7} className="grid size-11 place-items-center rounded-full bg-accent" onClick={() => void change(target+1)}><AccountIcon name="plus" size={18} /></button>
    </div>
    <p role="status" className="text-glass-caption">{message}</p>
  </section>;
}
