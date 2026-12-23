"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import type { Gate } from "@/features/auth/components/SessionGate";
import { usernameFree } from "@/features/trainer/data";
import { first } from "@/features/trainer/format";
import { cn } from "@/lib/utils";
import type { TrainerView } from "@/services/contracts/trainer";
import { PasswordForm } from "./PasswordForm";
import { usePortal } from "./portal";
import { ProfileFields, profileValue } from "./ProfileFields";
import { Card, Cta, Icon, Note, RoundButton, Title } from "./ui/base";
import { useRun } from "./use-run";

/**
 * A trainer's first visit: the owner created the account, so there is no registration. New password,
 * then username (Figma 311:38548…38650), then profile, then the dashboard. A reload returns to the step.
 */
export function Setup({ gate, view }: { gate: Gate; view: TrainerView }) {
  const step = gate.session.onboarding === "password" ? 1 : view.profile.username ? 3 : 2;
  const Step = [PasswordStep, UsernameStep, ProfileStep][step - 1]!;
  return (
    <>
      <div className="grid grid-cols-[44px_1fr_44px] items-center gap-2">
        <RoundButton icon="close" label="Sign out" onClick={() => void gate.signOut()} />
        <p className="text-center text-glass-heading">Set up your account</p>
      </div>
      <Step key={step} view={view} overline={`Invited by ${view.gym} · Step ${step} of 3`} />
    </>
  );
}

interface StepProps { view: TrainerView; overline: string }

function PasswordStep({ view, overline }: StepProps) {
  const { run } = usePortal();
  return (
    <>
      <Title overline={overline} light="Choose a new" bold="password" />
      <p className="text-glass-lead text-fg-muted">Welcome, {first(view.name)}. Your gym gave you a temporary password. Replace it before you continue.</p>
      <PasswordForm label="Continue" avoid={[view.email]} submit={(password, confirm) => run({ type: "password", password, confirm })} />
      <Note icon="lock">Demo only. Use a made-up password: it won’t be stored. Next time, sign in with the shared demo password.</Note>
    </>
  );
}

const shape = (u: string): [string, boolean][] => [
  ["3–30 characters: a–z, 0–9, dot or underscore", /^[a-z0-9._]{3,30}$/.test(u)],
  ["Starts with a letter; no spaces (we trim them)", /^[a-z]\S*$/.test(u)],
];

function UsernameStep({ view, overline }: StepProps) {
  const { gate } = usePortal();
  const { go, busy, problem } = useRun();
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState<{ name: string; free: boolean } | null>(null);
  const username = value.trim();
  const rules = shape(username);
  const valid = rules.every(([, ok]) => ok);
  const gym = gate.session.gymId;
  useEffect(() => {
    if (!valid) return;
    let current = true;
    const timer = window.setTimeout(() => void usernameFree(gym, username).then((free) => current && setChecked({ name: username, free }), () => undefined), 300);
    return () => { current = false; window.clearTimeout(timer); };
  }, [gym, username, valid]);
  const answer = valid && checked?.name === username ? checked.free : null;
  const error = !username ? undefined : !/^[a-z0-9._]*$/.test(username) ? "Use lowercase letters, numbers, dots or underscores only." : answer === false ? `${username} is already taken. Try another.` : undefined;
  const base = first(view.name).toLowerCase().replace(/[^a-z]/g, "") || "coach";
  const list: [string, boolean][] = [...rules, ["Unique across all members and trainers", answer === true]];
  return (
    <>
      <Title overline={overline} light="Choose a" bold="username" />
      <p className="text-glass-lead text-fg-muted">Your username is how members and your gym find you. It is unique across every MuscleHub gym.</p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (answer) void go({ type: "username", username }); }}>
        <Card className="flex flex-col gap-3">
          <GlassField label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={value} onChange={(e) => setValue(e.target.value)} error={error ?? problem ?? undefined} />
          <p role="status" className={cn("text-glass-note text-success", answer !== true && "sr-only")}>{answer && <><Icon name="check" size={16} className="mr-2 inline" />{username} is available</>}</p>
          {(answer === false || !username) && (
            <div className="space-y-2">
              <p className="text-glass-caption text-fg-subtle">Suggestions</p>
              <div className="flex flex-wrap gap-2">{[`${base}.trains`, `${base}.coach`, `${base}_fit`].filter((s) => s !== username).map((s) => <button key={s} type="button" onClick={() => setValue(s)} className="h-9 cursor-pointer rounded-full border border-border bg-surface-raised px-4 text-glass-label hover:bg-surface-glass">{s}</button>)}</div>
            </div>
          )}
          <ul className="space-y-2">{list.map(([text, ok]) => <li key={text} className="flex gap-2 text-glass-caption text-fg-muted"><Icon name={ok || !username ? "check" : error ? "close" : "clock"} size={14} className={cn(ok ? "text-fg" : "", error && !ok && "text-danger-text")} />{text}</li>)}</ul>
          <div className={cn(!answer && "opacity-40")}><GlassSubmit size="trainer" busy={busy} disabled={!answer}>Continue</GlassSubmit></div>
        </Card>
      </form>
      <Note>You can’t change your username yourself later. Ask your gym owner; a change shows everywhere at once and your history stays linked to your account ID.</Note>
    </>
  );
}

function ProfileStep({ view, overline }: StepProps) {
  const router = useRouter();
  const { go, busy, problem, errors } = useRun();
  const [value, setValue] = useState(() => profileValue(view));
  return (
    <>
      <Title overline={overline} light="Complete your" bold="profile" />
      <p className="text-glass-lead text-fg-muted">Members see this when they choose a trainer. You can change it later from Profile.</p>
      <ProfileFields view={view} value={value} onChange={setValue} errors={errors} />
      {problem && <Note tone="danger" live>Check the highlighted details and try again.</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "profile", value }, `Welcome to ${view.gym}, ${first(view.name)}`).then((ok) => { if (ok) router.replace("/trainer"); })}>{busy ? "Saving…" : "Open my dashboard"}</Cta>
    </>
  );
}
