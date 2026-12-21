"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RecoveryHeader, RecoveryResult, SubmitRecovery } from "../_components/Recovery";
import { requestReset } from "@/features/auth/data";
import { requestResetSchema, type RequestResetInput } from "@/services/contracts/auth";
import { Field, FormAlert } from "../_components/Field";

/**
 * `/forgot-password` (AUTHENTICATION §3). Always the same answer, whether or not the account
 * exists, so the form can't be used to find out who has an account.
 */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<RequestResetInput>({ resolver: zodResolver(requestResetSchema), defaultValues: { email: "" } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: RequestResetInput) {
    setFormError(null);
    const result = await requestReset(values);
    if (result.ok) return setSent(n => n + 1);
    if (result.fieldErrors?.email) form.setError("email", { message: result.fieldErrors.email });
    else setFormError(result.message);
  }

  if (sent) return <RecoveryResult sent>
    <button className="min-h-12" type="button" disabled={isSubmitting} onClick={form.handleSubmit(onSubmit)}>
      {isSubmitting ? "Sending…" : "Resend link"}
    </button>
    {sent > 1 && <p aria-live="polite">Link requested again. Only the latest link works.</p>}
    {formError && <FormAlert tone="error">{formError}</FormAlert>}
    <p className="text-glass-body-sm text-fg-muted">No email is sent in this demo. Find the link in the <Link href="/admin/_dev/outbox" className="underline">demo outbox</Link>.</p>
  </RecoveryResult>;

  return <div className="space-y-6">
    <RecoveryHeader hint="Enter the email on your membership. We’ll send a reset link that works for 1 hour.">
      Reset <strong className="font-semibold">password</strong>
    </RecoveryHeader>
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      {formError && <FormAlert tone="error">{formError}</FormAlert>}
      <Field label="Email" type="email" autoComplete="email" inputMode="email" error={errors.email?.message} {...form.register("email")} />
      <SubmitRecovery busy={isSubmitting}>{isSubmitting ? "Sending…" : "Send reset link"}</SubmitRecovery>
    </form>
  </div>;
}
