"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { landingAfterSignIn } from "@/features/auth/access";
import { acceptInvite } from "@/features/auth/data";
import { replaceTo } from "@/features/auth/navigate";
import type { ActionResult } from "@/lib/result";
import { FormAlert } from "../../_components/Field";
import { NewPasswordForm } from "../../_components/NewPasswordForm";
import { useSearchParam } from "../../_components/use-search-param";

type Failure = Extract<ActionResult<never>, { ok: false }>;
type Problem = { message: string; signIn: boolean };

/** What to tell the member about an invite link that can't be used (AUTHENTICATION §6). */
function problemFor(failure: Failure): Problem {
  if (failure.code === "INVITE_EXPIRED" && failure.details?.alreadyAccepted) return { message: "This invite was already accepted. Sign in with your email instead.", signIn: true };
  if (failure.code === "INVITE_EXPIRED" && failure.details?.replacedByNewerInvite)
    return { message: "A newer invite was sent. Use the link in the latest email.", signIn: false };
  return { message: failure.fieldErrors?.token ?? failure.message, signIn: false };
}

/**
 * `/auth/accept-invite?token=…` (AUTHENTICATION §3). The member sets a password and lands in the
 * app. Invites expire after 7 days (A-18); a resent invite replaces the earlier link.
 * shortcut: no gym or first-name greeting and no consent step: the contract has no invite lookup
 * or consent fields yet (Q-04); add them with the Phase 1B auth contract.
 */
export function AcceptInviteForm() {
  const router = useRouter();
  const token = useSearchParam("token");
  const [problem, setProblem] = useState<Problem | null>(null);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-heading-xl">Join MuscleHub</h1>
        <p className="text-body text-fg-muted">Choose a password for your member account. You&apos;ll use it with your email to sign in.</p>
      </header>
      {token === undefined ? (
        <p role="status" className="text-body text-fg-muted">
          Checking your invite…
        </p>
      ) : !token ? (
        <ProblemView problem={{ message: "This invite link is incomplete. Open the link from the email again, or ask reception to resend it.", signIn: false }} />
      ) : problem ? (
        <ProblemView problem={problem} />
      ) : (
        <NewPasswordForm
          token={token}
          submitLabel="Create account"
          submit={async (input) => {
            const result = await acceptInvite(input);
            if (result.ok) replaceTo(router, landingAfterSignIn(result.data, null));
            return result;
          }}
          onFailure={(failure) => setProblem(failure && problemFor(failure))}
        />
      )}
    </div>
  );
}

function ProblemView({ problem }: { problem: Problem }) {
  return (
    <div className="space-y-5">
      <FormAlert tone="error">{problem.message}</FormAlert>
      {problem.signIn && (
        <Link href="/login" className="inline-block text-body-sm text-fg underline underline-offset-4">
          Go to sign in
        </Link>
      )}
    </div>
  );
}
