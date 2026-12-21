"use client";

import { useState } from "react";
import Link from "next/link";
import { RecoveryHeader, RecoveryResult } from "../../_components/Recovery";
import { resetPassword } from "@/features/auth/data";
import { FormAlert } from "../../_components/Field";
import { NewPasswordForm } from "../../_components/NewPasswordForm";
import { useSearchParam } from "@/features/auth/use-search-param";

/**
 * `/auth/reset?token=…` (AUTHENTICATION §3, C-54, C-55). A link works once and expires after 1 hour;
 * a newer request replaces it. Each case has its own message and a way to ask for a new link.
 */
export function ResetPasswordForm() {
  const token = useSearchParam("token");
  const [done, setDone] = useState(false);
  const [linkProblem, setLinkProblem] = useState<string | null>(null);

  if (done) return <RecoveryResult>
    <p className="text-glass-body-sm text-fg-muted">This demo doesn’t store new passwords. Use the original demo credentials to sign in.</p>
  </RecoveryResult>;

  return (
    <div className="space-y-6">
      <RecoveryHeader hint="Use 10 to 72 characters. Avoid a password you use anywhere else.">Choose a new password</RecoveryHeader>
      {token === undefined ? (
        <p role="status" className="text-body text-fg-muted">
          Checking your link…
        </p>
      ) : !token ? (
        <LinkProblem message="This reset link is incomplete. Open the link from the email again, or request a new one." />
      ) : linkProblem ? (
        <LinkProblem message={linkProblem} />
      ) : (
        <NewPasswordForm
          token={token}
          recovery submitLabel="Update password"
          submit={async (input) => {
            const result = await resetPassword(input);
            if (result.ok) setDone(true);
            return result;
          }}
          onFailure={(failure) => setLinkProblem(failure ? (failure.fieldErrors?.token ?? failure.message) : null)}
        />
      )}
    </div>
  );
}

function LinkProblem({ message }: { message: string }) {
  return (
    <div className="space-y-5">
      <FormAlert tone="error">{message}</FormAlert>
      <Link href="/forgot-password" className="inline-block text-body-sm text-fg underline underline-offset-4">
        Request a new link
      </Link>
    </div>
  );
}
