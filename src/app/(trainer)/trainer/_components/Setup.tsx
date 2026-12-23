"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import type { Gate } from "@/features/auth/components/SessionGate";
import { usernameFree } from "@/features/trainer/data";
import { first } from "@/features/trainer/format";
import { cn } from "@/lib/utils";
import type { TrainerView } from "@/services/contracts/trainer";
import { usePortal } from "./portal";
import { ProfileFields, profileValue } from "./ProfileFields";
import { Card, Cta, Icon, Note, RoundButton, Title } from "./ui/base";
import { useRun } from "./use-run";

/**
 * A trainer's first visit, after the invitation set their password: username (Figma 311:38548…38650), then
 * profile. That sends the account to the owner, who opens the portal. A reload returns to the step.
 */
export function Setup({ gate, view }: { gate: Gate; view: TrainerView }) {
  const Step = view.setup === "profile" ? ProfileStep : UsernameStep;
  return (
    <>
      <div className="grid grid-cols-[44px_1fr_44px] items-center gap-2">
        <RoundButton icon="close" label="Sign out" onClick={() => void gate.signOut()} />
        <p className="text-center text-glass-heading">Set up your account</p>
      </div>
      <Step key={view.setup} view={view} overline={`Invited by ${view.gym} · Step ${view.setup === "profile" ? 2 : 1} of 2`} />
    </>
  );
}

interface StepProps { view: TrainerView; overline: string }

const shape = (u: string): [string, boolean][] => [
  ["3–30 characters: a–z, 0–9, dot or underscore", /^[a-z0-9._]{3,30}$/.test(u)],
  ["Starts with a letter; no spaces (we trim them)", /^[a-z]\S*$/.test(u)],
];

function UsernameStep({ view, overline }: StepProps) {
  const { gate } = usePortal();
  const { go, busy, problem } = useRun();
  const [value, setValue] = useState(view.profile.username);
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
      <p className="text-glass-lead text-fg-muted">Your username is how members and your gym find you. The gym suggested one: keep it or change it now.</p>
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
      <p className="text-glass-lead text-fg-muted">Members see this when they choose a trainer. The gym owner reviews it before your account opens.</p>
      <ProfileFields view={view} value={value} onChange={setValue} errors={errors} />
      {problem && <Note tone="danger" live>Check the highlighted details and try again.</Note>}
      <Cta disabled={busy} onClick={() => void go({ type: "profile", value }, "Sent to the gym owner").then((ok) => { if (ok) router.replace("/trainer"); })}>{busy ? "Saving…" : "Send for approval"}</Cta>
    </>
  );
}
