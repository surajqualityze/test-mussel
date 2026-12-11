"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { landingAfterSignIn } from "@/features/auth/access";
import { demoSignIn, signIn, useSession } from "@/features/auth/data";
import { replaceTo } from "@/features/auth/navigate";
import { signInSchema, type SignInInput } from "@/services/contracts/auth";
import { Field, FormAlert, PasswordField } from "../_components/Field";
import { useSearchParam } from "../_components/use-search-param";

/**
 * `/login` (AUTHENTICATION §3–4). Errors stay generic ("Email or password is incorrect"). A user
 * who is already signed in, or signs in from the "Demo data" menu, goes straight to where they
 * belong, honouring a safe `?next=`.
 */
export function LoginForm() {
  const router = useRouter();
  const next = useSearchParam("next");
  const session = useSession();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<SignInInput>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;

  const signedIn = session.status === "ready" ? session.session : null;
  useEffect(() => {
    if (signedIn && next !== undefined) replaceTo(router, landingAfterSignIn(signedIn, next));
  }, [signedIn, next, router]);

  async function onSubmit(values: SignInInput) {
    setFormError(null);
    const result = await signIn(values);
    if (result.ok) return; // the effect above redirects once the session updates
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (field === "email" || field === "password") form.setError(field, { message });
    }
    if (!result.fieldErrors) setFormError(result.message);
  }

  if (signedIn) {
    return (
      <p role="status" className="text-body text-fg-muted">
        Signed in as {signedIn.fullName ?? signedIn.email}. Taking you to the right place…
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-heading-xl">Sign in</h1>
        <p className="text-body text-fg-muted">For MuscleHub members and staff.</p>
      </header>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        {session.status === "error" && (
          // The demo runtime didn't download (C-63). Signing in also tries again.
          <FormAlert tone="error">
            <span className="flex flex-wrap items-center justify-between gap-3">
              Sign-in couldn&apos;t finish loading. Check your connection, then try again.
              <Button type="button" size="sm" variant="secondary" onClick={session.retry}>
                Try again
              </Button>
            </span>
          </FormAlert>
        )}
        {formError && <FormAlert tone="error">{formError}</FormAlert>}
        <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...form.register("email")} />
        <PasswordField label="Password" autoComplete="current-password" error={errors.password?.message} {...form.register("password")} />
        <div className="flex items-center justify-between gap-4">
          <Link href="/forgot-password" className="rounded-xs text-body-sm text-fg underline underline-offset-4 hover:text-fg-muted">
            Forgot password?
          </Link>
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </div>
      </form>
      <DemoCredentials />
    </div>
  );
}

/**
 * C-80: the Owner persona's demo sign-in, for testers. Shown as plain, selectable text; the shared
 * demo password is public by design (C-53 D1) and opens only the browser demo.
 */
function DemoCredentials() {
  const { email, password } = demoSignIn;
  return (
    <section aria-labelledby="demo-credentials-title" className="space-y-3 rounded-md border border-border bg-surface p-4">
      <h2 id="demo-credentials-title" className="text-body-sm font-semibold">
        Demo credentials — testing only
      </h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body-sm">
        <dt className="text-fg-muted">Owner email</dt>
        <dd className="font-mono break-all">{email}</dd>
        <dt className="text-fg-muted">Password</dt>
        <dd className="font-mono break-all">{password}</dd>
      </dl>
      <p className="text-body-sm text-fg-muted">
        Opens the demo as the gym Owner. The demo password is public and the same for every demo persona; nothing here is protected. Other personas: use the Demo data menu.
      </p>
    </section>
  );
}
