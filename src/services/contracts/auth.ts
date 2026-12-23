// AuthService (AUTHENTICATION; mirrors Supabase Auth in Phase 1B).
// In Phase 1A the implementation is a demo sign-in with no real security: the demo passwords are
// public values in client-side code and nothing is protected (FRONTEND-DATA-STRATEGY §6, C-84).

import type { IsoInstant } from "@/types/primitives";
import { z } from "zod";
import type { Session, SessionChange } from "@/types/domain/identity";
import { portals } from "@/types/enums";
import { emailSchema, textSchema, type Unsubscribe } from "./common";


/** AUTHENTICATION §8: 10–72 characters (bcrypt limit). */
export const newPasswordSchema = z
  .string({ error: "Enter a password." })
  .min(10, { error: "Use at least 10 characters." })
  .max(72, { error: "Use at most 72 characters." });

const confirmed = {
  password: newPasswordSchema,
  confirmPassword: z.string(),
};
const passwordsMatch = (v: { password: string; confirmPassword: string }) => v.password === v.confirmPassword;
const mismatch = { error: "Passwords don't match.", path: ["confirmPassword"] };

/** Sign-in doesn't re-apply the new-password rules: it only needs something to check. */
export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Enter your password." }).max(72),
  /** When set, an account that can't use this portal is refused (FORBIDDEN) and not signed in. */
  portal: z.enum(portals).optional(),
});
/** SA-09: trainers may sign in with their username instead of their email. The value travels in `email`. */
export const trainerSignInSchema = signInSchema.extend({
  email: z.string().trim().toLowerCase().min(1, { error: "Enter your username or email." }).max(254).refine((v) => !v.includes("@") || z.email().safeParse(v).success, { error: "Enter a valid email address." }),
});
export type SignInInput = z.output<typeof signInSchema>;

export const requestResetSchema = z.object({ email: emailSchema });
export type RequestResetInput = z.output<typeof requestResetSchema>;

export const resetPasswordSchema = z.object({ token: textSchema(1, 2048, "Reset link"), ...confirmed }).refine(passwordsMatch, mismatch);
export type ResetPasswordInput = z.output<typeof resetPasswordSchema>;

export const acceptInviteSchema = z.object({ token: textSchema(1, 2048, "Invite link"), ...confirmed }).refine(passwordsMatch, mismatch);
export type AcceptInviteInput = z.output<typeof acceptInviteSchema>;

export const firstPasswordSchema = z.object({
  ...confirmed,
  privacy: z.literal(true),
  health: z.literal(true),
}).refine(passwordsMatch, mismatch);
export type FirstPasswordInput = z.output<typeof firstPasswordSchema>;
export type OnboardingAction = "skip" | "resume" | "home" | "dismiss";

export type InviteStatus = "valid" | "expired" | "used" | "revoked" | "replaced";
export type InvitePreview =
  | { status: "valid"; fullName: string; email: string; gym: string; username: string; expiresAt: IsoInstant }
  | { status: Exclude<InviteStatus, "valid"> | "invalid" };

export interface AuthService {
  setFirstPassword(input: FirstPasswordInput): Promise<void>;
  advanceOnboarding(action: OnboardingAction): Promise<void>;
  /** Null when signed out. */
  getSession(): Promise<Session | null>;
  /**
   * INVALID_CREDENTIALS (never says which part was wrong), RATE_LIMITED, or FORBIDDEN with
   * `details.account` when the right credentials belong to another portal's account.
   */
  signIn(input: SignInInput): Promise<Session>;
  signOut(): Promise<void>;
  /** Always resolves, whether or not the email exists (no account enumeration). */
  requestReset(input: RequestResetInput): Promise<void>;
  resetPassword(input: ResetPasswordInput): Promise<void>;
  /** Checks a trainer's link without using it. Only a valid link gives a name and email. */
  inspectInvite(input: { token: string }): Promise<InvitePreview>;
  /** Member, reception and trainer links. INVITE_EXPIRED, with `alreadyAccepted`, `replacedByNewerInvite` or `revoked`. */
  acceptInvite(input: AcceptInviteInput): Promise<Session>;
  subscribe(onChange: (change: SessionChange) => void): Unsubscribe;
}
