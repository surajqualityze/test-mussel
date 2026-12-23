"use client";

import Link from "next/link";
import { useState } from "react";
import { GlassField, GlassSubmit } from "@/features/auth/components/glass";
import { requestReset } from "@/features/auth/data";
import { Btn, Card, Cta, IconDisc, Note, Title } from "../_components/ui/base";
import { Page } from "../_components/ui/layout";

/** Trainer password reset (Figma 311:38394, 311:38447). The answer never says whether the account exists. */
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(0);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    const result = await requestReset({ email: email.trim() });
    setBusy(false);
    if (!result.ok) return setError(result.fieldErrors?.email ?? result.message);
    setError(undefined);
    setSent((n) => n + 1);
  };

  return (
    <main className="mx-auto w-full max-w-[425px] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 md:pt-16">
      {sent ? (
        <Card tone="strong" className="mt-[min(8rem,14dvh)] flex flex-col items-center gap-3 rounded-[32px] p-6 text-center">
          <IconDisc name="mail" size={64} tone="success" />
          <Title light="Check your" bold="inbox" />
          <p role="status" className="text-glass-lead text-fg-muted">If {email.trim()} has a trainer account, a reset link is on its way. It expires in 1 hour.</p>
          <Cta href="/trainer/login">Back to sign in</Cta>
          <Btn look="ghost" disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Resend link"}</Btn>
          {sent > 1 && <p role="status" className="text-glass-note text-fg-muted">Sent again. Only the latest link works.</p>}
          {error && <Note tone="danger" live>{error}</Note>}
          <p className="text-glass-caption text-fg-muted">No email is sent in this demo. Find the link in the <Link href="/admin/_dev/outbox" className="underline">demo outbox</Link>.</p>
        </Card>
      ) : (
        <Page title="Reset password" back="/trainer/login">
          <Title overline="Trainer portal" light="Forgot your" bold="password?" />
          <p className="text-glass-lead text-fg-muted">Enter the email your gym used to invite you. We’ll send a reset link that works for 1 hour.</p>
          <form noValidate onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <Card className="flex flex-col gap-3.5">
              <GlassField label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
              <GlassSubmit size="trainer" busy={busy}>{busy ? "Sending…" : "Send reset link"}</GlassSubmit>
            </Card>
          </form>
          <Note icon="shield">For privacy we show the same message whether or not the email has an account.</Note>
        </Page>
      )}
    </main>
  );
}
