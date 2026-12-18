"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { useGate } from "@/features/auth/components/SessionGate";
import { useSettings, updateAccount } from "@/features/member/data";
import type { Preferences } from "@/services/contracts/member-account";
import type { GymId } from "@/types/primitives";
import { MemberPhoto, AccountIcon, accountColumn, groupTitle, groupCard, roundButton } from "./AccountUI";
import { DownloadAccount } from "./DownloadAccount";

const toggles: [keyof Preferences,string,string][] = [
  ["workouts","Workout reminders","On training days, 1 hour before your usual time"],
  ["membership","Membership reminders","7 days and 1 day before expiry"],
  ["announcements","Gym announcements","Holidays, closures, events"],
  ["achievements","Achievements","Streaks and personal records"],
];

function Row({ title, detail, href }: { title: string; detail: string; href?: string }) {
  const content = <span className="flex-1 text-glass-label">{title}<span className="mt-1 block text-glass-caption text-fg-muted">{detail}</span></span>;
  const style = "flex min-h-14 items-center gap-2 py-2";
  return href ? <Link href={href} className={style}>{content}<AccountIcon name="chevron" /></Link> : <div className={style}>{content}</div>;
}

export function Settings() {
  const gate = useGate();
  return gate ? <Panel gymId={gate.session.gymId} signOut={gate.signOut} /> : null;
}

function Panel({ gymId, signOut }: { gymId: GymId; signOut: () => Promise<void> }) {
  const data = useSettings(gymId);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  if (data.status === "loading") return <p role="status" className={accountColumn}>Loading settings…</p>;
  if (data.status === "error") return <button onClick={data.retry} className={accountColumn}>Couldn’t load settings. Try again</button>;
  const { preferences,requested } = data.data;
  return <div className={accountColumn}>
    <MemberPhoto name="settings" />
    <header className="flex items-center gap-3"><Link href="/app/profile" aria-label="Back to profile" className={roundButton}><AccountIcon name="back" /></Link><h1 className="text-glass-title font-semibold">Settings</h1></header>
    <section><h2 className={groupTitle}>Account</h2>
      <div className={groupCard}>
        <Row title="Edit contact details" detail="Phone and email" href="/app/profile/edit" />
        <Row title="Change password" detail="Update the password you sign in with" href="/app/settings/password" />
      </div>
    </section>
    <section><h2 className={groupTitle}>Notifications</h2>
      <div className={groupCard + " rounded-[32px]"}>
        {toggles.map(([key,title,detail]) => <button role="switch" aria-label={title} aria-checked={preferences[key]} disabled={busy} key={key} className="flex min-h-14 w-full items-center gap-2 py-2 text-start"
          onClick={async () => {
            setBusy(true);
            const result = await updateAccount(gymId,{type:"preferences", preferences:{...preferences,[key]:!preferences[key]}});
            setError(result.ok ? "" : result.message);
            setBusy(false);
          }}>
          <span className="flex-1 text-glass-label">{title}<span className="mt-1 block text-glass-caption text-fg-muted">{detail}</span></span>
          {preferences[key] ? <Image alt="" src="/images/member/support/on.svg" width={57} height={42} /> : <Image alt="" src="/images/member/support/off.svg" width={52} height={32} />}
        </button>)}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
    <section><h2 className={groupTitle}>Display</h2><div className={groupCard}>
      <Row title="Theme" detail="Dark (the member app is dark-only in v1)" />
      <Row title="Reduce transparency" detail="Follows your system setting" />
    </div></section>
    <section><h2 className={groupTitle}>Privacy</h2><div className={groupCard}>
      <DownloadAccount gymId={gymId} />
      <Row title={requested ? "Deletion requested" : "Request account deletion"} detail="Planned · demo request only" href="/app/settings/delete" />
    </div></section>
    <div className={groupCard}>
      <Row title="Help" detail="Help Center, FAQs, contact, report a problem" href="/app/help" />
      <Row title="About MuscleHub" detail="What the app does" href="/about" />
      <Row title="Legal & information" detail="Privacy, terms and policies" href="/app/help/legal" />
      <Row title="App version" detail="0.1.0 · Demo" />
    </div>
    <button className="min-h-14 rounded-full border border-border bg-surface text-glass-label text-danger-text" onClick={() => confirm.current?.showModal()}>Sign out</button>
    <dialog ref={confirm} aria-labelledby="sign-out" className="m-auto w-[calc(100%-4rem)] max-w-[329px] rounded-[32px] border border-border-strong bg-bg/80 text-center text-fg backdrop:bg-overlay backdrop:backdrop-blur-[12px]">
      <div className="flex flex-col items-center gap-3 bg-glass-float p-5">
        <span className="grid size-14 place-items-center rounded-full bg-warning-bg"><Image alt="" src="/images/member/support/alert.svg" width={26} height={26} /></span>
        <h2 id="sign-out" className="text-glass-heading">Sign out?</h2>
        <p className="text-glass-body-sm text-fg-muted">You’ll need your email and password to sign back in. Your workouts and progress stay saved.</p>
        <button className="min-h-14 w-full text-glass-label text-danger-text" onClick={() => void signOut()}>Sign out</button>
        <button className="min-h-14 w-full text-glass-label" onClick={() => confirm.current?.close()}>Cancel</button>
      </div>
    </dialog>
  </div>;
}
