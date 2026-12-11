"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { requestReset } from "@/features/auth/data";
import { requestResetSchema, type RequestResetInput } from "@/services/contracts/auth";
import { Field, FormAlert } from "../_components/Field";

/**
 * `/forgot-password` (AUTHENTICATION §3). Always the same answer, whether or not the account
 * exists, so the form can't be used to find out who has an account.
 */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RequestResetInput>({ resolver: zodResolver(requestResetSchema), defaultValues: { email: "" } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: RequestResetInput) {
    setFormError(null);
    const result = await requestReset(values);
    if (result.ok) return setSent(true);
    if (result.fieldErrors?.email) form.setError("email", { message: result.fieldErrors.email });
    else setFormError(result.message);
  }

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-heading-xl">Reset your password</h1>
        <p className="text-body text-fg-muted">Enter the email you use for MuscleHub and we&apos;ll send you a link to choose a new password.</p>
      </header>
      {sent ? (
        <div className="space-y-5">
          <FormAlert tone="success">If an account exists for that email, we&apos;ve sent a link. It works once, for 1 hour.</FormAlert>
          <p className="text-body-sm text-fg-muted">
            Browser demo: no email is sent. The link is in the{" "}
            <Link href="/admin/_dev/outbox" className="text-fg underline underline-offset-4">
              demo outbox
            </Link>
            .
          </p>
          <Link href="/login" className="inline-block text-body-sm text-fg underline underline-offset-4">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {formError && <FormAlert tone="error">{formError}</FormAlert>}
          <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...form.register("email")} />
          <div className="flex items-center justify-between gap-4">
            <Link href="/login" className="rounded-xs text-body-sm text-fg underline underline-offset-4 hover:text-fg-muted">
              Back to sign in
            </Link>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Sending…" : "Send link"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
