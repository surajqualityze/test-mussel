"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { acceptInvite, inspectInvite } from "@/features/auth/data";
import { useSearchParam } from "@/features/auth/use-search-param";
import { first, midWhen } from "@/features/trainer/format";
import { useGymClock } from "@/features/member/data";
import type { InvitePreview } from "@/services/contracts/auth";
import { PasswordForm } from "../_components/PasswordForm";
import { Btn, Card, KV, Skeleton, StateCard, Title } from "../_components/ui/base";
import { Page } from "../_components/ui/layout";

const problems: Record<Exclude<InvitePreview["status"], "valid">, [title: string, text: string]> = {
  expired: ["This link has expired", "Invitations work for 24 hours. Ask the gym owner for a new link."],
  used: ["This link was already used", "Your account exists. Sign in with your email and the password you chose."],
  replaced: ["A newer invitation was sent", "Use the link in the latest email. Earlier links stop working."],
  revoked: ["This invitation is no longer valid", "Contact the gym owner if you think this is a mistake."],
  invalid: ["This link is incomplete or wrong", "Open the link from the email again, or ask the gym owner for a new one."],
};

/** `/trainer/invite?token=…`: a trainer's first access. Opening the link never uses it; setting the password does. */
export function AcceptInvite() {
  const param = useSearchParam("token");
  // Kept in memory only: the effect below takes the token out of the address bar.
  const [token, setToken] = useState<string | null>(null);
  if (param && token === null) setToken(param);
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const router = useRouter();
  const clock = useGymClock();

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    window.history.replaceState(null, "", "/trainer/invite");
    void inspectInvite(token).then((r) => { setFailure(r.ok ? null : r.message); if (r.ok) setInvite(r.data); });
  }, [token, attempt]);

  const missing = param !== undefined && !param && !token;
  return (
    <main className="mx-auto w-full max-w-[425px] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 md:pt-16">
      <Page title="Trainer invitation" back="/trainer/login" close>
        {failure ? (
          <StateCard icon="offline" tone="danger" title="We couldn’t check this link" actions={<Btn onClick={() => setAttempt(attempt + 1)}>Try again</Btn>}><p role="alert">{failure}</p></StateCard>
        ) : missing || (invite && invite.status !== "valid") ? (
          <Problem status={invite && invite.status !== "valid" ? invite.status : "invalid"} />
        ) : invite?.status === "valid" && clock ? (
          <>
            <Title overline={`Invited by ${invite.gym}`} light="Choose a" bold="password" />
            <p className="text-glass-lead text-fg-muted">Welcome, {first(invite.fullName)}. Set a password to create your trainer account.</p>
            <Card className="py-1"><dl className="divide-y divide-divider"><KV label="Email">{invite.email}</KV><KV label="Link works until">{midWhen(invite.expiresAt, clock.now)}</KV></dl></Card>
            <PasswordForm
              label="Set password"
              avoid={[invite.email, invite.username]}
              submit={async (password, confirmPassword) => {
                const result = await acceptInvite({ token: token!, password, confirmPassword });
                if (result.ok) { router.replace("/trainer"); return null; }
                if (result.code === "INVITE_EXPIRED") {
                  const again = await inspectInvite(token!);
                  if (again.ok) setInvite(again.data);
                }
                return result;
              }}
            />
          </>
        ) : <Skeleton />}
      </Page>
    </main>
  );
}

function Problem({ status }: { status: keyof typeof problems }) {
  const [title, text] = problems[status];
  return <StateCard icon="alert" tone="danger" title={title} actions={<Btn href="/trainer/login">{status === "used" ? "Sign in" : "Back to sign in"}</Btn>}><p role="alert">{text}</p></StateCard>;
}
