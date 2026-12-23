"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MemberAuthBackdrop } from "@/features/auth/components/MemberAuthBackdrop";
import { GlassSubmit } from "@/features/auth/components/glass";
import { advanceOnboarding, setFirstPassword } from "@/features/auth/data";
import type { Gate } from "@/features/auth/components/SessionGate";
import { DemoBadge } from "@/features/demo/components/DemoBadge";
import { ProfileForm } from "./ProfileForm";
import { LockedField, Glyph } from "./ProfileFields";

export default function FirstVisit({ gate, photo, homePhoto }: { gate: Gate; photo: string; homePhoto: string }) {
  const { onboarding, fullName, email } = gate.session;
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const saved = onboarding === "saved";
  const password = onboarding === "password";
  return (
    <main data-surface="glass" className="relative isolate min-h-dvh font-glass text-fg">
      {saved ? <Image src={homePhoto} alt="" fill sizes="100vw" className="-z-10 object-cover" /> : <MemberAuthBackdrop photo={photo} />}
      <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-4"><DemoBadge /></div>
      <div className={"mx-auto flex max-w-[425px] flex-col px-4 pb-[calc(4rem+env(safe-area-inset-bottom))] " + (saved ? "gap-4 " : "gap-5 ") + (password ? "pt-24" : "pt-[62px]")}>
        {password && !started && <>
          <header className="space-y-2">
            <p className="text-glass-caption text-fg-subtle uppercase">Welcome, {fullName?.split(" ")[0]}</p>
            <h1 className="text-glass-title">Welcome to MuscleHub!</h1>
            <p className="text-glass-body text-fg-muted">Your gym has created your account. Let’s get your profile ready before you begin your fitness journey.</p>
          </header>
          <div className="space-y-2.5">
            {[
              ["lock", "Set your own password", "Takes a few seconds"],
              ["person", "Complete your profile", "Optional · you can finish later"],
            ].map(([icon, title, detail]) => (
              <div key={icon} className="flex items-center gap-3 rounded-[20px] border border-border bg-surface px-3 py-2.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface"><Glyph name={icon!} /></span>
                <div><p className="text-glass-label">{title}</p><p className="mt-1 text-glass-caption text-fg-subtle">{detail}</p></div>
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setStarted(true); }}><GlassSubmit size="member" busy={false}>Continue</GlassSubmit></form>
          <button className="min-h-14 text-glass-label" onClick={() => void gate.signOut()}>Sign out</button>
        </>}
        {password && started && <PasswordStep email={email} />}
        {onboarding === "profile" && <ProfileForm gymId={gate.session.gymId} />}
        {saved && <>
          <h1 className="text-glass-heading">Profile</h1>
          <section className="flex flex-col items-center gap-3 rounded-[32px] border border-border-strong bg-glass-float p-6 text-center backdrop-blur-[24px]">
            <span className="grid size-16 place-items-center rounded-full border border-border bg-surface"><Glyph name="saved" size={28} /></span>
            <h2 className="text-glass-heading">You’re all set</h2>
            <p className="text-glass-body text-fg-muted">Your profile has been saved. You can return to Home and finish any missing details later.</p>
          </section>
          <form onSubmit={async (e) => {
            e.preventDefault();
            const result = await advanceOnboarding("home");
            if (!result.ok) setError(result.message);
            else router.replace("/app");
          }}><GlassSubmit size="member" busy={false}>Go to Home</GlassSubmit></form>
          {error && <p role="alert">{error}</p>}
        </>}
      </div>
    </main>
  );
}

function PasswordStep({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [health, setHealth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const short = password.length < 10;
  const mismatch = confirm !== password;
  const strength = !password ? 0 : short ? 1 : password.length < 12 ? 2 : password.length < 16 ? 3 : 4;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!privacy || !health || short || mismatch || busy) return;
    setBusy(true);
    const result = await setFirstPassword({ password, confirmPassword: confirm, privacy, health });
    if (!result.ok) setError(result.fieldErrors?.password ?? result.message);
    setBusy(false);
  }
  return <>
    <header className="space-y-2">
      <p className="text-glass-caption text-fg-subtle uppercase">Step 1 of 2</p>
      <h1 className="text-glass-title">Set your own password</h1>
      <p className="text-glass-body text-fg-muted">Replace the temporary password your gym gave you. Only you will know the new one.</p>
    </header>
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <LockedField label="Email" value={email} />
      <PasswordField label="New password" value={password} change={(v) => { setPassword(v); setError(""); }}
        error={password && short ? "Use at least 10 characters. This one has " + password.length + "." : error} />
      <div>
        <div aria-hidden className="mb-2 flex gap-1.5">{[1,2,3,4].map((n) => <span key={n} className={"h-1.5 flex-1 rounded-full " + (strength >= n ? "bg-accent" : "bg-glass-float")} />)}</div>
        <p className="text-glass-caption text-fg-muted">{short ? "Too short" : "Length met"} · {password.length} characters</p>
      </div>
      <PasswordField label="Confirm new password" value={confirm} change={setConfirm} error={confirm && mismatch ? "Passwords don’t match." : ""} />
      <div>
        <Consent checked={privacy} change={setPrivacy}>I agree to the privacy terms.</Consent>
        <Consent checked={health} change={setHealth}>I consent to MuscleHub storing my fitness and health data to track my progress.</Consent>
      </div>
      <fieldset disabled={busy || short || mismatch || !privacy || !health} className="disabled:opacity-50">
        <GlassSubmit size="member" busy={busy}>Save password</GlassSubmit>
      </fieldset>
      <p className="text-glass-caption text-fg-muted">Demo only. Use a made-up password, never a real one. The shared demo member still signs in with demo-password afterwards.</p>
    </form>
  </>;
}

function Consent({ checked, change, children }: { checked: boolean; change: (v: boolean) => void; children: React.ReactNode }) {
  return <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5 text-glass-body-sm">
    <span className="relative grid size-6 shrink-0 place-items-center">
      <input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} className="absolute inset-0 appearance-none rounded-[8px] border border-border-strong checked:bg-accent" />
      {checked && <span className="pointer-events-none relative"><Glyph name="check" size={16} /></span>}
    </span>{children}
  </label>;
}

function PasswordField({ label, value, change, error }: { label: string; value: string; change: (v: string) => void; error: string }) {
  const [visible, setVisible] = useState(false);
  const id = label === "New password" ? "new-password" : "confirm-password";
  return <div className="space-y-2">
    <label htmlFor={id} className="block text-glass-label text-fg-muted">{label}</label>
    <div className="relative">
      <input id={id} type={visible ? "text" : "password"} autoComplete="new-password" maxLength={72} value={value}
        onChange={(e) => change(e.target.value)} aria-invalid={!!error} aria-describedby={error ? id+"-error" : undefined}
        className="h-[54px] w-full rounded-[16px] border border-border-strong bg-surface-raised ps-4 pe-14 text-glass-body outline-none backdrop-blur-[12px] focus:border-accent aria-invalid:border-danger" />
      <button type="button" aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()} aria-pressed={visible}
        onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-1 grid w-11 place-items-center"><Glyph name="eye" /></button>
    </div>
    {error && <p id={id+"-error"} role="alert" className="text-glass-caption text-danger-text">{error}</p>}
  </div>;
}
