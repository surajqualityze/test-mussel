"use client";

import { useState } from "react";
import { resetPassword } from "@/features/auth/data";
import { useSearchParam } from "@/features/auth/use-search-param";
import { PasswordForm } from "../_components/PasswordForm";
import { Btn, Cta, Note, StateCard, Title } from "../_components/ui/base";
import { Page } from "../_components/ui/layout";

/** `/trainer/reset?token=…` (Figma 311:38500). A link works once, for 1 hour (C-54). */
export function ResetPassword() {
  const token = useSearchParam("token");
  const [state, setState] = useState<"form" | "done" | { problem: string }>("form");
  const problem = token === null || token === "" ? "This reset link is incomplete. Open the link from the email again, or request a new one." : typeof state === "object" ? state.problem : null;
  return (
    <main className="mx-auto w-full max-w-[425px] px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 md:pt-16">
      <Page title="New password" back="/trainer/login" close>
        {state === "done" ? (
          <StateCard icon="check" tone="success" title="Password updated" actions={<Cta href="/trainer/login">Sign in</Cta>}><p>Sign in with your new password. The shared demo accounts keep their demo password.</p></StateCard>
        ) : problem ? (
          <StateCard icon="alert" tone="danger" title="This link doesn’t work" actions={<Btn href="/trainer/forgot-password">Request a new link</Btn>}><p role="alert">{problem}</p></StateCard>
        ) : (
          <>
            <Title light="Choose a new" bold="password" />
            <PasswordForm
              label="Update password"
              submit={async (password, confirmPassword) => {
                const result = await resetPassword({ token: token ?? "", password, confirmPassword });
                if (result.ok) { setState("done"); return null; }
                if (result.fieldErrors?.token ?? result.details?.token) setState({ problem: result.fieldErrors?.token ?? result.message });
                return result;
              }}
            />
            <Note icon="lock">Updating your password signs you out on other devices.</Note>
          </>
        )}
      </Page>
    </main>
  );
}
