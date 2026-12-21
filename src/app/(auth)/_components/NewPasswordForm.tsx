"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SubmitRecovery } from "./Recovery";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/result";
import { resetPasswordSchema, type ResetPasswordInput } from "@/services/contracts/auth";
import { PasswordField } from "./Field";

type Failure = Extract<ActionResult<never>, { ok: false }>;

/**
 * New password + confirmation for the reset and accept-invite screens. Both contracts take the
 * same `{ token, password, confirmPassword }` shape and rules (10–72 characters, must match), so
 * one schema validates both. A failure that isn't about a field goes to `onFailure`.
 */
export function NewPasswordForm({
  recovery,
  token,
  submitLabel,
  submit,
  onFailure,
}: {
  recovery?: boolean;
  token: string;
  submitLabel: string;
  submit: (input: ResetPasswordInput) => Promise<ActionResult<unknown>>;
  onFailure: (failure: Failure | null) => void;
}) {
  const form = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema), defaultValues: { token, password: "", confirmPassword: "" } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ResetPasswordInput) {
    onFailure(null);
    const result = await submit(values);
    if (result.ok) return;
    const fields = result.fieldErrors ?? {};
    if (fields.password) form.setError("password", { message: fields.password });
    if (fields.confirmPassword) form.setError("confirmPassword", { message: fields.confirmPassword });
    if (!fields.password && !fields.confirmPassword) onFailure(result);
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <PasswordField label="New password" autoComplete="new-password" hint={recovery ? undefined : "10 to 72 characters."} error={errors.password?.message} {...form.register("password")} />
      <PasswordField label="Confirm new password" autoComplete="new-password" error={errors.confirmPassword?.message} {...form.register("confirmPassword")} />
      {recovery ? <SubmitRecovery busy={isSubmitting}>{isSubmitting ? "Saving…" : submitLabel}</SubmitRecovery> : <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : submitLabel}
      </Button>}
    </form>
  );
}
