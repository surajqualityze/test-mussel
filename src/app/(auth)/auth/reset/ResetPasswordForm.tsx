"use client";

import { useState } from "react";
import Link from "next/link";
import { resetPassword } from "@/features/auth/data";
import { FormAlert } from "../../_components/Field";
import { NewPasswordForm } from "../../_components/NewPasswordForm";
import { useSearchParam } from "../../_components/use-search-param";

/**
 * `/auth/reset?token=…` (AUTHENTICATION §3, C-54, C-55). A link works once and expires after 1 hour;
 * a newer request replaces it. Each case has its own message and a way to ask for a new link.
 */
export function ResetPasswordForm() {
  const token = useSearchParam("token");
  const [done, setDone] = useState(false);
  const [linkProblem, setLinkProblem] = useState<string | null>(null);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-heading-xl">Choose a new password</h1>
        <p className="text-body text-fg-muted">Pick one you don&apos;t use anywhere else.</p>
      </header>
      {token === undefined ? (
        <p role="status" className="text-body text-fg-muted">
          Checking your link…
        </p>
      ) : !token ? (
        <LinkProblem message="This reset link is incomplete. Open the link from the email again, or request a new one." />
      ) : done ? (
        <div className="space-y-5">
          <FormAlert tone="success">Your password is changed. Sign in with your new password.</FormAlert>
          <p className="text-body-sm text-fg-muted">Browser demo: the new password isn&apos;t stored. Sign in from the Demo data menu.</p>
          <Link href="/login" className="inline-block text-body-sm text-fg underline underline-offset-4">
            Go to sign in
          </Link>
        </div>
      ) : linkProblem ? (
        <LinkProblem message={linkProblem} />
      ) : (
        <NewPasswordForm
          token={token}
          submitLabel="Save new password"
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
