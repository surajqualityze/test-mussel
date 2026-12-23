"use client";

import { useState } from "react";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import { cn } from "@/lib/utils";
import { Card, Icon, Note } from "./ui/base";

interface Problem { message: string; fieldErrors?: Record<string, string> | undefined }

/** New password twice with the live rules (Figma 311:38500). Used by the first visit and by reset links. */
export function PasswordForm({ submit, label, avoid = [] }: { submit: (password: string, confirm: string) => Promise<Problem | null>; label: string; avoid?: readonly (string | null)[] }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Problem | null>(null);
  const rules: [string, boolean][] = [
    ["At least 10 characters", password.length >= 10],
    ["Not your username or email", password.length > 0 && !avoid.some((a) => a && a.toLowerCase() === password.toLowerCase())],
    ["Both entries match", password.length > 0 && password === confirm],
  ];
  const errors = failure?.fieldErrors ?? {};
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const missing = rules.find(([, ok]) => !ok);
        if (missing) return setFailure({ message: `Check this first: ${missing[0].toLowerCase()}.` });
        setBusy(true);
        setFailure(await submit(password, confirm));
        setBusy(false);
      }}
    >
      <Card className="flex flex-col gap-3.5">
        <GlassField label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <GlassField label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm ?? errors.confirmPassword} />
        <ul className="space-y-2">
          {rules.map(([text, ok]) => <li key={text} className="flex items-center gap-2 text-glass-note"><Icon name="check" size={16} className={cn(ok ? "text-success" : "text-fg-subtle")} />{text}<span className="sr-only">{ok ? " (done)" : " (not yet)"}</span></li>)}
        </ul>
        {failure && !Object.keys(errors).length && <Note tone="danger" live>{failure.message}</Note>}
        <GlassSubmit size="trainer" busy={busy}>{busy ? "Saving…" : label}</GlassSubmit>
      </Card>
    </form>
  );
}
